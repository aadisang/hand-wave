import { cfg } from "@hand-wave/contract";
import type { Source } from "@/types/capture";

const cameraRate = { ideal: 60, max: 60 };
const screenRate = { ideal: cfg.stream.fps, max: cfg.stream.fps };
const gone = ["NotFoundError", "OverconstrainedError"];

// One stream at a time: the last source replaces the one before it.
export function createCapture() {
  let live: MediaStream | null = null;

  return async (source: Source | null, cameraId: string | null) => {
    live?.getTracks().forEach((track) => track.stop());
    live = null;
    if (source === "screen") live = await screen();
    if (source === "camera") live = await camera(cameraId);
    return live;
  };
}

export function explain(source: Source, error: Error) {
  const denied = error.name === "NotAllowedError";
  if (source === "camera")
    return denied
      ? "Camera access was denied."
      : "The camera could not be started.";
  return denied
    ? "Screen sharing was cancelled or denied."
    : "Screen sharing could not be started.";
}

function screen() {
  return navigator.mediaDevices.getDisplayMedia({
    audio: false,
    video: { frameRate: screenRate },
  });
}

async function camera(id: string | null) {
  // A saved camera can be unplugged. Use the default camera in its place.
  const stream = await device(id).catch((error: Error) =>
    id && gone.includes(error.name) ? device(null) : Promise.reject(error),
  );
  // Some cameras start in a slow format. Keep the stream if 60 FPS is not available.
  await stream
    .getVideoTracks()[0]
    ?.applyConstraints({ frameRate: cameraRate })
    .catch(() => {});
  return stream;
}

function device(id: string | null) {
  return navigator.mediaDevices.getUserMedia({
    audio: false,
    video: {
      width: { ideal: 1280 },
      height: { ideal: 720 },
      frameRate: cameraRate,
      ...(id ? { deviceId: { exact: id } } : { facingMode: "user" }),
    },
  });
}
