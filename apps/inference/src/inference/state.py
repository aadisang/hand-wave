"""What the service remembers about one sign between decodes. Never sent to a client."""

from __future__ import annotations

from enum import Enum
from typing import Annotated

from pydantic import BaseModel, Field

from inference.schemas import EndpointReason, LandmarkFrame, Prediction, RecognitionTrace


class RecognitionSource(Enum):
    endpoint = "endpoint"
    beam = "beam"
    dominant = "dominant"
    alternative = "alternative"
    majority = "majority"


class RecognitionScored(BaseModel):
    prediction: Prediction
    score: float
    source: RecognitionSource
    lm_score: float | None = None
    model_agrees: bool
    streak: Annotated[int, Field(ge=0)]


class RecognitionCount(BaseModel):
    text: str
    count: Annotated[int, Field(ge=0)]


class RecognitionState(BaseModel):
    display: RecognitionScored | None = None
    final_candidate: RecognitionScored | None = None
    alternative_candidate: RecognitionScored | None = None
    selected_text: str
    selected_streak: Annotated[int, Field(ge=0)]
    display_misses: Annotated[int, Field(ge=0)]
    counts: list[RecognitionCount]
    alternative_counts: list[RecognitionCount] | None = None
    alternative_misses: Annotated[int | None, Field(ge=0)] = None


class RecognitionContext(BaseModel):
    """How the sign stood at the tick of this request."""

    idle_frames: int
    missing_frames: int
    segment_frames: int
    motion: float
    endpoint_reason: EndpointReason | None = None


class RecognizeIn(BaseModel):
    frames: list[LandmarkFrame]
    state: RecognitionState | None = None
    context: RecognitionContext
    finalize: bool = False


class RecognizeOut(BaseModel):
    state: RecognitionState
    display_prediction: Prediction | None = None
    committed: bool
    trace: RecognitionTrace
