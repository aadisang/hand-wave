import type { Source } from "@/types/capture";
import type {
  DecodeTrace,
  FinalizeTrace,
  Frame,
  PredictTrace,
} from "@/types/inference";
import type { FrameMetrics, HandFrame, HandSide } from "@/types/landmarks";

export type DevTrace = DecodeTrace | FinalizeTrace | PredictTrace;

export type DevFrameTrace = {
  index: number;
  atMs: number;
  inferenceMs: number;
  captureKind: Source;
  selectedHand: HandSide | null;
  rawFrame: HandFrame;
  modelFrame: HandFrame | null;
  features: Frame | null;
};

export type DevRecording = {
  id: string;
  label: string;
  startedAt: string;
  frames: DevFrameTrace[];
};

export type DevStats = {
  fps: number;
  tripMs: number;
  inferMs: number;
};

export type DevState = {
  enabled: boolean;
  boundary: number;
  frame: HandFrame | null;
  hand: DevStats;
  pose: DevStats;
  presentedFps: number;
  traces: DevTrace[];
  recording: DevRecording | null;
  recordings: DevRecording[];
  toggle: () => void;
  push: (frame: HandFrame | null, metrics: FrameMetrics) => void;
  pushPose: (at: number, metrics: FrameMetrics) => void;
  pushPresentedFrames: (frames: number, at: number) => void;
  resetRates: () => void;
  pushTrace: (trace: DevTrace) => void;
  pushFrameTrace: (trace: Omit<DevFrameTrace, "atMs" | "index">) => void;
  record: (label: string) => void;
  stop: () => void;
};
