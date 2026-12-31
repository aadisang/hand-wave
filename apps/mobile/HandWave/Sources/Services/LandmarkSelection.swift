enum LandmarkSelection {
  static func toInferenceFrame(
    _ frame: HandLandmarksFrame,
    selectedHand: HandSide?,
    timestampMs: Int
  ) -> LandmarkFrame? {
    guard let selectedHand else { return nil }
    let hands = selectedHand == .right ? frame.rightHandLandmarks : frame.leftHandLandmarks
    guard let hand = hands.first,
      LandmarkValidation.validHand(hand),
      let pose = frame.poseLandmarks.first, pose.count == 33,
      LandmarkValidation.validPose(pose)
    else { return nil }

    let points = hand + pose
    let canonical =
      selectedHand == .left
      ? points.map { LandmarkPoint(x: 1 - $0.x, y: $0.y, z: $0.z) }
      : points
    return LandmarkFrame(landmarks: canonical, timestampMs: timestampMs)
  }
}
