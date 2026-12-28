import { useFullscreen } from "@reactuses/core";
import { useEffect, useRef } from "react";
import { useAutoHideControls } from "@/hooks/use-auto-hide-controls";
import { useCaptureSession } from "@/hooks/use-capture-session";
import { useInfer } from "@/hooks/use-infer";
import { useQueries } from "@tanstack/react-query";
import { vision } from "@/queries/vision";
import { cn } from "@/lib/utils";
import { useLandmarksStore } from "@/stores/landmarks-store";
import { useDevStore } from "@/stores/dev-store";
import { DevPanel } from "./dev-panel";
import { LandmarksOverlay } from "./landmarks-overlay";
import { IdleStage } from "./idle-stage";
import { PredictionOverlay } from "./prediction-overlay";
import { Status } from "./status";
import { StreamToolbar } from "./stream-toolbar";

export function Stage() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const capture = useCaptureSession();
  const [full, fullCtrl] = useFullscreen(stageRef);
  const drawLandmarks = useLandmarksStore((s) => s.draw);
  const inferenceBoundary = useDevStore((s) => s.boundary);
  const showDev = useDevStore((s) => s.enabled);
  const controls = useAutoHideControls();

  const { state } = capture;
  const isLive = state.status === "live";
  const accept = useInfer(isLive, inferenceBoundary);
  const tracking = useQueries(vision);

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
      {state.intent ? (
        <video
          ref={videoRef}
          aria-label={
            state.intent.kind === "camera" ? "Camera preview" : "Screen preview"
          }
          autoPlay
          className={cn(
            "h-full w-full bg-stage",
            state.intent.kind === "camera" ? "object-cover" : "object-contain",
          )}
          muted
          playsInline
        />
      ) : (
        <IdleStage error={state.status === "error" ? state.message : null} />
      )}
      {state.status === "live" && tracking.status === "ready" && (
        <LandmarksOverlay
          key={state.stream.id}
          detectors={tracking.detectors}
          captureKind={state.intent.kind}
          draw={drawLandmarks}
          onFrame={accept}
          videoRef={videoRef}
        />
      )}
      {showDev && (
        <div className="pointer-events-none absolute top-4 left-4 z-20 max-w-dev-panel">
          <DevPanel
            live={isLive}
            trackFps={state.status === "live" ? state.frameRate : null}
          />
        </div>
      )}
      {isLive && (
        <>
          <Status tracking={tracking} />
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
