import type { NormalizedLandmark } from "@mediapipe/tasks-vision";
import type { Frame } from "./inference";
import type { OneEuroFilter } from "1eurofilter";
import type { cfg } from "@hand-wave/contract";

export type LandmarksState = {
  draw: boolean;
  toggleDraw: () => void;
};

export type ModelInput = { features: Frame; frame: HandFrame };
export type ActiveHandSelector = {
  select: (frame: HandFrame) => HandSide | null;
};
export type PoseLandmarks = HandFrame["poseLandmarks"];
export type SmoothKind = keyof typeof cfg.mp.smooth;
export type SmoothParams = (typeof cfg.mp.smooth)[SmoothKind];
export type Filters = Record<"x" | "y" | "z", OneEuroFilter>;

export type HandSide = "Left" | "Right";

export type HandFrame = {
  rightHandLandmarks: NormalizedLandmark[][];
  leftHandLandmarks: NormalizedLandmark[][];
  poseLandmarks: NormalizedLandmark[][];
};

export type FrameMetrics = {
  detectorRoundTripMs: number;
  inferenceMs: number;
};

export type FrameSink = (frame: HandFrame, metrics: FrameMetrics) => void;

export type DetectionRequest = {
  image: ImageBitmap;
  timestamp: number;
};

export type HandDetectionResult = {
  frame: Pick<HandFrame, "leftHandLandmarks" | "rightHandLandmarks">;
  inferenceMs: number;
};

export type PoseDetectionResult = {
  poseLandmarks: HandFrame["poseLandmarks"];
  inferenceMs: number;
};

export type HandDetectorApi = {
  warm: (data: Uint8Array) => Promise<void>;
  reset: () => void;
  detect: (request: DetectionRequest) => Promise<HandDetectionResult>;
};

export type PoseDetectorApi = {
  warm: (data: Uint8Array) => Promise<void>;
  reset: () => void;
  detect: (request: DetectionRequest) => Promise<PoseDetectionResult>;
};
