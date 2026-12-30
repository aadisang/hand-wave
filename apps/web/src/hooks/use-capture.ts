import { useEventListener, useUnmount } from "@reactuses/core";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { captureAnalytics } from "@/analytics/capture";
import { track } from "@/analytics/track";
import { explain } from "@/lib/capture";
import { source as options } from "@/queries/capture";
import { useCamera } from "@/stores/camera";
import type { Capture, Source } from "@/types/capture";

export function useCapture(): Capture {
  const [analytics] = useState(captureAnalytics);
  const cameraId = useCamera((camera) => camera.cameraId);
  const {
    mutate,
    variables,
    data: stream = null,
    error,
    isPending,
  } = useMutation(options);
  const request = variables?.source ?? null;
  const source = error ? null : request;
  const release = () => mutate({ source: null, cameraId: null });
  function start(source: Source) {
    track({ event: "capture_requested", source });
    // Per-call callbacks run only for the latest mutation.
    mutate(
      { source, cameraId: useCamera.getState().cameraId },
      {
        onSuccess(stream) {
          analytics.started(source);
          const cameraId = stream?.getVideoTracks()[0]?.getSettings().deviceId;
          if (source === "camera" && cameraId) useCamera.setState({ cameraId });
        },
        onError: (error) => analytics.failed(source, error),
      },
    );
  }

  useEventListener(
    "ended",
    () => {
      analytics.end("track_ended");
      release();
    },
    stream?.getVideoTracks()[0],
  );
  useEventListener("pagehide", () => analytics.end("page_exit"));
  useUnmount(() => {
    analytics.end("page_exit");
    release();
  });

  return {
    source,
    stream,
    cameraId,
    error: error && request && explain(request, error),
    starting: isPending && source !== null,
    start,
    stop() {
      if (isPending) track({ event: "capture_cancelled" });
      analytics.end("user");
      release();
    },
    pick(cameraId: string | null) {
      track({ event: "camera_switch_requested" });
      analytics.end("switch");
      useCamera.setState({ cameraId });
      start("camera");
    },
  };
}
