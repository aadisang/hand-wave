"""Cuts a fixed-rate stream of landmark frames into signs and recognizes each one."""

from __future__ import annotations

import asyncio
import logging
from collections import deque
from collections.abc import Callable
from dataclasses import dataclass, field
from itertools import islice

from inference.generated.tunings import DECODE, STREAM
from inference.model import ModelBackend
from inference.recognition import recognize
from inference.schemas import (
    EndpointReason,
    LandmarkFrame,
    Prediction,
    RecognitionTrace,
    StreamCaptionMessage,
    StreamErrorMessage,
    StreamReadyMessage,
)
from inference.state import RecognitionContext, RecognitionState, RecognizeIn, RecognizeOut

logger = logging.getLogger(__name__)

SUBPROTOCOL = "handwave.v2"
HAND_POINTS = 21
AXES = 3
# A committed caption stays this many frames unless the hand moves again.
HOLD = round(2 * STREAM.hold_ms * STREAM.fps / 1_000)


@dataclass
class Still:
    """A hand is in view and has not moved yet."""

    frames: deque[LandmarkFrame] = field(default_factory=lambda: deque(maxlen=DECODE.window))
    seen: int = 0
    last: LandmarkFrame | None = None
    started_at: int | None = None
    decoded_at: int | None = None


@dataclass
class Moving(Still):
    """The sign is under way. It ends when the hand rests or leaves for long enough."""

    idle_since: int | None = None
    missing_since: int | None = None


@dataclass
class Ended:
    """The sign is over. The next one starts when the hand moves again."""

    last: LandmarkFrame | None = None


@dataclass
class Sign:
    """What finalizes a sign: its frames and how it ended."""

    frames: list[LandmarkFrame]
    context: RecognitionContext


@dataclass
class Decoding:
    task: asyncio.Task[None]
    # A sign that ends during its decode waits here for the reply.
    ended: Sign | None = None


@dataclass
class Finalizing:
    task: asyncio.Task[None]


Message = StreamReadyMessage | StreamCaptionMessage | StreamErrorMessage


class RecognitionStream:
    """One client's stream. `feed` takes one frame per tick, or None for no hand."""

    def __init__(self, backend: ModelBackend, send: Callable[[Message], None]) -> None:
        self.backend = backend
        self.send = send
        self.epoch = 0
        self.tick = 0
        self.segment: Still | Moving | Ended = Still()
        self.flight: Decoding | Finalizing | None = None
        self.state: RecognitionState | None = None
        self.shown: Prediction | None = None
        self.hold_until: int | None = None

    def reset(self, epoch: int) -> None:
        self.close()
        self.epoch = epoch
        self.segment = Still()
        self.state = self.shown = self.hold_until = None

    def close(self) -> None:
        if self.flight:
            self.flight.task.cancel()
        self.flight = None

    def feed(self, frame: LandmarkFrame | None) -> None:
        self.tick += 1
        if self.hold_until is not None and self.tick >= self.hold_until:
            self.clear()
        if frame is None:
            self.miss()
        else:
            self.sample(frame)

    def sample(self, frame: LandmarkFrame) -> None:
        speed = motion(self.segment.last, frame)
        moved = speed >= STREAM.motion
        if moved:
            self.hold_until = None

        if isinstance(self.segment, Ended):
            if not moved:
                self.segment.last = frame
                return
            self.segment = Still()
        if moved:
            self.segment = Moving(
                self.segment.frames,
                self.segment.seen,
                self.segment.last,
                self.segment.started_at,
                self.segment.decoded_at,
            )
        elif isinstance(self.segment, Moving):
            self.segment.idle_since = self.segment.idle_since or self.tick
            self.segment.missing_since = None
        segment = self.segment
        segment.last = frame
        segment.started_at = segment.started_at or self.tick
        segment.frames.append(frame)
        segment.seen += 1

        if isinstance(segment, Moving) and self.since(segment.idle_since) >= STREAM.idle:
            return self.end(segment, EndpointReason.idle)
        if (
            self.since(segment.started_at) < STREAM.min
            or (segment.decoded_at and self.since(segment.decoded_at) < STREAM.stride)
            or self.flight
        ):
            return None
        segment.decoded_at = self.tick
        self.decode(list(segment.frames), self.context(segment, speed))
        return None

    def miss(self) -> None:
        segment = self.segment
        if isinstance(segment, Ended):
            return
        short = self.since(segment.started_at) < STREAM.min
        if not isinstance(segment, Moving) or (short and self.state is None and not self.flight):
            self.clear()
            self.state = None
            self.segment = Still()
            return
        segment.missing_since = segment.missing_since or self.tick
        segment.idle_since = segment.idle_since or self.tick
        if (
            self.since(segment.missing_since) >= STREAM.lost
            or self.since(segment.idle_since) >= STREAM.idle
        ):
            self.end(segment, EndpointReason.landmark_lost)

    def end(self, segment: Moving, reason: EndpointReason) -> None:
        sign = Sign(list(segment.frames), self.context(segment, 0, reason))
        self.hold_until = None
        self.segment = Ended()
        if isinstance(self.flight, Decoding):
            self.flight.ended = sign
        elif not self.flight:
            self.finalize(sign)
        # A sign that ends while the one before it finalizes was never decoded.

    def decode(self, frames: list[LandmarkFrame], context: RecognitionContext) -> None:
        async def run() -> None:
            out = await self.ask(RecognizeIn(frames=frames, state=self.state, context=context))
            ended = self.flight.ended if isinstance(self.flight, Decoding) else None
            self.flight = None
            if out is not None:
                self.state = out.state
                self.show(out.display_prediction, False, out.trace)
            if ended:
                self.finalize(ended)

        self.flight = Decoding(asyncio.create_task(run()))

    def finalize(self, sign: Sign) -> None:
        state, self.state = self.state, None
        # A sign that was never decoded has nothing to finalize.
        if state is None:
            return self.clear()

        async def run() -> None:
            out = await self.ask(
                RecognizeIn(frames=sign.frames, state=state, context=sign.context, finalize=True)
            )
            self.flight = None
            if out is not None:
                self.show(out.display_prediction, out.committed, out.trace)
                if out.display_prediction:
                    self.hold_until = self.tick + HOLD

        self.flight = Finalizing(asyncio.create_task(run()))
        return None

    async def ask(self, payload: RecognizeIn) -> RecognizeOut | None:
        try:
            return await recognize(payload, self.backend)
        except Exception as error:
            logger.exception("recognition.failed")
            self.state = None
            self.clear()
            if not isinstance(self.segment, Ended):
                self.segment = Still()
            self.send(StreamErrorMessage.model_validate({"type": "error", "detail": str(error)}))
            return None

    def show(
        self,
        prediction: Prediction | None,
        committed: bool,
        trace: RecognitionTrace | None = None,
    ) -> None:
        self.shown = prediction
        self.send(
            StreamCaptionMessage.model_validate(
                {
                    "type": "caption",
                    "epoch": self.epoch,
                    "prediction": prediction,
                    "committed": committed,
                    "trace": trace,
                }
            )
        )

    def clear(self) -> None:
        self.hold_until = None
        if self.shown:
            self.show(None, False)

    def since(self, tick: int | None) -> int:
        return self.tick - tick if tick else 0

    def context(
        self, segment: Still, speed: float, reason: EndpointReason | None = None
    ) -> RecognitionContext:
        moving = segment if isinstance(segment, Moving) else None
        return RecognitionContext(
            idle_frames=self.since(moving.idle_since) + 1 if moving and moving.idle_since else 0,
            missing_frames=self.since(moving.missing_since) if moving else 0,
            segment_frames=segment.seen,
            motion=speed,
            endpoint_reason=reason,
        )


def motion(before: LandmarkFrame | None, after: LandmarkFrame) -> float:
    """Mean x/y travel of the hand landmarks between two frames."""
    if before is None:
        return 0
    travel = (abs(a - b) for a, b in zip(before.root, after.root, strict=True))
    points = zip(*[islice(travel, HAND_POINTS * AXES)] * AXES, strict=True)
    return sum(x + y for x, y, _ in points) / HAND_POINTS
