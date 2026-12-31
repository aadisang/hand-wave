import CoreMedia
import Foundation
import MediaPipeTasksVision

actor LandmarkDetector {
  enum DetectorError: Error, LocalizedError {
    case modelUnavailable(String)
    case invalidImage

    var errorDescription: String? {
      switch self {
      case .modelUnavailable(let name):
        "Could not load the \(name) MediaPipe model."
      case .invalidImage:
        "Could not process the camera frame."
      }
    }
  }

  private var lastTimestampMs = 0
  private var handLandmarker: HandLandmarker?
  private var poseLandmarker: PoseLandmarker?
  private var handPreparation: Task<Void, Error>?
  private var posePreparation: Task<Void, Error>?
  private var activeHandSelector = ActiveHandSelector()
  private var poseSampler = PoseSampler()
  private let imageBufferConverter = PixelBufferConverter()

  func prepare() async throws {
    guard handLandmarker == nil || poseLandmarker == nil else { return }
    async let hand: Void = prepareHand()
    async let pose: Void = preparePose()
    _ = try await (hand, pose)
  }

  private func prepareHand() async throws {
    if handLandmarker != nil { return }
    if let handPreparation {
      try await handPreparation.value
      return
    }

    let task = Task { try await self.buildHandLandmarker() }
    handPreparation = task
    do {
      try await task.value
      handPreparation = nil
    } catch {
      handPreparation = nil
      throw error
    }
  }

  private func buildHandLandmarker() async throws {
    let handPath = try await MediaPipeModelStore.path(
      resource: "hand_landmarker",
      fileName: "hand_landmarker.task",
      remoteURL: URL(
        string:
          "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task"
      )!
    )

    let handOptions = HandLandmarkerOptions()
    handOptions.baseOptions.modelAssetPath = handPath
    handOptions.runningMode = .video
    handOptions.numHands = 2
    handOptions.minHandDetectionConfidence = 0.5
    handOptions.minHandPresenceConfidence = 0.5
    handOptions.minTrackingConfidence = 0.5
    handLandmarker = try HandLandmarker(options: handOptions)
  }

  private func preparePose() async throws {
    if poseLandmarker != nil { return }
    if let posePreparation {
      try await posePreparation.value
      return
    }

    let task = Task { try await self.buildPoseLandmarker() }
    posePreparation = task
    do {
      try await task.value
      posePreparation = nil
    } catch {
      posePreparation = nil
      throw error
    }
  }

  private func buildPoseLandmarker() async throws {
    let posePath = try await MediaPipeModelStore.path(
      resource: "pose_landmarker_lite",
      fileName: "pose_landmarker_lite.task",
      remoteURL: URL(
        string:
          "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/latest/pose_landmarker_lite.task"
      )!
    )

    let poseOptions = PoseLandmarkerOptions()
    poseOptions.baseOptions.modelAssetPath = posePath
    poseOptions.runningMode = .video
    poseOptions.numPoses = 1
    poseOptions.minPoseDetectionConfidence = 0.5
    poseOptions.minPosePresenceConfidence = 0.5
    poseOptions.minTrackingConfidence = 0.5
    poseLandmarker = try PoseLandmarker(options: poseOptions)
  }

  func detect(
    sampleBuffer: CMSampleBuffer
  ) async throws -> DetectResult {
    try await prepare()
    guard let handLandmarker else {
      throw DetectorError.modelUnavailable("landmarker")
    }
    let mediaPipeBuffer = try imageBufferConverter.bgraSampleBuffer(from: sampleBuffer)
    guard let image = try? MPImage(sampleBuffer: mediaPipeBuffer) else {
      throw DetectorError.invalidImage
    }

    // Camera and wearable presentation times use different timelines and can
    // restart after an app pause. MediaPipe video mode requires one strictly
    // increasing timeline for the full life of each landmarker instance.
    let uptimeMs = Int((ProcessInfo.processInfo.systemUptime * 1_000).rounded(.down))
    let timestampMs = max(uptimeMs, lastTimestampMs + 1)
    lastTimestampMs = timestampMs

    let handResult = try handLandmarker.detect(
      videoFrame: image,
      timestampInMilliseconds: timestampMs
    )
    let pose = try detectPose(in: image, timestampMs: timestampMs)

    let detectedFrame = HandLandmarksFrame(
      rightHandLandmarks: hands(from: handResult, side: .right),
      leftHandLandmarks: hands(from: handResult, side: .left),
      poseLandmarks: pose.map { [$0] } ?? []
    )
    return DetectResult(
      inferenceFrame: LandmarkSelection.toInferenceFrame(
        detectedFrame,
        selectedHand: activeHandSelector.select(detectedFrame),
        timestampMs: timestampMs
      ),
      overlayFrame: detectedFrame,
      timestampMs: timestampMs
    )
  }

  func resetSelection() {
    activeHandSelector.reset()
    poseSampler.reset()
  }

  private func detectPose(
    in image: MPImage,
    timestampMs: Int
  ) throws -> [LandmarkPoint]? {
    guard let poseLandmarker else {
      throw DetectorError.modelUnavailable("pose landmarker")
    }
    return try poseSampler.sample(at: timestampMs) {
      let result = try poseLandmarker.detect(
        videoFrame: image,
        timestampInMilliseconds: timestampMs
      )
      guard let pose = result.landmarks.first?.map(LandmarkPoint.init),
        LandmarkValidation.validPose(pose)
      else { return nil }
      return pose
    }
  }

  private func hands(
    from result: HandLandmarkerResult,
    side: HandSide
  ) -> [[LandmarkPoint]] {
    result.landmarks.enumerated().compactMap { index, landmarks in
      let category = result.handedness[safe: index]?.first?.categoryName
      // MediaPipe labels assume a selfie image. All detector input is unmirrored.
      guard category == (side == .right ? "Left" : "Right") else { return nil }
      return landmarks.map(LandmarkPoint.init)
    }
  }
}

extension LandmarkPoint {
  fileprivate init(_ landmark: NormalizedLandmark) {
    self.init(
      x: Double(landmark.x),
      y: Double(landmark.y),
      z: Double(landmark.z)
    )
  }
}
