# Hand Wave Web

TanStack Start client for browser camera capture and real-time sign recognition.

After [repository setup](../../README.MD#setup), run `pnpm dev` to start the isolated backend and web app at `http://localhost:3000`.
Run `pnpm test` from the repository root to check hand selection, frame sampling, and stream resets.

The first web build or dev start downloads the two pinned MediaPipe models, verifies their SHA-256 hashes, and compresses them and the installed WASM binaries with Brotli. Generated files stay in the ignored `public/assets/mediapipe/` directory. The browser loads them from the site itself.

When upgrading MediaPipe, update `version` in `src/lib/mediapipe/assets.ts` to match the installed package. For model changes, update the pinned source, byte count, and checksum.
