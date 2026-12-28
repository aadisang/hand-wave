import { createHash } from "node:crypto";
import { copyFile, mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";
import { brotliCompress, brotliDecompressSync } from "node:zlib";
import ky from "ky";
import {
  hand,
  modelUrl,
  modelsPath,
  pose,
  wasmModule,
  wasmPath,
} from "../src/lib/mediapipe/assets.ts";

const publicDir = join(import.meta.dirname, "../public");
const vision = join(
  import.meta.dirname,
  "../node_modules/@mediapipe/tasks-vision",
);
const compress = promisify(brotliCompress);

export async function prepareVisionAssets() {
  const { version } = JSON.parse(
    await readFile(join(vision, "package.json"), "utf8"),
  );
  if (!wasmPath.endsWith(`/${version}`))
    throw new Error("Update the MediaPipe version in assets.ts");
  await mkdir(join(publicDir, wasmPath), { recursive: true });
  await mkdir(join(publicDir, modelsPath), { recursive: true });
  const source = join(vision, "wasm/vision_wasm_module_internal");
  await Promise.all([
    copyFile(`${source}.js`, join(publicDir, `${wasmModule}.js`)),
    prepareWasm(source),
    ...[hand, pose].map(async (model) => {
      const path = modelUrl(model);
      const valid = (data: Uint8Array) =>
        data.length === model.bytes &&
        createHash("sha256").update(data).digest("hex") === model.sha256;
      if (valid(await cached(path))) return;
      const buffer = await ky(
        `https://storage.googleapis.com/mediapipe-models/${model.source}`,
        { timeout: 60_000 },
      ).arrayBuffer();
      const data = new Uint8Array(buffer);
      if (!valid(data)) throw new Error(`Checksum mismatch: ${model.source}`);
      await publish(path, data);
    }),
  ]);
}

async function prepareWasm(source: string) {
  const path = `${wasmModule}.wasm.br`;
  const data = await readFile(`${source}.wasm`);
  if (!data.equals(await cached(path))) await publish(path, data);
}

async function cached(path: string) {
  try {
    return brotliDecompressSync(await readFile(join(publicDir, path)));
  } catch {
    return new Uint8Array();
  }
}

async function publish(path: string, data: Uint8Array) {
  const file = join(publicDir, path);
  const temp = `${file}.${process.pid}.tmp`;
  await writeFile(temp, await compress(data));
  await rename(temp, file);
}
