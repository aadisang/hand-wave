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
# As in the clients, a gap between frames this long abandons the sign.
STALL_MS = STREAM.hold_ms / 2
# No caption for this long means the service has settled.
QUIET_SECONDS = 3
# While a sign looks open, wait this long for its last caption. The stream has no
# end marker: a still hand that leaves is dropped without a caption.
FINAL_SECONDS = 60


def runs(frames: list[dict[str, Any]]) -> list[list[Frame | None]]:
    """The recording as ticks of the fixed frame rate, cut where the camera stalled.

    None means no hand in view.
    """
    result: list[list[Frame | None]] = []
    last, due = None, 0.0
    for item in frames:
        after, at = item["features"], item["atMs"]
        if last is None or at - last["atMs"] > STALL_MS:
            result.append([after])
            due = at + TICK_MS
        else:
            before = last["features"]
            while due <= at:
                t = (due - last["atMs"]) / (at - last["atMs"])
                result[-1].append(
                    after
                    if before is None or after is None
                    else [a + (b - a) * t for a, b in zip(before, after, strict=True)]
                )
                due += TICK_MS
        last = item
    return result


async def replay(client: aiohttp.ClientSession, url: str, recording: dict[str, Any]) -> list[str]:
    """Streams one recording, then no hand, and returns the captions the service committed."""
    committed: list[str] = []
    clock = asyncio.get_running_loop().time
    epoch = 0
    # A sign looks open from a decode until it finalizes or its caption clears.
    is_open = False
    heard = clock()

    async with client.ws_connect(url, protocols=[SUBPROTOCOL]) as socket:
        await socket.receive_json()

        async def read() -> None:
            nonlocal is_open, heard
            async for message in socket:
                caption = message.json()
                # As in the clients, a caption from before a reset is stale.
                if caption["type"] != "caption" or caption["epoch"] != epoch:
                    continue
                heard = clock()
                if trace := caption.get("trace"):
                    is_open = trace.get("finalize") is None
                elif caption.get("prediction") is None:
                    is_open = False
                if caption["committed"]:
                    committed.append(caption["prediction"]["label"])

        async def send(request: dict[str, Any]) -> None:
            nonlocal heard
            await socket.send_json(request)
            heard = clock()

        reader = asyncio.create_task(read())
        for index, ticks in enumerate(runs(recording["frames"])):
            if index:
                epoch, is_open = epoch + 1, False
                await send({"type": "reset", "epoch": epoch})
            for tick in ticks:
                await send({"type": "frame"} if tick is None else {"type": "frame", "frame": tick})
                await asyncio.sleep(TICK_MS / 1_000)
        for _ in range(STREAM.lost + 1):
            await send({"type": "frame"})

        deadline = clock() + FINAL_SECONDS
        while clock() - heard < QUIET_SECONDS or (is_open and clock() < deadline):
            await asyncio.sleep(0.1)
        reader.cancel()
    return committed


async def run(export: Path, origin: str) -> int:
    url = origin.replace("http", "ws", 1) + "/v1/stream"
    recordings = json.loads(export.read_text())["recordings"]
    passed = 0
    async with aiohttp.ClientSession() as client:
        for recording in recordings:
            label = recording["label"]
            if not recording["frames"]:
                print(f"FAIL  {label!r} has no frames")
                continue
            committed = await replay(client, url, recording)
            ok = clean(" ".join(committed)) == clean(label)
            passed += ok
            print(f"{'pass' if ok else 'FAIL'}  {label!r} -> {committed}")
    print(f"{passed} of {len(recordings)} recordings passed")
    return 0 if passed == len(recordings) else 1


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("export", type=Path, help="A file from the dev panel's Export button")
    parser.add_argument("--url", required=True, help="The service origin, as `pnpm dev` prints it")
    args = parser.parse_args()
    sys.exit(asyncio.run(run(args.export, args.url)))
