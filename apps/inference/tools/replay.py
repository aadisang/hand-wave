"""Replay a dev panel export of real signing through a running service.

Each recording is resampled as the clients do and streamed at the real frame
rate, so the service cuts and commits it as it would live. A recording passes
when its committed captions spell its label.
"""

from __future__ import annotations

import argparse
import asyncio
import json
import sys
from pathlib import Path
from typing import Any

import aiohttp

from inference.generated.tunings import STREAM
from inference.policy import clean
from inference.schemas import Frame
from inference.streaming import SUBPROTOCOL

TICK_MS = 1_000 / STREAM.fps
# No caption for this long means the service has settled the recording.
QUIET_SECONDS = 3


def resample(frames: list[dict[str, Any]]) -> list[Frame | None]:
    """One entry for each tick of the fixed frame rate. None means no hand in view."""
    first, *rest = frames
    ticks: list[Frame | None] = [first["features"]]
    last, due = first, first["atMs"] + TICK_MS
    for item in rest:
        before, after = last["features"], item["features"]
        while due <= item["atMs"]:
            t = (due - last["atMs"]) / (item["atMs"] - last["atMs"])
            ticks.append(
                after
                if before is None or after is None
                else [a + (b - a) * t for a, b in zip(before, after, strict=True)]
            )
            due += TICK_MS
        last = item
    return ticks


async def replay(client: aiohttp.ClientSession, url: str, recording: dict[str, Any]) -> list[str]:
    """Streams one recording, then no hand, and returns the captions the service committed."""
    committed: list[str] = []
    async with client.ws_connect(url, protocols=[SUBPROTOCOL]) as socket:
        await socket.receive_json()
        for tick in [*resample(recording["frames"]), *[None] * (STREAM.lost + 1)]:
            await socket.send_json(
                {"type": "frame"} if tick is None else {"type": "frame", "frame": tick}
            )
            await asyncio.sleep(TICK_MS / 1_000)
        while True:
            try:
                async with asyncio.timeout(QUIET_SECONDS):
                    message = await socket.receive_json()
            except TimeoutError:
                return committed
            if message["type"] == "caption" and message["committed"]:
                committed.append(message["prediction"]["label"])


async def run(export: Path, origin: str) -> int:
    url = origin.replace("http", "ws", 1) + "/v1/stream"
    recordings = json.loads(export.read_text())["recordings"]
    failed = 0
    async with aiohttp.ClientSession() as client:
        for recording in recordings:
            committed = await replay(client, url, recording)
            passed = clean(" ".join(committed)) == clean(recording["label"])
            failed += not passed
            print(f"{'pass' if passed else 'FAIL'}  {recording['label']!r} -> {committed}")
    print(f"{len(recordings) - failed} of {len(recordings)} recordings passed")
    return 1 if failed else 0


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("export", type=Path, help="A file from the dev panel's Export button")
    parser.add_argument("--url", required=True, help="The service origin, as `pnpm dev` prints it")
    args = parser.parse_args()
    sys.exit(asyncio.run(run(args.export, args.url)))
