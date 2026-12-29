# Hand Wave Inference

The service uses landmarks from the apps to recognize signs. The apps connect to `wss://<host>/v1/stream` with the `handwave.v2` protocol.

Follow the [setup procedure](../../README.MD#setup). Use `pnpm dev` to start the service. To change the recognition settings, edit `packages/contract/config.json`.

To test recognition with real signing, record signs in the dev panel of the web app and export them. Then replay the file through the service:

```sh
uv run --frozen python -m tools.replay <export.json> --url <service URL>
```
