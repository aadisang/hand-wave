import type { NextConfig } from "next";
import { modelsPath, wasmModule } from "./src/lib/mediapipe/assets.ts";

function compressed(source: string, type: string) {
  return {
    source,
    headers: [
      { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
      { key: "Content-Encoding", value: "br" },
      { key: "Content-Type", value: type },
    ],
  };
}

export default {
  // Keep repository instructions in the root AGENTS.md.
  agentRules: false,
  experimental: { agentUpgrade: false },
  async headers() {
    return [
      compressed(`${modelsPath}/:hash.task.br`, "application/octet-stream"),
      compressed(`${wasmModule}.wasm.br`, "application/wasm"),
    ];
  },
} satisfies NextConfig;
