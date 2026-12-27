import { fileURLToPath, URL } from "node:url";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import tailwindcss from "@tailwindcss/vite";
import viteReact from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";
import { defineConfig } from "vite";
import { prepareVisionAssets } from "./scripts/vision-assets.ts";
import { compressedPath } from "./src/lib/mediapipe/assets.ts";

await prepareVisionAssets();

const visionHeaders = {
  "Cache-Control": "public, max-age=31536000, immutable",
  "Content-Encoding": "br",
};

export default defineConfig({
  build: {
    cssMinify: "lightningcss",
  },
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  server: {
    host: "0.0.0.0",
    port: 3000,
    strictPort: true,
  },
  plugins: [
    tailwindcss(),
    {
      name: "vision-assets",
      configureServer(server) {
        server.middlewares.use(compressedPath, (req, res, next) => {
          res.setHeader("Content-Encoding", "br");
          if (req.url?.endsWith(".wasm.br"))
            res.setHeader("Content-Type", "application/wasm");
          next();
        });
      },
    },
    nitro({
      routeRules: {
        [`${compressedPath}/models/**`]: {
          headers: {
            ...visionHeaders,
            "Content-Type": "application/octet-stream",
          },
        },
        [`${compressedPath}/wasm/**`]: {
          headers: {
            ...visionHeaders,
            "Content-Type": "application/wasm",
          },
        },
      },
    }),
    tanstackStart({
      srcDirectory: "src",
      router: {
        routesDirectory: "routes",
      },
    }),
    viteReact(),
  ],
});
