import { useEventListener, useFullscreen } from "@reactuses/core";
import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import { preload } from "react-dom";
import { track } from "@/analytics/track";
import { useAutohide } from "@/hooks/use-autohide";
import { useCapture } from "@/hooks/use-capture";
import { hand, modelUrl, pose } from "@/lib/mediapipe/assets";
import { cn } from "@/lib/utils";
import { useDev } from "@/stores/dev";
import { Controls } from "./controls";
import { Idle } from "./idle";

const Recognition = dynamic(() => import("./recognition"));
const DevPanel = dynamic(() =>
  import("@/components/dev/panel").then((module) => module.DevPanel),
);

export function Stage() {
  const [preparing, setPreparing] = useState(false);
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
  const dev = useDev((s) => s.enabled);
  const { source, stream, error } = capture;
  const loadRecognition = preparing || source !== null;

  // Download both models while the browser loads the recognition code.
  if (loadRecognition) {
    for (const model of [hand, pose])
      preload(modelUrl(model), { as: "fetch", crossOrigin: "anonymous" });
  }

  return (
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
      {!source && <Idle error={error} />}
      {loadRecognition && <Recognition source={source} stream={stream} />}
      {dev && <DevPanel stream={stream} />}
      <Controls
        capture={capture}
        full={full}
        onFull={toggleFullscreen}
        onPrepare={() => setPreparing(true)}
        revealed={revealed}
      />
    </div>
  );
}
