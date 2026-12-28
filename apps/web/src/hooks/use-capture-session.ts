import { useCallback, useEffect, useMemo, useState } from "react";
import { cfg } from "@hand-wave/contract";
import { useCameraStore } from "@/stores/camera-store";
import type {
  CaptureKind,
  CaptureRequest,
  CaptureSession,
  CaptureState,
} from "@/types/capture";

const stopStream = (stream: MediaStream) => {
  stream.getTracks().forEach((track) => track.stop());
};

const preferredFrameRate = 60;
const cameraFrameRate = { ideal: preferredFrameRate, max: preferredFrameRate };
const screenFrameRate = { ideal: cfg.stream.fps, max: cfg.stream.fps };

function reportedFrameRate(stream: MediaStream) {
  return stream.getVideoTracks()[0]?.getSettings().frameRate ?? null;
}

function isStaleCameraError(error: unknown) {
  return (
    error instanceof DOMException &&
    (error.name === "NotFoundError" || error.name === "OverconstrainedError")
  );
}

async function openStream(request: CaptureRequest) {
  const { kind } = request;
  if (kind === "screen") {
    const stream = await navigator.mediaDevices.getDisplayMedia({
      audio: false,
      video: { frameRate: screenFrameRate },
    });
    return { stream, frameRate: reportedFrameRate(stream) };
  }

  const openCamera = (cameraId: string | null) =>
    navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        width: { ideal: 1280 },
        height: { ideal: 720 },
        frameRate: cameraFrameRate,
        ...(cameraId
          ? { deviceId: { exact: cameraId } }
          : { facingMode: "user" }),
      },
    });

  let stream: MediaStream;
  try {
    stream = await openCamera(request.cameraId);
  } catch (error) {
    if (request.cameraId === null || !isStaleCameraError(error)) throw error;
    stream = await openCamera(null);
  }

  const [track] = stream.getVideoTracks();
  try {
    await track?.applyConstraints({ frameRate: cameraFrameRate });
  } catch {
    // Keep the working stream when the selected format cannot reach 60 FPS.
  }

  return { stream, frameRate: reportedFrameRate(stream) };
}

function captureErrorMessage(kind: CaptureKind, error: unknown) {
  const denied =
    error instanceof DOMException && error.name === "NotAllowedError";

  if (kind === "camera") {
    return denied
      ? "Camera access was denied."
      : "The camera could not be started.";
  }

  return denied
    ? "Screen sharing was cancelled or denied."
    : "Screen sharing could not be started.";
}

export function useCaptureSession(): CaptureSession {
  const [state, setState] = useState<CaptureState>({
    intent: null,
    status: "idle",
  });
  const cameraId = useCameraStore((store) => store.cameraId);
  const setCameraPreference = useCameraStore((store) => store.setCameraId);
  const { intent } = state;

  useEffect(() => {
    if (!intent) return;

    let cancelled = false;
    let active: MediaStream | null = null;

    void openStream(intent)
      .then((next) => {
        if (cancelled) {
          stopStream(next.stream);
          return;
        }

        active = next.stream;
        setState((current) =>
          current.intent === intent
            ? { intent, status: "live", ...next }
            : current,
        );

        if (intent.kind === "camera") {
          const resolvedCameraId = next.stream
            .getVideoTracks()[0]
            .getSettings().deviceId;
          if (resolvedCameraId) {
            setCameraPreference(resolvedCameraId);
          }
        }

        next.stream.getVideoTracks().forEach((track) => {
          track.onended = () => setState({ intent: null, status: "idle" });
        });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setState({
          intent: null,
          status: "error",
          message: captureErrorMessage(intent.kind, err),
        });
      });

    return () => {
      cancelled = true;
      active?.getVideoTracks().forEach((track) => {
        track.onended = null;
      });
      if (active) stopStream(active);
    };
  }, [intent, setCameraPreference]);

  const start = useCallback(
    (kind: CaptureKind) => {
      setState({
        intent: kind === "camera" ? { kind, cameraId } : { kind },
        status: "starting",
      });
    },
    [cameraId],
  );

  const stop = useCallback(() => {
    setState({ intent: null, status: "idle" });
  }, []);

  const setCameraId = useCallback(
    (next: string | null) => {
      setCameraPreference(next);
      setState((current) =>
        current.intent?.kind === "camera"
          ? {
              intent: { ...current.intent, cameraId: next },
              status: "starting",
            }
          : current,
      );
    },
    [setCameraPreference],
  );

  return useMemo(
    () => ({ state, cameraId, start, stop, setCameraId }),
    [cameraId, setCameraId, start, state, stop],
  );
}
