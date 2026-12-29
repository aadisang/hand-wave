import type { PoseLandmarks } from "@/types/landmarks";

export function createRecentPose(reuseMs: number) {
  let pose: PoseLandmarks = [];
  let at = 0;

  return {
    update(detected: PoseLandmarks, timestamp: number) {
      if (detected.length) [pose, at] = [detected, timestamp];
      else if (timestamp - at > reuseMs) pose = [];
      return pose;
    },
    reset() {
      pose = [];
      at = 0;
    },
  };
}
