import { transfer, wrap, type Remote } from "comlink";
import ky from "ky";
import { setBytes } from "@/stores/progress";
import type { VisionModel } from "@/types/vision";
import type { HandDetectorApi, PoseDetectorApi } from "@/types/landmarks";
import { hand, modelUrl, pose } from "./assets";

export function loadHand() {
  return load<HandDetectorApi>(
    hand,
    () =>
      new Worker(new URL("./detector-worker.ts", import.meta.url), {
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
  const controller = new AbortController();
  const signal = AbortSignal.any([
    controller.signal,
    AbortSignal.timeout(90_000),
  ]);
  setBytes({ [model.name]: 0 });
  const response = await ky(modelUrl(model), {
    signal,
    retry: 0,
    timeout: false,
    onDownloadProgress({ transferredBytes }) {
      if (!signal.aborted) setBytes({ [model.name]: transferredBytes });
    },
  });

  // Start WASM on receipt of the headers. A worker error leaves Comlink calls pending.
  const worker = spawn();
  const detector = wrap<T>(worker);
  async function warm() {
    const buffer = await response.arrayBuffer();
    signal.throwIfAborted();
    if (buffer.byteLength !== model.bytes)
      throw new Error(`Incomplete model: ${model.name}`);
    await detector.warm(transfer(new Uint8Array(buffer), [buffer]));
    worker.onerror = signal.onabort = null;
    return detector;
  }

  return new Promise<Remote<T>>((resolve, reject) => {
    const abort = (error: unknown) => controller.abort(error);
    worker.onerror = (event) => abort(new Error(event.message));
    signal.onabort = () => {
      worker.terminate();
      reject(signal.reason);
    };
    void warm().then(resolve, abort);
  });
}
