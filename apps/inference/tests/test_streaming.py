"""Sign segmentation failure modes that E2E cannot force: each needs a model
reply to land at an exact tick, which a real model does not allow."""

import asyncio

import pytest

from inference import recognition
from inference.generated.tunings import STREAM
from inference.recognition import Reply
from inference.schemas import (
    EndpointReason,
    FinalizeTrace,
    Frame,
    Prediction,
    RecognitionTrace,
    StreamCaptionMessage,
)
from inference.streaming import RecognitionStream

pytestmark = pytest.mark.anyio
HOLD = round(2 * STREAM.hold_ms * STREAM.fps / 1_000)


def frame(offset: float) -> Frame:
    return [offset] * 162


def word(label: str) -> Prediction:
    return Prediction(label=label, confidence=1, logit_score=0)


class Model:
    """Stands in for recognition: every call waits until the test answers it."""

    def __init__(self) -> None:
        self.inputs: list[tuple[object, list[Frame]]] = []
        # Whether each call finalizes a sign, and the reply it waits for.
        self.calls: list[tuple[bool, asyncio.Future[Reply]]] = []

    async def ask(self, finalize: bool) -> Reply:
        reply: asyncio.Future[Reply] = asyncio.get_running_loop().create_future()
        self.calls.append((finalize, reply))
        return await reply

    async def decode(self, evidence: object, frames: list[Frame], *_: object) -> Reply:
        self.inputs.append((evidence, frames))
        return await self.ask(False)

    async def finalize(self, evidence: object, frames: list[Frame], *_: object) -> Reply:
        self.inputs.append((evidence, frames))
        return await self.ask(True)

    async def answer(self, label: str | None, *, committed: bool = False) -> None:
        finalize, reply = self.calls[-1]
        trace = RecognitionTrace(
            finalize=FinalizeTrace(
                text=label or "",
                confidence=1,
                committed=committed,
                endpoint_reason=EndpointReason.idle,
                segment_frames=0,
            )
            if finalize
            else None
        )
        reply.set_result(Reply(word(label) if label else None, committed, trace))
        await asyncio.sleep(0)
        await asyncio.sleep(0)


@pytest.fixture
def model(monkeypatch: pytest.MonkeyPatch) -> Model:
    model = Model()
    monkeypatch.setattr(recognition, "decode", model.decode)
    monkeypatch.setattr(recognition, "finalize", model.finalize)
    return model


def session() -> tuple[RecognitionStream, list[StreamCaptionMessage]]:
    sent: list[StreamCaptionMessage] = []
    return RecognitionStream(backend=None, send=sent.append), sent  # type: ignore[arg-type]


async def feed(stream: RecognitionStream, frames: list[Frame | None]) -> None:
    for item in frames:
        await stream.feed(item)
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
    assert len(model.calls) == 2 and model.calls[1][0]

    await model.answer("cat", committed=True)
    assert captions(sent) == [("cat", False), ("cat", True)]


@pytest.mark.parametrize("finalizing", [False, True])
async def test_later_sign_waits_for_its_own_decode(model: Model, finalizing: bool) -> None:
    stream, sent = session()
    await sign(stream, STREAM.min + 1)
    await gone(stream, STREAM.lost + 1)
    if finalizing:
        await model.answer("cat")

    async def later() -> None:
        await sign(stream, STREAM.min + 2, start=2)
        await gone(stream, STREAM.lost + 1)

    pending = asyncio.create_task(later())
    await asyncio.sleep(0)
    await asyncio.sleep(0)
    if not finalizing:
        await model.answer("cat")
    await model.answer("cat", committed=True)
    await pending
    assert [final for final, _ in model.calls] == [False, True, False]
    await model.answer("dog")
    await model.answer("dog", committed=True)
    first, first_end, second, second_end = model.inputs
    assert first[0] is first_end[0] and second[0] is second_end[0]
    assert first[0] is not second[0]
    assert first_end[1][0] == frame(0)
    assert second_end[1][0] == frame(2.01)
    assert [text for text, committed in captions(sent) if committed] == ["cat", "dog"]


async def test_a_short_hold_inside_a_sign_does_not_end_it(model: Model) -> None:
    stream, _ = session()
    await sign(stream, STREAM.min + 1)
    await model.answer("cat")

    await feed(stream, [frame(1)] * (STREAM.idle - 1))
    await model.answer("cat")
    await sign(stream, STREAM.stride, start=2)

    assert not any(finalize for finalize, _ in model.calls)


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
