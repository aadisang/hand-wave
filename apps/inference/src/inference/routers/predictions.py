import asyncio
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, WebSocket, WebSocketDisconnect

from inference.dependencies import get_backend
from inference.generated.schemas import StreamResetRequest
from inference.model import ModelBackend
from inference.schemas import (
    HealthOut,
    PredictIn,
    PredictOut,
    StreamErrorMessage,
    StreamReadyMessage,
    StreamRequest,
)
from inference.settings import ServerSettings, get_settings
from inference.streaming import SUBPROTOCOL, Message, RecognitionStream

router = APIRouter(prefix="/v1", tags=["predictions"])


@router.post("/predict", response_model=PredictOut)
async def predict(
    payload: PredictIn,
    backend: Annotated[ModelBackend, Depends(get_backend)],
) -> PredictOut:
    try:
        return await backend.predict_frames(payload.frames)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@router.get("/health", response_model=HealthOut)
async def health(settings: Annotated[ServerSettings, Depends(get_settings)]) -> HealthOut:
    return HealthOut(ok=True, deployment_id=settings.deployment_id)


@router.websocket("/stream")
async def stream(websocket: WebSocket) -> None:
    backend = getattr(websocket.app.state, "backend", None)
    if backend is None:
        await websocket.close(code=1013, reason="Predictor is not ready")
        return

    if SUBPROTOCOL not in websocket.scope.get("subprotocols", []):
        await websocket.close(code=1002, reason=f"Subprotocol {SUBPROTOCOL} is required")
        return

    await websocket.accept(subprotocol=SUBPROTOCOL)
    # Captions come from decode tasks, so one writer keeps them in order.
    outbox: asyncio.Queue[Message] = asyncio.Queue()
    session = RecognitionStream(backend, outbox.put_nowait)

    async def write() -> None:
        while True:
            await websocket.send_json((await outbox.get()).model_dump(mode="json"))

    outbox.put_nowait(StreamReadyMessage.model_validate({"type": "ready"}))
    writer = asyncio.create_task(write())
    try:
        while True:
            try:
                request = StreamRequest.model_validate(await websocket.receive_json()).root
            except ValueError as exc:
                outbox.put_nowait(
                    StreamErrorMessage.model_validate({"type": "error", "detail": str(exc)})
                )
                continue
            if isinstance(request, StreamResetRequest):
                session.reset(request.epoch)
            else:
                for frame in request.frames:
                    session.feed(frame)
    except WebSocketDisconnect:
        pass
    finally:
        session.close()
        writer.cancel()
