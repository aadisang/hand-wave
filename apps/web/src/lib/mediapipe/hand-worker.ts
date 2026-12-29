import {
  HandLandmarker,
  type NormalizedLandmark,
} from "@mediapipe/tasks-vision";
import type { HandResult, HandSide } from "@/types/landmarks";
import { createSmoother } from "./smooth";
import { serve } from "./worker";

const smoothers = {
  Left: createSmoother("hand"),
  Right: createSmoother("hand"),
};

serve<HandLandmarker, HandResult>({
  create: (files, modelAssetBuffer) =>
    HandLandmarker.createFromOptions(files, {
      baseOptions: { modelAssetBuffer, delegate: "GPU" },
      runningMode: "VIDEO",
      numHands: 2,
      minHandDetectionConfidence: 0.5,
      minHandPresenceConfidence: 0.5,
      minTrackingConfidence: 0.5,
    }),
  detect(tracker, image, timestamp) {
    const { landmarks, handedness } = tracker.detectForVideo(image, timestamp);
    const hands: Record<HandSide, NormalizedLandmark[][]> = {
      Left: [],
      Right: [],
    };
    // MediaPipe reports handedness for a mirrored (selfie) view; unmirrored
    // input swaps the labels.
    landmarks.forEach((hand, index) => {
      const label = handedness[index]?.[0]?.categoryName;
      if (label === "Left") hands.Right.push(hand);
      else if (label === "Right") hands.Left.push(hand);
    });
    return {
      frame: {
        leftHandLandmarks: smoothers.Left.smooth(hands.Left, timestamp),
        rightHandLandmarks: smoothers.Right.smooth(hands.Right, timestamp),
      },
    };
  },
  reset() {
    smoothers.Left.reset();
    smoothers.Right.reset();
  },
});
