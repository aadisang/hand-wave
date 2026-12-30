import { expose } from "comlink";
import { FilesetResolver } from "@mediapipe/tasks-vision";
import type { DetectorApi, Tracker } from "@/types/landmarks";
import { wasmPath } from "./assets";
import { mute } from "./console";

export function serve<T, R>({ create, detect, reset }: Tracker<T, R>) {
  mute();
  // Let WASM initialize while the page downloads the model.
  const model = new TransformStream<Uint8Array, Uint8Array>();
  const ready = FilesetResolver.forVisionTasks(
    new URL(wasmPath, location.origin).href,
    false, // Turbopack bootstraps classic workers with importScripts.
  ).then((files) =>
    create(
      { ...files, wasmBinaryPath: `${files.wasmBinaryPath}.br` },
      model.readable.getReader(),
    ),
  );

  // MediaPipe requires increasing timestamps even after a camera restart.
  let clock = 0;

  expose({
    async warm(data) {
      const writer = model.writable.getWriter();
      await Promise.all([ready, writer.write(data), writer.close()]);
    },
    detect: ({ image, timestamp }) =>
      ready
        .then((tracker) => {
          const start = performance.now();
          clock = Math.max(timestamp, clock + 1);
          const result = detect(tracker, image, clock);
          return { ...result, inferenceMs: performance.now() - start };
        })
        .finally(() => image.close()),
    reset,
  } satisfies DetectorApi<R>);
}
