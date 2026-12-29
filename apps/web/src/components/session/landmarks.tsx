import { useRef, useState } from "react";
import { useTracking } from "@/hooks/use-tracking";
import { createHandSelector, toInput } from "@/lib/mediapipe/landmarks";
import { paint } from "@/lib/paint";
import { cn } from "@/lib/utils";
import { useDev } from "@/stores/dev";
import { useRecorder } from "@/stores/recorder";
import { useDraw } from "@/stores/draw";
import type { Source } from "@/types/capture";
import type { Frame } from "@/types/inference";
import type { Detectors } from "@/types/vision";

type Props = {
  detectors: Detectors;
  video: HTMLVideoElement;
  source: Source;
  onFrame: (frame: Frame | null) => void;
};

export function Landmarks({ detectors, video, source, onFrame }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const painted = useRef(false);
  const draw = useDraw((s) => s.draw);
  const [hands] = useState(createHandSelector);

  useTracking(detectors, video, (frame, metrics) => {
    const selectedHand = hands.select(frame);
    const input = toInput(frame, selectedHand);
    const shown = draw && input ? input.frame : null;
    if (canvas.current && (shown || painted.current))
      paint(canvas.current, video, shown);
    painted.current = shown !== null;
    onFrame(input?.features ?? null);

    useDev.getState().push(input?.frame ?? null, metrics);
    useRecorder.getState().pushFrame({
      inferenceMs: metrics.inferenceMs,
      captureKind: source,
      selectedHand,
      rawFrame: frame,
      modelFrame: input?.frame ?? null,
      features: input?.features ?? null,
    });
  });

  return (
    <canvas
      ref={canvas}
      className={cn(
        "pointer-events-none absolute inset-0 z-10 h-full w-full",
        source === "camera" ? "object-cover" : "object-contain",
      )}
    />
  );
}
