import CoreImage
import CoreMedia
import UIKit

actor Recognizer {
  private static let retryDelay: Duration = .seconds(5)
  private let previewContext = CIContext()
  private var lastMirrorPreview: Bool?

  private let detector: LandmarkDetector
  private let inference: InferSession
  private var isInferenceReady = false
  private var backendFailure: InferenceFailure?
  private var warmupTask: Task<Void, Never>?
  private var generation = 0

  init(
    detector: LandmarkDetector = LandmarkDetector(),
    inference: InferSession = InferSession()
  ) {
    self.detector = detector
    self.inference = inference
  }

  func start(
    onEvent: @escaping InferSession.EventHandler
  ) async throws {
    generation &+= 1
    let startGeneration = generation
    await inference.setEventHandler(onEvent)
    guard generation == startGeneration else { throw CancellationError() }
    startWarmup(generation: startGeneration)
    try await detector.prepare()
    guard generation == startGeneration else { throw CancellationError() }
  }

  func process(_ frame: FramePipeline.Frame) async throws -> RecognitionOutput {
    let cameraFrame: CameraFrame
    switch frame {
    case .glasses(let frame):
      cameraFrame = CameraFrame(sampleBuffer: frame.sampleBuffer, mirrorPreview: false)
    case .phone(let frame):
      cameraFrame = frame
    }

    if let lastMirrorPreview, lastMirrorPreview != cameraFrame.mirrorPreview {
      await detector.resetSelection()
      if isInferenceReady {
        do {
          try await inference.reset()
        } catch {
          record(error)
          startWarmup(generation: generation)
        }
      }
    }
    lastMirrorPreview = cameraFrame.mirrorPreview
    let detection = try await detector.detect(sampleBuffer: cameraFrame.sampleBuffer)
    try Task.checkCancellation()
    if isInferenceReady {
      await ingest(detection.inferenceFrame, at: detection.timestampMs)
    }
    guard let pixels = CMSampleBufferGetImageBuffer(cameraFrame.sampleBuffer) else {
      throw PixelBufferConverter.ConversionError.missingImageBuffer
    }
    let image = CIImage(cvPixelBuffer: pixels)
    guard let preview = previewContext.createCGImage(image, from: image.extent) else {
      throw LandmarkDetector.DetectorError.invalidImage
    }
    return RecognitionOutput(
      preview: UIImage(cgImage: preview),
      mirrorPreview: cameraFrame.mirrorPreview,
      isReady: isInferenceReady,
      overlay: detection.overlayFrame,
      hasLandmarks: detection.inferenceFrame != nil,
      needsPose: detection.inferenceFrame == nil
        && (!detection.overlayFrame.rightHandLandmarks.isEmpty
          || !detection.overlayFrame.leftHandLandmarks.isEmpty),
      backendFailure: backendFailure
    )
  }

  func stop() async {
    generation &+= 1
    warmupTask?.cancel()
    warmupTask = nil
    isInferenceReady = false
    lastMirrorPreview = nil
    backendFailure = nil
    await detector.resetSelection()
    await inference.stop()
  }

  private func ingest(_ frame: LandmarkFrame?, at timestampMs: Int) async {
    do {
      try await inference.ingest(frame, at: timestampMs)
      backendFailure = nil
    } catch {
      record(error)
      startWarmup(generation: generation)
    }
  }

  private func startWarmup(generation expectedGeneration: Int) {
    guard !isInferenceReady, warmupTask == nil else { return }
    warmupTask = Task { [weak self] in
      await self?.warmInference(generation: expectedGeneration)
    }
  }

  private func warmInference(generation expectedGeneration: Int) async {
    while generation == expectedGeneration, !isInferenceReady, !Task.isCancelled {
      do {
        try await inference.start()
        guard generation == expectedGeneration, !Task.isCancelled else { break }
        isInferenceReady = true
        backendFailure = nil
        AppLog.inference.notice("Inference backend ready")
      } catch {
        guard generation == expectedGeneration, !Task.isCancelled else { break }
        record(error)
        try? await Task.sleep(for: Self.retryDelay)
      }
    }
    guard generation == expectedGeneration else { return }
    warmupTask = nil
  }

  private func record(_ failure: InferenceFailure) {
    guard failure != .cancelled else { return }
    isInferenceReady = false
    backendFailure = failure
    AppLog.inference.error(
      "Inference unavailable: \(failure.localizedDescription, privacy: .private)")
  }
}
