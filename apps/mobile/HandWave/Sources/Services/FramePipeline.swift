import MWDATCamera

struct FramePipelineStats: Sendable, Equatable {
  var receivedFrames = 0
  var processedFrames = 0
  var inferenceFrames = 0
  var supersededFrames = 0

  func subtracting(_ earlier: Self) -> Self {
    Self(
      receivedFrames: receivedFrames - earlier.receivedFrames,
      processedFrames: processedFrames - earlier.processedFrames,
      inferenceFrames: inferenceFrames - earlier.inferenceFrames,
      supersededFrames: supersededFrames - earlier.supersededFrames
    )
  }
}

actor FramePipeline {
  private static let reportInterval: Duration = .seconds(5)

  enum Frame: Sendable {
    case glasses(VideoFrame)
    case phone(CameraFrame)

    var sourceName: String {
      switch self {
      case .glasses: "glasses"
      case .phone: "phone"
      }
    }
  }

  typealias OutputHandler = @MainActor @Sendable (RecognitionOutput) -> Void
  typealias EventHandler = @MainActor @Sendable (RecognitionEvent) -> Void
  typealias FailureHandler = @MainActor @Sendable (String) -> Void

  private let recognizer: Recognizer
  private var generation = 0
  private var latestFrame: Frame?
  private var recognitionTask: Task<Void, Never>?
  private var onOutput: OutputHandler?
  private var onEvent: EventHandler?
  private var onFailure: FailureHandler?
  private var stats = FramePipelineStats()
  private var reportedStats = FramePipelineStats()
  private var reportStartedAt = ContinuousClock.now

  init(recognizer: Recognizer = Recognizer()) {
    self.recognizer = recognizer
  }

  func start(
    onOutput: @escaping OutputHandler,
    onEvent: @escaping EventHandler,
    onFailure: @escaping FailureHandler
  ) async throws {
    generation &+= 1
    self.onOutput = onOutput
    self.onEvent = onEvent
    self.onFailure = onFailure
    stats = FramePipelineStats()
    reportedStats = stats
    reportStartedAt = .now

    try await recognizer.start { [weak self] event in
      await self?.deliver(event)
    }
  }

  func submit(_ frame: Frame) {
    stats.receivedFrames += 1
    if stats.receivedFrames == 1 {
      AppLog.stream.notice(
        "Frame pipeline received first frame source=\(frame.sourceName, privacy: .public)"
      )
    }
    if latestFrame != nil {
      stats.supersededFrames += 1
    }
    latestFrame = frame
    startRecognitionIfNeeded()
  }

  func stop() async -> FramePipelineStats {
    generation &+= 1
    let activeRecognitionTask = recognitionTask
    activeRecognitionTask?.cancel()
    await activeRecognitionTask?.value
    recognitionTask = nil
    latestFrame = nil
    onOutput = nil
    onEvent = nil
    onFailure = nil
    let finalStats = stats
    stats = FramePipelineStats()
    reportedStats = stats
    await recognizer.stop()
    return finalStats
  }

  private func startRecognitionIfNeeded() {
    guard recognitionTask == nil else { return }
    let currentGeneration = generation
    recognitionTask = Task(priority: .userInitiated) { [weak self] in
      await self?.drainRecognition(generation: currentGeneration)
    }
  }

  private func drainRecognition(generation expectedGeneration: Int) async {
    while expectedGeneration == generation, !Task.isCancelled {
      guard let frame = latestFrame else { break }
      latestFrame = nil

      let interval = AppLog.performance.beginInterval("Landmark processing")
      do {
        let output = try await recognizer.process(frame)
        AppLog.performance.endInterval("Landmark processing", interval)
        guard expectedGeneration == generation, !Task.isCancelled else { break }
        stats.processedFrames += 1
        if output.hasLandmarks {
          stats.inferenceFrames += 1
        }
        reportPerformanceIfNeeded()
        if let onOutput {
          await onOutput(output)
        }
      } catch is CancellationError {
        AppLog.performance.endInterval("Landmark processing", interval)
        break
      } catch {
        AppLog.performance.endInterval("Landmark processing", interval)
        guard expectedGeneration == generation else { break }
        AppLog.inference.error(
          "Landmark processing failed: \(error.localizedDescription, privacy: .private)")
        if let onFailure {
          await onFailure(error.localizedDescription)
        }
      }
    }

    guard expectedGeneration == generation else { return }
    recognitionTask = nil
    if latestFrame != nil {
      startRecognitionIfNeeded()
    }
  }

  private func deliver(_ event: RecognitionEvent) async {
    guard let onEvent else { return }
    await onEvent(event)
  }

  private func reportPerformanceIfNeeded() {
    guard reportStartedAt.duration(to: .now) >= Self.reportInterval else { return }
    let interval = stats.subtracting(reportedStats)
    AppLog.stream.notice(
      "Frame pipeline received=\(interval.receivedFrames) processed=\(interval.processedFrames) inference=\(interval.inferenceFrames) superseded=\(interval.supersededFrames)"
    )
    reportedStats = stats
    reportStartedAt = .now
  }
}
