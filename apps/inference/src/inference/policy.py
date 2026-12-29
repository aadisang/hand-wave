"""The rules that decide what a sign's caption shows and when it commits."""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from enum import Enum
from os.path import commonprefix

from inference.generated.tunings import SMOOTH
from inference.schemas import Prediction
from inference.text_normalizer import edit_distance, is_uncorrected_oov


class Source(Enum):
    """Where a candidate came from. Each source has its own evidence to commit."""

    beam = "beam"
    endpoint = "endpoint"
    dominant = "dominant"
    alternative = "alternative"


@dataclass(frozen=True)
class Candidate:
    """One reading of the sign and the evidence behind it."""

    prediction: Prediction
    score: float
    source: Source
    # The greedy decode reads the same text as the beam search.
    model_agrees: bool
    streak: int

    @property
    def text(self) -> str:
        return self.prediction.label

    @property
    def confidence(self) -> float:
        return self.prediction.confidence


@dataclass
class Evidence:
    """What the decodes of one sign have shown so far."""

    # How many decodes read each text: as the best reading, and as any reading.
    counts: dict[str, int] = field(default_factory=dict)
    alternative_counts: dict[str, int] = field(default_factory=dict)
    display: Candidate | None = None
    final: Candidate | None = None
    alternative: Candidate | None = None
    # The best reading of the last decode and its run of decodes in a row.
    last: str = ""
    streak: int = 0
    display_misses: int = 0
    alternative_misses: int = 0

    def seen(self, candidate: Candidate) -> int:
        ranked = candidate.source in {Source.alternative, Source.dominant}
        return (self.alternative_counts if ranked else self.counts).get(candidate.text, 0)


def clean(text: str) -> str:
    return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9 ]+", "", text.lower())).strip()


def letters(text: str) -> int:
    return len(clean(text).replace(" ", ""))


def compatible(left: str, right: str) -> bool:
    """Two readings of what is likely the same word."""
    left = clean(left).replace(" ", "")
    right = clean(right).replace(" ", "")
    if not left or not right:
        return False
    if left.rstrip("s") == right.rstrip("s") or left.startswith(right) or right.startswith(left):
        return True
    return len(commonprefix([left, right])) >= min(5, len(left), len(right))


def known(text: str) -> bool:
    return not is_uncorrected_oov(text, min_chars=SMOOTH.commit_reject_uncorrected_oov_chars)


def sound(text: str, confidence: float) -> bool:
    """A known word, and not a doubtful one at low confidence."""
    doubtful = confidence < SMOOTH.commit_soft_oov_confidence and is_uncorrected_oov(
        text, min_chars=SMOOTH.commit_soft_oov_min_chars
    )
    return known(text) and not doubtful


def steady(
    candidate: Candidate, seen: int, *, chars: int, count: int, streak: int, confidence: float
) -> bool:
    return (
        letters(candidate.text) >= chars
        and seen >= count
        and candidate.streak >= streak
        and candidate.confidence >= confidence
    )


def dominant(candidate: Candidate, seen: int) -> bool:
    """The best reading of enough decodes to commit at low confidence."""
    return candidate.source is Source.dominant and steady(
        candidate,
        seen,
        chars=SMOOTH.dominant_commit_min_chars,
        count=SMOOTH.dominant_commit_count,
        streak=SMOOTH.dominant_commit_count,
        confidence=SMOOTH.dominant_commit_confidence,
    )


def alternative(candidate: Candidate, seen: int) -> bool:
    """A lower-ranked reading that enough decodes repeat."""
    return candidate.source is Source.alternative and steady(
        candidate,
        seen,
        chars=SMOOTH.alternative_commit_min_chars,
        count=SMOOTH.alternative_commit_count,
        streak=SMOOTH.alternative_commit_count,
        confidence=SMOOTH.alternative_commit_confidence,
    )


def agreed(candidate: Candidate, seen: int) -> bool:
    """Both decoders hold the same text for long enough. Short words need longer."""
    if not candidate.model_agrees:
        return False
    return steady(
        candidate,
        seen,
        chars=SMOOTH.stable_commit_min_chars,
        count=SMOOTH.stable_commit_count,
        streak=SMOOTH.stable_commit_streak,
        confidence=SMOOTH.stable_commit_confidence,
    ) or (
        letters(candidate.text) <= SMOOTH.short_stable_commit_max_chars
        and steady(
            candidate,
            seen,
            chars=SMOOTH.short_stable_commit_min_chars,
            count=SMOOTH.short_stable_commit_count,
            streak=SMOOTH.short_stable_commit_streak,
            confidence=SMOOTH.short_stable_commit_confidence,
        )
    )


def confident(text: str, confidence: float, *, model_agrees: bool = True) -> bool:
    """Short words and words the greedy decode disputes need more confidence."""
    return confidence >= max(
        SMOOTH.commit_confidence,
        SMOOTH.commit_confidence if model_agrees else SMOOTH.model_disagreement_commit_confidence,
        SMOOTH.short_commit_confidence if 0 < letters(text) <= 3 else SMOOTH.commit_confidence,
    )


def should_commit(candidate: Candidate, seen: int) -> bool:
    proven = (
        confident(candidate.text, candidate.confidence, model_agrees=candidate.model_agrees)
        or agreed(candidate, seen)
        or alternative(candidate, seen)
    )
    repeated = seen >= SMOOTH.commit_count and candidate.streak >= SMOOTH.commit_streak
    return ((proven and repeated) or dominant(candidate, seen)) and sound(
        candidate.text, candidate.confidence
    )


def should_accept_endpoint(text: str, confidence: float, seen: int) -> bool:
    """The decode of a whole sign counts only for a text an earlier decode read."""
    return (
        bool(text)
        and seen >= SMOOTH.endpoint_commit_count
        and confident(text, confidence)
        and sound(text, confidence)
    )


def should_remember(candidate: Candidate, seen: int, rank: int) -> bool:
    backed = dominant(candidate, seen) if rank == 0 else rank <= 2 and alternative(candidate, seen)
    return backed and sound(candidate.text, candidate.confidence)


def should_display(
    candidate: Candidate, display: Candidate | None, seen: int, streak: int, misses: int
) -> bool:
    stable = (
        candidate.confidence >= SMOOTH.display_confidence
        and seen >= SMOOTH.display_count
        and streak >= SMOOTH.display_streak
    )
    if display is None:
        return stable or candidate.confidence >= SMOOTH.instant_display_confidence
    if not stable:
        return False
    return (
        misses >= SMOOTH.display_clear_misses
        or candidate.confidence >= display.confidence + SMOOTH.replace_margin
    )


def should_clear_display(candidate: Candidate, display: Candidate | None, misses: int) -> bool:
    return (
        display is not None
        and misses >= SMOOTH.display_clear_misses
        and candidate.confidence >= SMOOTH.display_confidence
        and not compatible(display.text, candidate.text)
    )


def merge(current: Candidate, candidate: Candidate) -> Candidate:
    """Two candidates for the same text: the newer reading with the stronger evidence."""
    return Candidate(
        prediction=candidate.prediction.model_copy(
            update={"confidence": max(current.confidence, candidate.confidence)}
        ),
        score=max(current.score, candidate.score),
        source=candidate.source,
        model_agrees=current.model_agrees or candidate.model_agrees,
        streak=max(current.streak, candidate.streak),
    )


def prefer(current: Candidate | None, candidate: Candidate) -> Candidate:
    if current is None:
        return candidate
    if current.text == candidate.text:
        return merge(current, candidate)
    return candidate if candidate.score > current.score + SMOOTH.replace_margin else current


def select_final(evidence: Evidence) -> Candidate | None:
    """The candidate to commit when the sign ends, or the best one that cannot commit."""
    primary = select_primary(evidence)
    if primary and should_commit(primary, evidence.seen(primary)):
        return primary
    other = evidence.alternative
    if other and should_commit(other, evidence.seen(other)):
        return other
    return primary


def select_primary(evidence: Evidence) -> Candidate | None:
    final, display = evidence.final, evidence.display
    if final is None or display is None:
        return final or display
    if final.text == display.text:
        return merge(final, display)
    if not should_commit(display, evidence.seen(display)):
        return final
    if not compatible(final.text, display.text):
        return display
    return display if display.score > final.score + SMOOTH.replace_margin else final


def is_incomplete(evidence: Evidence, candidate: Candidate) -> bool:
    """Enough decodes read a longer word that starts with this one."""
    base = clean(candidate.text).replace(" ", "")
    if len(base) < 3:
        return False
    support = 0
    for text, count in evidence.counts.items():
        longer = clean(text).replace(" ", "")
        if len(longer) >= len(base) + 2 and (
            edit_distance(base, longer[: len(base)], max_distance=1) <= 1
        ):
            support += count
    return support >= max(SMOOTH.commit_count, evidence.seen(candidate))


def majority(evidence: Evidence) -> Prediction | None:
    """The text most decodes read, if it and its near spellings hold a clear majority."""
    counts = evidence.counts
    total = sum(counts.values())
    eligible = [text for text in counts if letters(text) >= SMOOTH.majority_commit_min_chars]
    if not eligible:
        return None
    # Among equal counts and lengths, the text read longest ago wins.
    best = max(eligible, key=lambda text: (counts[text], len(text)))
    cluster = sum(count for text, count in counts.items() if compatible(text, best))
    share = cluster / total
    if (
        cluster < SMOOTH.majority_commit_min_count
        or share < SMOOTH.majority_commit_min_share
        or not known(best)
    ):
        return None
    return Prediction(label=best, confidence=min(1.0, share), raw_label=best)
