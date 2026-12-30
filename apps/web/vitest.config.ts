import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    env: { NEXT_PUBLIC_INFERENCE_URL: "https://inference.invalid" },
    include: ["src/tests/**/*.test.ts"],
  },
});
