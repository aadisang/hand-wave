"""Turns the model's readings of one sign, decode after decode, into a caption."""

from __future__ import annotations

import logging
from collections.abc import Callable
from dataclasses import dataclass
from time import perf_counter

from inference.generated.tunings import SMOOTH
from inference.model import ModelBackend
from inference.policy import (
    Candidate,
    Evidence,
    Source,
    clean,
    compatible,
    is_incomplete,
    majority,
    merge,
    prefer,
    select_final,
    should_accept_endpoint,
    should_clear_display,
    should_commit,
    should_display,
    should_remember,
)
from inference.schemas import (
    DecodeTrace,
    EndpointReason,
    FinalizeTrace,
    Frame,
    Prediction,
    PredictOut,
    RecognitionTrace,
)
from inference.text_normalizer import normalize_prediction_text

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class Context:
    """How the sign stood at the tick of a request."""

    idle_frames: int
    segment_frames: int
    motion: float
    reason: EndpointReason | None = None


@dataclass(frozen=True)
class Reply:
    """What to show now, and whether it is the sign's final caption."""

    prediction: Prediction | None
    committed: bool
    trace: RecognitionTrace


async def decode(
    evidence: Evidence, frames: list[Frame], context: Context, backend: ModelBackend
) -> Reply:
    """Reads a sign that is under way and adds the reading to its evidence."""
    response, trace = await read(evidence, frames, context, backend, accept)
    logger.info(
        "recognition.decode",
        extra={
            "frames": trace.buffered_frames,
            "latency_ms": trace.latency_ms,
            "input_text": trace.input_text,
            "display_text": trace.display_text,
            "greedy_text": response.greedy_text,
            "blank_ratio": response.blank_ratio,
            "tail_blank_frames": response.tail_blank_frames,
            "alternatives": [item.label for item in response.alternatives],
        },
    )
    return Reply(
        prediction=evidence.display.prediction if evidence.display else None,
        committed=False,
        trace=RecognitionTrace(prediction=response, decode=trace),
    )


async def finalize(
    evidence: Evidence, frames: list[Frame], context: Context, backend: ModelBackend
) -> Reply:
    """Settles a sign that has ended. One more decode of the whole sign can tip it."""
    response = trace = None
    prediction, committed = settle(evidence)
    if not committed:
        response, trace = await read(evidence, frames, context, backend, accept_endpoint)
        prediction, committed = settle(evidence)
    summary = FinalizeTrace(
        text=prediction.label if prediction else "",
        confidence=prediction.confidence if prediction else 0,
        committed=committed,
        endpoint_reason=context.reason or EndpointReason.idle,
        segment_frames=context.segment_frames,
    )
    logger.info("recognition.finalize", extra=summary.model_dump(mode="json"))
    return Reply(
        prediction=prediction if committed else None,
        committed=committed,
        trace=RecognitionTrace(prediction=response, decode=trace, finalize=summary),
    )


async def read(
    evidence: Evidence,
    frames: list[Frame],
    context: Context,
    backend: ModelBackend,
    accept: Callable[[Evidence, PredictOut, Context], None],
) -> tuple[PredictOut, DecodeTrace]:
    """Runs the model on `frames` and lets `accept` add the reading to the evidence."""
    started = perf_counter()
    response = await backend.predict_frames(frames)
    latency_ms = (perf_counter() - started) * 1_000
    accept(evidence, response, context)
    top = response.prediction
    return response, DecodeTrace(
        buffered_frames=len(frames),
        input_text=clean(top.raw_label or top.label),
        display_text=evidence.display.text if evidence.display else "",
        idle_frames=context.idle_frames,
        motion=context.motion,
        latency_ms=latency_ms,
    )


def settle(evidence: Evidence) -> tuple[Prediction | None, bool]:
    """The best caption for the sign, and whether the evidence commits it."""
    selected = select_final(evidence)
    if selected is None or not is_incomplete(evidence, selected):
        if selected and should_commit(selected, evidence.seen(selected)):
            return selected.prediction, True
        if most := majority(evidence):
            return most, True
    return (selected.prediction if selected else None), False


def accept(evidence: Evidence, response: PredictOut, context: Context) -> None:
    if text := clean(response.prediction.label):
        accept_text(evidence, response, text)
    else:
        accept_blank(evidence, context)
    accept_alternatives(evidence, response)


def accept_text(evidence: Evidence, response: PredictOut, text: str) -> None:
    seen = count(evidence.counts, text)
    streak = evidence.streak + 1 if evidence.last == text else 1
    evidence.last, evidence.streak = text, streak
    reading = candidate(response, response.prediction, text, Source.beam, seen, streak)
    if should_commit(reading, seen):
        evidence.final = prefer(evidence.final, reading)

    display = evidence.display
    if display and display.text == text:
        evidence.display, evidence.display_misses = merge(display, reading), 0
        return
    misses = evidence.display_misses + 1 if display else 0
    if should_display(reading, display, seen, streak, misses):
        evidence.display, evidence.display_misses = reading, 0
    elif should_clear_display(reading, display, misses):
        if evidence.final and not compatible(evidence.final.text, text):
            evidence.final = None
        evidence.display, evidence.display_misses = None, 0
    else:
        evidence.display_misses = misses


def accept_blank(evidence: Evidence, context: Context) -> None:
    """A decode that reads nothing clears the caption only while the hand moves."""
    if not evidence.display:
        return
    evidence.display_misses += 1
    if (
        evidence.display_misses >= SMOOTH.display_clear_misses
        and context.idle_frames == 0
        and context.motion >= SMOOTH.display_clear_motion
    ):
        evidence.display = evidence.final = evidence.alternative = None
        evidence.display_misses = evidence.alternative_misses = 0


def accept_alternatives(evidence: Evidence, response: PredictOut) -> None:
    """Counts every reading of this decode, so a steady runner-up can still commit."""
    readings = ranked(response)
    held = evidence.alternative
    if held is None or held.text in readings:
        evidence.alternative_misses = 0
    elif evidence.alternative_misses >= SMOOTH.alternative_commit_recent_misses:
        evidence.alternative, evidence.alternative_misses = None, 0
    else:
        evidence.alternative_misses += 1

    for text, (prediction, rank) in readings.items():
        seen = count(evidence.alternative_counts, text)
        source = Source.dominant if rank == 0 else Source.alternative
        reading = candidate(response, prediction, text, source, seen, seen, rank)
        if should_remember(reading, seen, rank):
            evidence.alternative = prefer(evidence.alternative, reading)
            evidence.alternative_misses = 0


def accept_endpoint(evidence: Evidence, response: PredictOut, _context: Context) -> None:
    top = response.prediction
    text = clean(top.label)
    if not should_accept_endpoint(text, top.confidence, evidence.counts.get(text, 0)):
        return
    seen = count(evidence.counts, text)
    evidence.counts[text] = max(seen, SMOOTH.commit_count)
    reading = candidate(response, top, text, Source.endpoint, seen, SMOOTH.commit_streak)
    if should_commit(reading, seen):
        evidence.final = prefer(evidence.final, reading)


def ranked(response: PredictOut) -> dict[str, tuple[Prediction, int]]:
    """Each distinct text of a decode, with its most confident prediction and best rank."""
    top = response.prediction
    # The greedy decode ranks beside the first alternative.
    greedy = Prediction(label=response.greedy_text, confidence=top.confidence)
    readings: dict[str, tuple[Prediction, int]] = {}
    for rank, prediction in [*enumerate((top, *response.alternatives)), (1, greedy)]:
        text = clean(normalize_prediction_text(prediction.label))
        if not text:
            continue
        best, best_rank = readings.get(text, (prediction, rank))
        readings[text] = (
            prediction if prediction.confidence > best.confidence else best,
            min(rank, best_rank),
        )
    return readings


def candidate(
    response: PredictOut,
    prediction: Prediction,
    text: str,
    source: Source,
    seen: int,
    streak: int,
    rank: int | None = None,
) -> Candidate:
    # The best reading earns its score from repeats in a row, a ranked one from repeats at all.
    bonus = (
        min(seen, 5) * 0.05 + min(streak, 4) * 0.05
        if rank is None
        else min(seen, 20) * 0.06 - rank * 0.02
    )
    return Candidate(
        prediction=Prediction(
            label=text,
            confidence=prediction.confidence,
            logit_score=prediction.logit_score,
            lm_score=prediction.lm_score,
            raw_label=clean(prediction.raw_label or prediction.label),
        ),
        score=prediction.confidence + bonus,
        source=source,
        model_agrees=clean(normalize_prediction_text(response.greedy_text)) == text,
        streak=streak,
    )


def count(counts: dict[str, int], text: str) -> int:
    """Counts one more decode of `text` and moves it to the end, as the newest."""
    counts[text] = counts.pop(text, 0) + 1
    return counts[text]
