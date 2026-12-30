import type { NextConfig } from "next";
import { modelsPath, wasmModule } from "./src/lib/mediapipe/assets.ts";

function brotliHeaders(source: string, contentType: string) {
  return {
    source,
    headers: [
      { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
      { key: "Content-Encoding", value: "br" },
      { key: "Content-Type", value: contentType },
    ],
  };
}

export default {
  // Keep repository instructions in the root AGENTS.md.
  agentRules: false,
  experimental: { agentUpgrade: false },
  async headers() {
    return [
      brotliHeaders(`${modelsPath}/:hash.task.br`, "application/octet-stream"),
      brotliHeaders(`${wasmModule}.wasm.br`, "application/wasm"),
    ];
  },
} satisfies NextConfig;
