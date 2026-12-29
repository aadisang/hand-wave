import type {
  FilesetResolver,
  NormalizedLandmark,
} from "@mediapipe/tasks-vision";
import type { Frame } from "./inference";

export type HandSide = "Left" | "Right";
export type Hands = Partial<Record<HandSide, NormalizedLandmark[]>>;

export type HandFrame = {
  rightHandLandmarks: NormalizedLandmark[][];
  leftHandLandmarks: NormalizedLandmark[][];
  poseLandmarks: NormalizedLandmark[][];
};
export type PoseLandmarks = HandFrame["poseLandmarks"];

export type ModelInput = { features: Frame; frame: HandFrame };
export type ActiveHandSelector = {
  select: (frame: HandFrame) => HandSide | null;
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
export type HandResult = {
  frame: Pick<HandFrame, "leftHandLandmarks" | "rightHandLandmarks">;
};
export type PoseResult = { poseLandmarks: PoseLandmarks };

export type DetectorApi<R> = {
  warm: (model: Uint8Array) => Promise<void>;
  detect: (request: DetectionRequest) => Promise<R & { inferenceMs: number }>;
  reset: () => void;
};
export type HandDetectorApi = DetectorApi<HandResult>;
export type PoseDetectorApi = DetectorApi<PoseResult>;

// The model-specific part of a detector worker.
export type Tracker<T, R> = {
  create: (
    files: Awaited<ReturnType<typeof FilesetResolver.forVisionTasks>>,
    model: ReadableStreamDefaultReader,
  ) => Promise<T>;
  detect: (tracker: T, image: ImageBitmap, timestamp: number) => R;
  reset: () => void;
};
