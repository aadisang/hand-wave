import type { PoseLandmarks } from "@/types/landmarks";

export function createRecentPose(reuseMs: number) {
  let pose: PoseLandmarks = [];
  let poseAt = 0;

  return {
    update(detected: PoseLandmarks, timestamp: number) {
      if (detected.length > 0) {
        pose = detected;
        poseAt = timestamp;
      }
      if (pose.length > 0 && timestamp - poseAt > reuseMs) pose = [];
      return pose;
    },
    reset() {
      pose = [];
      poseAt = 0;
    },
  };
}
