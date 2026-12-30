import { useEventListener, useFullscreen } from "@reactuses/core";
import { useQueries, useQuery } from "@tanstack/react-query";
import { domAnimation, LazyMotion } from "motion/react";
import { useRef } from "react";
import { track } from "@/analytics/track";
import { DevPanel } from "@/components/dev/panel";
import { useAutohide } from "@/hooks/use-autohide";
import { useCapture } from "@/hooks/use-capture";
import { useInfer } from "@/hooks/use-infer";
import { cn } from "@/lib/utils";
import { warmup } from "@/queries/inference";
import { vision } from "@/queries/vision";
import { useDev } from "@/stores/dev";
import { Caption } from "./caption";
import { Controls } from "./controls";
import { Idle } from "./idle";
import { Preview } from "./preview";
import { Status } from "./status";

export function Stage() {
  useQuery(warmup);
  const stage = useRef<HTMLDivElement>(null);
  const [full, { toggleFullscreen }] = useFullscreen(stage);
  useEventListener(
    "fullscreenchange",
    () => {
      track({
        event: "fullscreen_toggled",
        enabled: document.fullscreenElement === stage.current,
      });
    },
    () => document,
  );
  const { hide, reveal, revealed } = useAutohide();
  const capture = useCapture();
  const tracking = useQueries(vision);
  const dev = useDev((s) => s.enabled);
  const { source, stream, error } = capture;
  const accept = useInfer(stream !== null);

  return (
    <LazyMotion features={domAnimation}>
      <div
        ref={stage}
        className={cn(
          "relative aspect-video w-full overflow-hidden border bg-stage shadow-stage outline outline-1 -outline-offset-1 outline-white/10",
          full ? "rounded-none" : "rounded-2xl",
        )}
        onPointerDown={reveal}
        onPointerLeave={hide}
        onPointerMove={reveal}
      >
        {source ? (
          <Preview
            onFrame={accept}
            source={source}
            stream={stream}
            tracking={tracking}
          />
        ) : (
          <Idle error={error} />
        )}
        {dev && <DevPanel stream={stream} />}
        {stream && (
          <>
            <Status tracking={tracking} />
            <Caption />
          </>
        )}
        <Controls
          capture={capture}
          full={full}
          onFull={toggleFullscreen}
          revealed={revealed}
        />
      </div>
    </LazyMotion>
  );
}
