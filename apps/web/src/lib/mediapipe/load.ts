import { transfer, wrap } from "comlink";
import ky from "ky";
import { setBytes } from "@/stores/progress";
import type { HandDetectorApi, PoseDetectorApi } from "@/types/landmarks";
import type { VisionModel } from "@/types/vision";
import { hand, modelUrl, pose } from "./assets";

export function loadHand() {
  return load<HandDetectorApi>(
    hand,
    () =>
      new Worker(new URL("./hand-worker.ts", import.meta.url), {
        type: "module",
      }),
  );
}

export function loadPose() {
  return load<PoseDetectorApi>(
    pose,
    () =>
      new Worker(new URL("./pose-worker.ts", import.meta.url), {
        type: "module",
      }),
  );
}

async function load<T extends HandDetectorApi | PoseDetectorApi>(
  model: VisionModel,
  spawn: () => Worker,
) {
  const download = new AbortController();
  const signal = AbortSignal.any([
    download.signal,
    AbortSignal.timeout(90_000),
  ]);
  setBytes({ [model.name]: 0 });
  const response = await ky(modelUrl(model), {
    signal,
    retry: 0,
    timeout: false,
    onDownloadProgress: ({ transferredBytes }) =>
      setBytes({ [model.name]: transferredBytes }),
  });

  // Start WASM on receipt of the headers.
  const worker = spawn();
  const detector = wrap<T>(worker);
  const warm = async () => {
    const buffer = await response.arrayBuffer();
    if (buffer.byteLength !== model.bytes)
      throw new Error(`Incomplete model: ${model.name}`);
    await detector.warm(transfer(new Uint8Array(buffer), [buffer]));
    return detector;
  };
  // A worker error or a stalled start leaves Comlink calls pending.
  const failure = new Promise<never>((_, reject) => {
    worker.onerror = (event) => reject(new Error(event.message));
    signal.onabort = () => reject(signal.reason);
  });

  const ready = Promise.race([warm(), failure]);
  ready.catch(() => {
    worker.terminate();
    download.abort();
  });
  return ready;
}
