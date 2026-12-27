import { FilesetResolver } from "@mediapipe/tasks-vision";
import { binaryPath, wasmPath } from "./assets";

type WasmFileset = Awaited<ReturnType<typeof FilesetResolver.forVisionTasks>>;

// Each worker starts WASM immediately. MediaPipe reads the single transferred
// model buffer when the page finishes consuming its HTML preload.
const model = new TransformStream<Uint8Array, Uint8Array>();
export const modelAssetBuffer = model.readable.getReader();

export async function supplyModel(data: Uint8Array) {
  const writer = model.writable.getWriter();
  await writer.write(data);
  await writer.close();
}

export async function loadWorkerVisionFileset(): Promise<WasmFileset> {
  const fileset = await FilesetResolver.forVisionTasks(
    new URL(wasmPath, location.origin).href,
  );
  await installModuleFactory(fileset.wasmLoaderPath);
  const binary = fileset.wasmBinaryPath.split("/").pop();
  return {
    ...fileset,
    wasmLoaderPath: "",
    wasmBinaryPath: `${location.origin}${binaryPath}/${binary}.br`,
  };
}

async function installModuleFactory(loaderPath: string) {
  const source = await loadScript(loaderPath);
  // MediaPipe's task runner expects this factory on the worker global. Vite
  // module workers do not get that from MediaPipe's internal script helper.
  (0, eval)(`${source}\n;globalThis.ModuleFactory = ModuleFactory;`);
  if (!("ModuleFactory" in globalThis)) {
    throw new Error("MediaPipe WASM module factory did not install");
  }
}

function loadScript(url: string) {
  return fetch(url).then((response) => {
    if (!response.ok) {
      throw new Error(
        `Could not load MediaPipe WASM loader: ${response.status}`,
      );
    }
    return response.text();
  });
}
