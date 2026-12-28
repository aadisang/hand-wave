# Hand Wave Inference

The service uses landmarks from the apps to recognize signs. The apps connect to `wss://<host>/v1/stream` with the `handwave.v1` protocol.

Follow the [setup procedure](../../README.MD#setup). Use `pnpm dev` to start the service. To change the recognition settings, edit `packages/contract/config.json`.
