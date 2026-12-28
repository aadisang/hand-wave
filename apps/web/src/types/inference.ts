import type { components } from "@/lib/inference/generated/openapi";
export type Connection = "idle" | "connecting" | "ready" | "error";

export type Frame = components["schemas"]["LandmarkFrameItem"];
export type InferOut = components["schemas"]["PredictOut"];
export type RecognizeIn = components["schemas"]["RecognizeIn"];
export type RecognizeOut = components["schemas"]["RecognizeOut"];
export type RecognitionState = components["schemas"]["RecognitionState"];
export type RecognitionContext = components["schemas"]["RecognitionContext"];
export type WirePrediction = components["schemas"]["Prediction"];
export type WireDecodeTrace = components["schemas"]["DecodeTrace"];
export type WireFinalizeTrace = components["schemas"]["FinalizeTrace"];

export type StreamCtrl = {
  start: () => void;
  reset: () => void;
  dispose: () => void;
  accept: (frame: Frame | null) => void;
};

export type DecodeTrace = {
  type: "decode";
  at: string;
  bufferedFrames: number;
  inputText: string;
  displayText: string;
  idleFrames: number;
  motion: number;
  latencyMs: number;
};

export type PredictTrace = {
  type: "predict";
  at: string;
  frames: number;
  idleFrames: number;
  motion: number;
  latencyMs: number;
  prediction: InferOut;
};

export type FinalizeTrace = {
  type: "finalize";
  at: string;
  text: string;
  confidence: number;
  committed: boolean;
  endpointReason: EndpointReason;
  segmentFrames: number;
};

export type EndpointReason = "idle" | "landmark-lost";

export type RequestPhase =
  | { kind: "idle" }
  | { kind: "decode"; id: number; epoch: number }
  | { kind: "finalize"; id: number; epoch: number };
export type PendingFinalize = {
  context: RecognitionContext;
  frames: Frame[];
  epoch: number;
};
