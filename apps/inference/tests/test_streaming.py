"""Sign segmentation failure modes that E2E cannot force: each needs a model
reply to land at an exact tick, which a real model does not allow."""

import asyncio

import pytest

from inference import streaming
from inference.generated.tunings import STREAM
from inference.recognition import empty_state
from inference.schemas import (
    EndpointReason,
    FinalizeTrace,
    LandmarkFrame,
    Prediction,
    RecognitionTrace,
    StreamCaptionMessage,
)
from inference.state import RecognizeIn, RecognizeOut
from inference.streaming import RecognitionStream

pytestmark = pytest.mark.anyio
HOLD = round(2 * STREAM.hold_ms * STREAM.fps / 1_000)


def frame(offset: float) -> LandmarkFrame:
    return LandmarkFrame(root=[offset] * 162)


def word(label: str) -> Prediction:
    return Prediction(label=label, confidence=1, logit_score=0)


class Model:
    """Stands in for `recognize`: every call waits until the test answers it."""

    def __init__(self) -> None:
        self.calls: list[tuple[RecognizeIn, asyncio.Future[RecognizeOut]]] = []

    async def __call__(self, payload: RecognizeIn, _backend: object) -> RecognizeOut:
        reply: asyncio.Future[RecognizeOut] = asyncio.get_running_loop().create_future()
        self.calls.append((payload, reply))
        return await reply

    async def answer(self, label: str | None, *, committed: bool = False) -> None:
        payload, reply = self.calls[-1]
        trace = RecognitionTrace(
            finalize=FinalizeTrace(
                text=label or "",
                confidence=1,
                committed=committed,
                endpoint_reason=EndpointReason.idle,
                segment_frames=0,
            )
            if payload.finalize
            else None
        )
        reply.set_result(
            RecognizeOut(
                state=empty_state(),
                display_prediction=word(label) if label else None,
                committed=committed,
                trace=trace,
            )
        )
        await asyncio.sleep(0)
        await asyncio.sleep(0)


@pytest.fixture
def model(monkeypatch: pytest.MonkeyPatch) -> Model:
    model = Model()
    monkeypatch.setattr(streaming, "recognize", model)
    return model


def session() -> tuple[RecognitionStream, list[StreamCaptionMessage]]:
    sent: list[StreamCaptionMessage] = []
    return RecognitionStream(backend=None, send=sent.append), sent  # type: ignore[arg-type]


async def feed(stream: RecognitionStream, frames: list[LandmarkFrame | None]) -> None:
    for item in frames:
        stream.feed(item)
    # Let a decode that these frames started reach the model.
    await asyncio.sleep(0)


async def sign(stream: RecognitionStream, frames: int, start: float = 0) -> None:
    """A moving hand: each frame differs from the one before it."""
    await feed(stream, [frame(start + index * 0.01) for index in range(frames)])


async def gone(stream: RecognitionStream, frames: int) -> None:
    await feed(stream, [None] * frames)


def captions(sent: list[StreamCaptionMessage]) -> list[tuple[str | None, bool]]:
    return [(item.prediction.label if item.prediction else None, item.committed) for item in sent]


async def test_a_sign_that_ends_during_a_decode_is_still_finalized(model: Model) -> None:
    stream, sent = session()
    await sign(stream, STREAM.min + 1)
    assert len(model.calls) == 1

    await gone(stream, STREAM.lost + 1)
    assert len(model.calls) == 1, "the finalize must wait for the decode"

    await model.answer("cat")
    assert captions(sent) == [("cat", False)]
    assert len(model.calls) == 2 and model.calls[1][0].finalize

    await model.answer("cat", committed=True)
    assert captions(sent) == [("cat", False), ("cat", True)]


async def test_a_short_hold_inside_a_sign_does_not_end_it(model: Model) -> None:
    stream, _ = session()
    await sign(stream, STREAM.min + 1)
    await model.answer("cat")

    await feed(stream, [frame(1)] * (STREAM.idle - 1))
    await model.answer("cat")
    await sign(stream, STREAM.stride, start=2)

    assert not any(payload.finalize for payload, _ in model.calls)


async def test_a_reply_abandoned_by_a_reset_shows_nothing(model: Model) -> None:
    stream, sent = session()
    await sign(stream, STREAM.min + 1)
    stale = model.calls[0][1]

    stream.reset(epoch=1)
    await asyncio.sleep(0)
    assert stale.cancelled()

    await sign(stream, STREAM.min + 1)
    await model.answer("dog")
    assert [(item.epoch, item.prediction.label) for item in sent if item.prediction] == [(1, "dog")]


async def test_a_hand_that_leaves_before_any_decode_is_dropped(model: Model) -> None:
    stream, sent = session()
    await sign(stream, STREAM.min - 1)
    await gone(stream, STREAM.lost + STREAM.idle)

    assert model.calls == []
    assert captions(sent) == []


async def test_a_committed_caption_clears_after_the_hold(model: Model) -> None:
    stream, sent = session()
    await sign(stream, STREAM.min + 1)
    await model.answer("cat")
    await gone(stream, STREAM.lost + 1)
    await model.answer("cat", committed=True)

    await gone(stream, HOLD - 1)
    assert captions(sent)[-1] == ("cat", True)
    await gone(stream, 2)
    assert captions(sent)[-1] == (None, False)
