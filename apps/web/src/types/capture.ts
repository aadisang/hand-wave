export type Source = "camera" | "screen";

export type Capture = {
  /** The requested source. Null while idle or after a failure. */
  source: Source | null;
  /** The live stream. Null until the source opens. */
  stream: MediaStream | null;
  cameraId: string | null;
  error: string | null;
  starting: boolean;
  start: (source: Source) => void;
  stop: () => void;
  pick: (cameraId: string | null) => void;
};
