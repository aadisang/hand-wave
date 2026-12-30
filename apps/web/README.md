# Hand Wave Web

The web app uses the camera or a shared screen to recognize signs.

1. Complete the [setup procedure](../../README.MD#setup).
2. Run `pnpm dev` from the root directory.
3. Open `http://localhost:3000` in a browser that supports WebAssembly SIMD.

Run `pnpm test` from the root directory to test the web app and the service.

## Next.js and PostHog

`pnpm dev` and the release workflow supply `NEXT_PUBLIC_INFERENCE_URL`. For a standalone build, set it to the inference service origin in `apps/web/.env.local` and run `pnpm build` at the repository root.

Analytics is off unless `NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN` is set at build time. Use the PostHog project token, never a personal API key. Configure it in the Vercel project for production. The server sends events to US ingestion by default. For EU projects, set `POSTHOG_HOST=https://eu.i.posthog.com` on the server.

The [event schema](src/analytics/events.ts) defines the names and properties accepted by `POST /api/events`. Each page load gets a fresh random ID. Funnels measure activity within a page load, including client-side navigation. They cannot measure returning visitors.

To check the integration locally without sending data to PostHog:

1. Start a local collector in a separate terminal:

   ```sh
   node -e 'require("node:http").createServer((req,res)=>{req.on("data",b=>console.log(b.toString()));req.on("end",()=>res.end())}).listen(3921,"localhost")'
   ```

2. Run `NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN=phc_test POSTHOG_HOST=http://localhost:3921 pnpm dev` from the repository root.
3. Open `/privacy?test=private`, follow the home link, start the camera, and sign. Check for two `$pageview` events, `capture_requested`, `capture_started`, `recognition_connected`, and one `first_caption`. Stop the camera. Expect `capture_stopped` without `recognition_interrupted`.
4. Check that neither the query string nor caption text appears. Reload to verify the ID changes. With Do Not Track or Global Privacy Control enabled, the collector should stay silent.
