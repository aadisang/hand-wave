import type { components } from "@/lib/inference/generated/openapi";
import type { Prediction } from "./prediction";

type Schemas = components["schemas"];

export type Connection = "idle" | "connecting" | "ready" | "error";

export type Frame = Schemas["LandmarkFrame"];
/** One step of the model's fixed frame rate. Null means no hand in view. */
export type Tick = Frame | null;

export type Request = Schemas["StreamRequest"];
export type Message = Schemas["StreamMessage"];
export type Caption = Schemas["StreamCaptionMessage"];
export type Trace = Schemas["RecognitionTrace"];

export type StreamSink = {
  status: (connection: Connection) => void;
  show: (prediction: Prediction | null) => void;
  record: (trace: Trace) => void;
};

export type Stream = {
  accept: (frame: Tick) => void;
  reset: () => void;
  dispose: () => void;
};
