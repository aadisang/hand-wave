import asyncio
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, WebSocket, WebSocketDisconnect

from inference.dependencies import get_backend
from inference.model import ModelBackend
from inference.schemas import (
    HealthOut,
    PredictIn,
    PredictOut,
    StreamErrorMessage,
    StreamReadyMessage,
    StreamRequest,
    StreamResetRequest,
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
        return await backend.predict_frames([frame.root for frame in payload.frames])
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
    outbox: asyncio.Queue[Message] = asyncio.Queue(maxsize=16)
    overflow = asyncio.Event()

    def enqueue(message: Message) -> None:
        try:
            outbox.put_nowait(message)
        except asyncio.QueueFull:
            overflow.set()

    session = RecognitionStream(backend, enqueue)

    async def write() -> None:
        while True:
            await websocket.send_json((await outbox.get()).model_dump(mode="json"))

    async def read() -> None:
        while not overflow.is_set():
            try:
                request = StreamRequest.model_validate(await websocket.receive_json()).root
            except ValueError as exc:
                await outbox.put(
                    StreamErrorMessage.model_validate({"type": "error", "detail": str(exc)})
                )
                continue
            if isinstance(request, StreamResetRequest):
                session.reset(request.epoch)
            else:
                await session.feed(request.frame.root if request.frame else None)

    enqueue(StreamReadyMessage.model_validate({"type": "ready"}))
    tasks = [asyncio.create_task(op) for op in (read(), write(), overflow.wait())]
    try:
        done, _ = await asyncio.wait(tasks, return_when=asyncio.FIRST_COMPLETED)
        for task in done:
            task.result()
    except WebSocketDisconnect:
        pass
    finally:
        session.close()
        for task in tasks:
            task.cancel()
        await asyncio.gather(*tasks, return_exceptions=True)
    if overflow.is_set():
        await websocket.close(code=1013, reason="Client is not reading captions")
