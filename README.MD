# Hand Wave

Hand Wave uses a Python service to recognize signs from the web and iOS apps.

[Watch the demo on YouTube](https://youtu.be/KzZ0YsMSmO8)

## Setup

Install these tools:

- Node.js 22 or later
- pnpm 10.33 or later
- Python 3.11 or 3.12
- uv
- moon

Run these commands from the root directory:

```sh
python3 scripts/download_models.py
pnpm install
uv sync --project apps/inference --group deploy
uv run --project apps/inference --group deploy modal setup
uv run --project apps/inference --group deploy modal environment create dev
```

The script downloads the models from GitHub Releases. It checks each SHA-256 checksum. It skips files with the correct checksum.

## Development

```sh
pnpm dev
```

This command starts the Modal service and the web app. It sets the service address for both apps.

For iOS only, use `pnpm dev:mobile`. Keep the service active during the test.

## Testing and releases

1. Install Chromium with `pnpm --filter @hand-wave/web exec playwright install chromium`.
2. Run `pnpm test` to test both apps and the service.
3. Read the results in `artifacts/e2e`.

Each merge into `main` starts the **Release** workflow. If the checks pass, the workflow publishes the website and sends the iOS app to TestFlight. Both apps use the service from the same commit.

## Research Credits

- [Questure Tracker](https://github.com/tyleryzw/Questure_Tracker)
- [MiCT-RANet for ASL Fingerspelling](https://github.com/fmahoudeau/MiCT-RANet-ASL-FingerSpelling)
- [A Two-Stream Neural Network for Pose-Based Handshape Recognition in American Sign Language](https://link.springer.com/chapter/10.1007/978-3-031-44237-7_29)
- [Mixed 3D/2D Convolutional Tube for Human Action Recognition](https://www.microsoft.com/en-us/research/uploads/prod/2018/05/Zhou_MiCT_Mixed_3D2D_CVPR_2018_paper.pdf)
- [Fingerspelling Recognition in the Wild with Iterative Visual Attention](https://arxiv.org/pdf/1908.10546.pdf)
- [FSBoard: Over 3 million characters of ASL fingerspelling collected via smartphones](https://arxiv.org/abs/2407.15806)
