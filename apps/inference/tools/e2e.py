"""Exercise a running service's real protocol and save its transcript, including failed runs."""

from __future__ import annotations

import argparse
import asyncio
import json
import sys
import time
from pathlib import Path
from typing import Any

import aiohttp

from inference.generated.tunings import DECODE, STREAM
from inference.schemas import StreamCaptionMessage

PROTOCOL = "handwave.v2"
# The first decode of a sign runs at this frame.
FIRST = STREAM.min + 1


def check(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)


def still(count: int) -> list[list[float]]:
    return [[0.0] * 162] * count


def moving(count: int) -> list[list[float]]:
    return [[index * 0.01] * 162 for index in range(count)]


async def exercise(url: str, deployment_id: str, report: dict[str, Any]) -> None:
    """Real requests only: no model replacement, mocked transport, or skipped cases."""
    checks = report["checks"]
    transcript = report["transcript"]
    ws_url = url.replace("https://", "wss://").replace("http://", "ws://") + "/v1/stream"

    def passed(name: str) -> None:
        checks.append({"name": name, "status": "passed"})

    async with aiohttp.ClientSession(timeout=aiohttp.ClientTimeout(total=30)) as client:
        async with client.get(f"{url}/v1/health") as response:
            response.raise_for_status()
            health = await response.json()
        transcript.append({"request": "GET /v1/health", "response": health})
        check(health == {"ok": True, "deployment_id": deployment_id}, "Wrong service identity")
        passed("deployment identity")

        try:
            unexpected = await client.ws_connect(ws_url)
        except aiohttp.WSServerHandshakeError as exc:
            transcript.append({"request": "WebSocket without subprotocol", "status": exc.status})
            check(exc.status == 403, "Unexpected handshake rejection")
        else:
            await unexpected.close()
            raise AssertionError(f"Accepted a WebSocket without {PROTOCOL}")
        passed("invalid WebSocket handshake rejected")

        async def receive(
            ws: aiohttp.ClientWebSocketResponse, name: str, expected: str
        ) -> dict[str, Any]:
            started = time.monotonic()
            async with asyncio.timeout(60):
                message = await ws.receive_json()
            transcript.append(
                {
                    "check": name,
                    "response": message,
                    "elapsed_seconds": round(time.monotonic() - started, 3),
                }
            )
            check(message.get("type") == expected, f"{name}: expected a {expected} message")
            if expected == "caption":
                StreamCaptionMessage.model_validate(message)
            if expected == "error":
                check(bool(message.get("detail")), f"{name}: missing error detail")
            return message

        async def send(
            ws: aiohttp.ClientWebSocketResponse, name: str, payload: dict[str, Any]
        ) -> None:
            transcript.append({"check": name, "request": payload})
            await ws.send_json(payload)

        async def decode(
            ws: aiohttp.ClientWebSocketResponse,
            name: str,
            frames: list[list[float]],
            buffered: int,
            epoch: int = 0,
        ) -> None:
            await send(ws, name, {"type": "frames", "frames": frames})
            caption = await receive(ws, name, "caption")
            trace = caption["trace"]
            check(trace.get("prediction") is not None, f"{name}: model did not run")
            check(
                trace.get("decode", {}).get("buffered_frames") == buffered,
                f"{name}: wrong stream window",
            )
            check(caption["epoch"] == epoch, f"{name}: wrong epoch")
            passed(name)

        async def rejected(
            ws: aiohttp.ClientWebSocketResponse, name: str, payload: dict[str, Any]
        ) -> None:
            await send(ws, name, payload)
            await receive(ws, name, "error")
            passed(name)

        async with client.ws_connect(ws_url, protocols=[PROTOCOL]) as ws:
            check(ws.protocol == PROTOCOL, "Wrong negotiated protocol")
            await receive(ws, "ready", "ready")
            passed("versioned stream handshake")
            await decode(ws, "actual checkpoint inference", still(FIRST), FIRST)
            await decode(ws, "frames accumulate", still(STREAM.stride), FIRST + STREAM.stride)
            await rejected(ws, "bad feature width", {"type": "frames", "frames": [[0.0]]})
            await rejected(ws, "unknown message", {"type": "recognize", "frames": still(1)})
            await rejected(ws, "missing epoch", {"type": "reset"})
            await rejected(
                ws,
                "oversized frame batch",
                {"type": "frames", "frames": still(DECODE.window + 1)},
            )
            await decode(
                ws,
                "invalid input leaves stream usable and unchanged",
                still(STREAM.stride),
                FIRST + 2 * STREAM.stride,
            )
            async with client.ws_connect(ws_url, protocols=[PROTOCOL]) as other:
                await receive(other, "second client ready", "ready")
                await decode(
                    other, "concurrent client has independent frame state", still(FIRST), FIRST
                )
            await decode(
                ws,
                "other client does not alter first client state",
                still(STREAM.stride),
                FIRST + 3 * STREAM.stride,
            )
            # One message is one burst: its decode starts at the first frame that is due.
            await send(ws, "fill the window", {"type": "frames", "frames": still(DECODE.window)})
            await receive(ws, "fill the window", "caption")
            await decode(ws, "rolling window remains bounded", still(STREAM.stride), DECODE.window)

            await send(ws, "reset", {"type": "reset", "epoch": 7})
            await send(
                ws,
                "sign then no hand",
                {"type": "frames", "frames": [*moving(FIRST), *[None] * (STREAM.lost + 1)]},
            )
            caption = await receive(ws, "reset starts a fresh sign", "caption")
            check(
                caption["epoch"] == 7 and caption["trace"]["decode"]["buffered_frames"] == FIRST,
                "Reset kept the previous sign",
            )
            passed("reset starts a fresh sign")
            final = await receive(ws, "service ends the sign", "caption")
            finalize = final["trace"].get("finalize")
            check(finalize is not None, "The service did not finalize a sign whose hand left")
            check(finalize["endpoint_reason"] == "landmark-lost", "Wrong endpoint reason")
            check(finalize["segment_frames"] == FIRST, "Wrong segment length")
            passed("service ends the sign")
            # After a sign ends, the next one starts at the first frame that moves.
            await decode(ws, "the next sign has no old frames", moving(FIRST + 1), FIRST, epoch=7)
        async with client.ws_connect(ws_url, protocols=[PROTOCOL]) as ws:
            await receive(ws, "reconnect ready", "ready")
            await decode(ws, "disconnect and reconnect start a fresh session", still(FIRST), FIRST)


def run(args: argparse.Namespace) -> int:
    args.output.mkdir(parents=True, exist_ok=True)
    report: dict[str, Any] = {
        "url": args.url,
        "deployment_id": args.deployment_id,
        "status": "failed",
        "checks": [],
        "transcript": [],
    }
    try:
        asyncio.run(exercise(args.url, args.deployment_id, report))
        report["status"] = "passed"
    except Exception as exc:
        report["error"] = {
            "type": type(exc).__name__,
            "message": str(exc) or "Service check timed out",
        }
    finally:
        path = args.output / "transcript.json"
        path.write_text(json.dumps(report, indent=2) + "\n")
    print(f"Backend E2E {report['status']}: {path}")
    if error := report.get("error"):
        print(error)
    return 0 if report["status"] == "passed" else 1


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", required=True)
    parser.add_argument("--deployment-id", required=True)
    parser.add_argument("--output", type=Path, required=True)
    sys.exit(run(parser.parse_args()))
