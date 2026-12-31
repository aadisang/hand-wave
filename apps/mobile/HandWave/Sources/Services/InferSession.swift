import Foundation

/// Resamples camera frames to the model's fixed rate and streams them. The
/// service decides where each sign starts and ends.
actor InferSession {
  typealias EventHandler = @Sendable (RecognitionEvent) async -> Void

  /// The last camera frame, and when the next tick falls due.
  private struct Clock {
    let frame: LandmarkFrame?
    let at: Int
    let due: Double
  }

  private static let frameMs = 1_000.0 / Double(InferCfg.Stream.fps)
  /// A gap between frames this long means the camera stalled mid-sign.
  private static let stallMs = InferCfg.Stream.holdMs / 2

  private let client = InferClient()
  private var eventHandler: EventHandler?
  private var clock: Clock?
  /// A reset starts a new epoch. Captions from an older one are stale.
  private var epoch = 0
  private var isShowing = false
  private var failure: InferenceFailure?

  func setEventHandler(_ handler: @escaping EventHandler) {
    eventHandler = handler
  }

  func start() async throws(InferenceFailure) {
    failure = nil
    await resetCaption()
    try await client.open(
      onCaption: { [weak self] in await self?.receive($0) },
      onFailure: { [weak self] in await self?.fail($0) }
    )
    // A new connection has a new server session.
    try await client.reset(epoch: epoch)
  }

  func stop() async {
    eventHandler = nil
    failure = nil
    isShowing = false
    clock = nil
    epoch += 1
    await client.close()
  }

  func reset() async throws(InferenceFailure) {
    await resetCaption()
    try await client.reset(epoch: epoch)
  }

  /// A nil frame means no hand is in view.
  func ingest(_ frame: LandmarkFrame?, at timestampMs: Int) async throws(InferenceFailure) {
    if let failure {
      self.failure = nil
      throw failure
    }
    if let last = clock, timestampMs - last.at > Self.stallMs {
      try await reset()
    }
    guard let from = clock else {
      clock = Clock(frame: frame, at: timestampMs, due: Double(timestampMs) + Self.frameMs)
      return try await client.send(frame?.inferenceFeatures)
    }

    var due = from.due
    while due <= Double(timestampMs) {
      let progress = (due - Double(from.at)) / Double(timestampMs - from.at)
      try await client.send(Self.interpolate(from: from.frame, to: frame, progress: progress))
      due += Self.frameMs
    }
    clock = Clock(frame: frame, at: timestampMs, due: due)
  }

  private func resetCaption() async {
    clock = nil
    epoch += 1
    await clearCaption()
  }

  private func clearCaption() async {
    guard isShowing else { return }
    isShowing = false
    await eventHandler?(.clear)
  }

  private func receive(_ caption: InferenceStreamCaptionMessage) async {
    guard caption.epoch == epoch else { return }
    guard let shown = caption.prediction else { return await clearCaption() }
    isShowing = true
    let prediction = Prediction(
      text: shown.label,
      confidence: shown.confidence,
      processingTimeMs: caption.trace?.decode?.latencyMs ?? 0
    )
    await eventHandler?(caption.committed ? .finalized(prediction) : .partial(prediction))
  }

  private func fail(_ failure: InferenceFailure) {
    self.failure = failure
  }

  private static func interpolate(
    from start: LandmarkFrame?,
    to end: LandmarkFrame?,
    progress: Double
  ) -> InferenceLandmarkFrame? {
    guard let end else { return nil }
    guard let start, start.landmarks.count == end.landmarks.count else {
      return end.inferenceFeatures
    }
    return zip(start.inferenceFeatures, end.inferenceFeatures).map { from, to in
      from + (to - from) * progress
    }
  }
}
