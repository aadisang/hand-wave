import { createHash } from "node:crypto";
import {
  copyFile,
  mkdir,
  readFile,
  readdir,
  rename,
  writeFile,
} from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";
import { brotliCompress, brotliDecompressSync } from "node:zlib";
import {
  binaryPath,
  compressedPath,
  hand,
  modelUrl,
  pose,
  version,
  wasmPath,
  type VisionModel,
} from "../src/lib/mediapipe/assets.ts";

const publicDir = join(import.meta.dirname, "../public");
const vision = join(
  import.meta.dirname,
  "../node_modules/@mediapipe/tasks-vision",
);

export async function prepareVisionAssets() {
  const installed = JSON.parse(
    await readFile(join(vision, "package.json"), "utf8"),
  );
  if (installed.version !== version) {
    throw new Error(
      "Update the vision asset version to match the installed MediaPipe version",
    );
  }
  await mkdir(join(publicDir, wasmPath), { recursive: true });
  await mkdir(join(publicDir, binaryPath), { recursive: true });
  await mkdir(join(publicDir, compressedPath, "models"), { recursive: true });
  const files = await readdir(join(vision, "wasm"));
  await Promise.all([
    ...files.map(async (name) => {
      const source = join(vision, "wasm", name);
      if (name.endsWith(".js"))
        return copyFile(source, join(publicDir, wasmPath, name));
      if (name.endsWith(".wasm")) {
        const file = join(publicDir, binaryPath, `${name}.br`);
        const data = await readFile(source);
        if (!(await cached(file))?.equals(data)) await compress(file, data);
      }
    }),
    ...[hand, pose].map(prepareModel),
  ]);
}

async function prepareModel(model: VisionModel) {
  const file = join(publicDir, modelUrl(model));
  const verified = (data: Uint8Array) =>
    data.length === model.bytes &&
    createHash("sha256").update(data).digest("hex") === model.sha256;
  const existing = await cached(file);
  if (existing && verified(existing)) return;

  const response = await fetch(
    `https://storage.googleapis.com/mediapipe-models/${model.source}`,
    {
      signal: AbortSignal.timeout(60_000),
    },
  );
  if (!response.ok) throw new Error(`${model.source}: HTTP ${response.status}`);
  const data = new Uint8Array(await response.arrayBuffer());
  if (!verified(data)) throw new Error(`Checksum mismatch: ${model.source}`);
  await compress(file, data);
}

async function cached(file: string) {
  try {
    return brotliDecompressSync(await readFile(file));
  } catch {
    return undefined;
  }
}

async function compress(file: string, data: Uint8Array) {
  const temp = `${file}.${process.pid}.tmp`;
  await writeFile(temp, await promisify(brotliCompress)(data));
  await rename(temp, file);
}
