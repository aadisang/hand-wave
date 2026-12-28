import { FilesetResolver } from "@mediapipe/tasks-vision";
import { wasmPath } from "./assets";

// Let WASM initialize while the page downloads the model.
const model = new TransformStream<Uint8Array, Uint8Array>();
export const modelAssetBuffer = model.readable.getReader();

export async function supplyModel(data: Uint8Array) {
  const writer = model.writable.getWriter();
  await writer.write(data);
  await writer.close();
}

export async function loadWorkerVisionFileset() {
  const files = await FilesetResolver.forVisionTasks(
    new URL(wasmPath, location.origin).href,
    true,
  );
  return { ...files, wasmBinaryPath: `${files.wasmBinaryPath}.br` };
}
