export type CameraState = {
  cameraId: string | null;
  setCameraId: (cameraId: string | null) => void;
};

export type CaptureKind = "camera" | "screen";

export type CaptureRequest =
  | { kind: "camera"; cameraId: string | null }
  | { kind: "screen" };

export type CaptureState =
  | { intent: null; status: "idle" }
  | { intent: null; status: "error"; message: string }
  | { intent: CaptureRequest; status: "starting" }
  | {
      intent: CaptureRequest;
      status: "live";
      stream: MediaStream;
      frameRate: number | null;
    };

export type CaptureSession = CameraState & {
  state: CaptureState;
  start: (kind: CaptureKind) => void;
  stop: () => void;
};
