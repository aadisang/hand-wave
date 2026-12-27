import { useFullscreen } from "@reactuses/core";
import { useEffect, useRef } from "react";
import { useAutoHideControls } from "@/hooks/use-auto-hide-controls";
import { useCaptureSession } from "@/hooks/use-capture-session";
import { useInfer } from "@/hooks/use-infer";
import { preloadLandmarker, useDetectors } from "@/lib/mediapipe/detectors";
import { cn } from "@/lib/utils";
import { useLandmarksStore } from "@/stores/landmarks-store";
import { useDevStore } from "@/stores/dev-store";
import { DevPanel } from "./dev-panel";
import { LandmarksOverlay } from "./landmarks-overlay";
import { IdleStage } from "./idle-stage";
import { PredictionOverlay } from "./prediction-overlay";
import { StatusDot } from "./status-dot";
import { StreamToolbar } from "./stream-toolbar";

export function Stage() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const capture = useCaptureSession();
  const [full, fullCtrl] = useFullscreen(stageRef);
  const drawLandmarks = useLandmarksStore((s) => s.draw);
  const inferenceBoundary = useDevStore((s) => s.boundary);
  const controls = useAutoHideControls();

  const { state } = capture;
  const isLive = state.status === "live";
  const inference = useInfer(isLive, inferenceBoundary);
  const detectors = useDetectors((state) =>
    state.status === "ready" ? state.detectors : null,
  );

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.srcObject =
        state.status === "live" ? state.stream : null;
    }
  }, [state]);

  return (
    <div
      ref={stageRef}
      className={cn(
        "relative aspect-video w-full overflow-hidden border bg-stage shadow-stage outline outline-1 -outline-offset-1 outline-white/10",
        full ? "rounded-none" : "rounded-2xl",
      )}
      onPointerDown={controls.reveal}
      onPointerLeave={controls.hide}
      onPointerMove={controls.reveal}
    >
      {state.status === "live" || state.status === "starting" ? (
        <video
          ref={videoRef}
          aria-label={
            state.kind === "camera" ? "Camera preview" : "Screen preview"
          }
          autoPlay
          className={cn(
            "h-full w-full bg-stage",
            state.kind === "camera" ? "object-cover" : "object-contain",
          )}
          muted
          playsInline
        />
      ) : (
        <IdleStage error={state.status === "error" ? state.message : null} />
      )}
      {state.status === "live" && detectors && (
        <LandmarksOverlay
          detectors={detectors}
          captureKind={state.kind}
          draw={drawLandmarks}
          onFrame={inference.accept}
          videoRef={videoRef}
        />
      )}
      <div className="pointer-events-none absolute top-4 left-4 z-20 max-w-dev-panel">
        <DevPanel
          live={isLive}
          trackFps={state.status === "live" ? state.frameRate : null}
        />
      </div>
      {isLive && (
        <>
          <TrackingStatus inference={inference.status} />
          <div className="pointer-events-none absolute right-0 bottom-16 left-0 z-20 flex justify-center px-4 sm:bottom-20 sm:px-8">
            <PredictionOverlay />
          </div>
        </>
      )}
      <StreamToolbar
        capture={capture}
        full={full}
        onFull={fullCtrl.toggleFullscreen}
        revealed={controls.revealed}
      />
    </div>
  );
}

function TrackingStatus({
  inference,
}: {
  inference: ReturnType<typeof useInfer>["status"];
}) {
  const ready = useDetectors((state) => state.status === "ready");
  if (ready && inference === "ready") {
    return (
      <div className="pointer-events-none absolute top-4 right-4 z-20 flex h-2 items-center">
        <StatusDot />
      </div>
    );
  }
  return (
    <div
      aria-live="polite"
      className="pointer-events-none absolute inset-x-0 top-4 z-10 flex justify-center"
    >
      <div className="flex items-center gap-2.5 rounded-full bg-black/65 px-4 py-2.5 text-sm text-white tabular-nums shadow-sm backdrop-blur-md">
        <StartupStatus reconnecting={inference === "error"} />
      </div>
    </div>
  );
}

function StartupStatus({ reconnecting }: { reconnecting: boolean }) {
  const state = useDetectors();
  if (state.status === "error") {
    return (
      <>
        Tracking failed to load.
        <button
          type="button"
          className="pointer-events-auto underline underline-offset-2"
          onClick={preloadLandmarker}
        >
          Retry
        </button>
      </>
    );
  }
  if (state.status === "loading" && state.percent < 100) {
    return (
      <>
        Loading tracking models <span aria-hidden>{state.percent}%</span>
      </>
    );
  }
  return (
    <>
      <span
        aria-hidden
        className="size-3 rounded-full border-2 border-white/30 border-t-white motion-safe:animate-spin"
      />
      {state.status !== "ready"
        ? "Preparing hand tracking…"
        : reconnecting
          ? "Still connecting…"
          : "Starting recognition…"}
    </>
  );
}
