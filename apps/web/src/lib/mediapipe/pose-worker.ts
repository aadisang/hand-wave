import { PoseLandmarker } from "@mediapipe/tasks-vision";
import type { PoseResult } from "@/types/landmarks";
import { createRecentPose } from "./recent-pose";
import { createSmoother } from "./smooth";
import { serve } from "./worker";

const smoother = createSmoother("pose");
const recent = createRecentPose(500);

serve<PoseLandmarker, PoseResult>({
  create: (files, modelAssetBuffer) =>
    PoseLandmarker.createFromOptions(files, {
      baseOptions: { modelAssetBuffer, delegate: "CPU" },
      runningMode: "VIDEO",
      numPoses: 1,
      minPoseDetectionConfidence: 0.5,
      minPosePresenceConfidence: 0.5,
      minTrackingConfidence: 0.5,
    }),
  detect(tracker, image, timestamp) {
    const { landmarks } = tracker.detectForVideo(image, timestamp);
    return {
      poseLandmarks: smoother.smooth(
        recent.update(landmarks, timestamp),
        timestamp,
      ),
    };
  },
  reset() {
    recent.reset();
    smoother.reset();
  },
});
