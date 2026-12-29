from inference.generated.schemas import (
    DecodeTrace,
    EndpointReason,
    FinalizeTrace,
    HealthOut,
    PredictIn,
    Prediction,
    PredictOut,
    RecognitionTrace,
    Span,
    StreamCaptionMessage,
    StreamErrorMessage,
    StreamReadyMessage,
    StreamRequest,
    StreamResetRequest,
)

# One hand and one pose as 162 numbers: 54 landmarks of x, y and z.
Frame = list[float]
__all__ = [
    "Frame",
    "PredictIn",
    "PredictOut",
    "Prediction",
    "DecodeTrace",
    "EndpointReason",
    "FinalizeTrace",
    "HealthOut",
    "RecognitionTrace",
    "Span",
    "StreamCaptionMessage",
    "StreamErrorMessage",
    "StreamReadyMessage",
    "StreamRequest",
    "StreamResetRequest",
]
