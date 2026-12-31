import Testing

@testable import HandWave

struct LandmarkSelectionTests {
  private let hand = Array(repeating: LandmarkPoint(x: 0.25, y: 0.5, z: -0.1), count: 21)
  private let pose = Array(repeating: LandmarkPoint(x: 0.625, y: 0.3, z: 0), count: 33)

  @Test
  func missingHandEndsTheSignEvenWithAVisiblePose() {
    let frame = HandLandmarksFrame(
      rightHandLandmarks: [], leftHandLandmarks: [], poseLandmarks: [pose])
    #expect(LandmarkSelection.toInferenceFrame(frame, selectedHand: .right, timestampMs: 42) == nil)
  }

  @Test(arguments: [HandSide.left, .right])
  func onlyLeftSignsReflectBothHandAndPose(side: HandSide) throws {
    let frame = HandLandmarksFrame(
      rightHandLandmarks: [hand], leftHandLandmarks: [hand], poseLandmarks: [pose])
    let input = try #require(
      LandmarkSelection.toInferenceFrame(frame, selectedHand: side, timestampMs: 42))
    #expect(input.inferenceFeatures.count == 162)
    #expect(input.landmarks[0].x == (side == .left ? 0.75 : 0.25))
    #expect(input.landmarks[21].x == (side == .left ? 0.375 : 0.625))
    #expect(input.landmarks[0].z == -0.1)
  }
}
