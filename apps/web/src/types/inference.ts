import type { components } from "@/lib/inference/generated/openapi";

type Schemas = components["schemas"];
type Sans<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

export type Connection = "idle" | "connecting" | "ready" | "error";

export type Frame = Schemas["LandmarkFrameItem"];
export type RecognizeIn = Schemas["RecognizeIn"];
export type RecognizeOut = Schemas["RecognizeOut"];
export type EndpointReason = Schemas["EndpointReason"];

export type Reply = Schemas["StreamResponse"];
/** A stream request before the socket stamps its envelope. */
export type Request = Sans<Schemas["StreamRequest"], "protocol" | "sequence">;

export type Stream = {
  accept: (frame: Frame | null) => void;
  reset: () => void;
  dispose: () => void;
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
  prediction: Schemas["PredictOut"];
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

/** A trace before the stream stamps its time. */
export type Trace = Sans<DecodeTrace | PredictTrace | FinalizeTrace, "at">;
