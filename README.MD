# Hand Wave

Hand Wave uses a Python service to recognize signs from the web and iOS apps.

[Watch the demo on YouTube](https://youtu.be/KzZ0YsMSmO8)

## Setup

Install these tools:

- Node.js 22.18 or later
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

## Development

```sh
pnpm dev
```

This command starts the service and the web app.

For the iOS app, run `pnpm dev:mobile`. This command starts only the service.

## Tests and releases

Run `pnpm test` to test the web app and the service. For iOS, run `WebSocketDeadlineTests` in Xcode.

Each merge into `main` starts the **Release** workflow. After the checks pass, Fastlane gets the signing profile from Apple and uploads the iOS app. It submits the build for beta review when required and verifies the build in both **Internal Testers** and **Beta Group** before the website goes live. The release summary shows the review status. External testers can use the existing TestFlight invite after Apple approves the build.

## Research credits

- [Questure Tracker](https://github.com/tyleryzw/Questure_Tracker)
- [MiCT-RANet for ASL Fingerspelling](https://github.com/fmahoudeau/MiCT-RANet-ASL-FingerSpelling)
- [A Two-Stream Neural Network for Pose-Based Handshape Recognition in American Sign Language](https://link.springer.com/chapter/10.1007/978-3-031-44237-7_29)
- [Mixed 3D/2D Convolutional Tube for Human Action Recognition](https://www.microsoft.com/en-us/research/uploads/prod/2018/05/Zhou_MiCT_Mixed_3D2D_CVPR_2018_paper.pdf)
- [Fingerspelling Recognition in the Wild with Iterative Visual Attention](https://arxiv.org/pdf/1908.10546.pdf)
- [FSBoard: Over 3 million characters of ASL fingerspelling collected via smartphones](https://arxiv.org/abs/2407.15806)
