import { useEventListener, useUnmount } from "@reactuses/core";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { createCaptureTracker } from "@/analytics/capture";
import { track } from "@/analytics/track";
import { explain } from "@/lib/capture";
import { source as options } from "@/queries/capture";
import { useCamera } from "@/stores/camera";
import type { Capture, Source } from "@/types/capture";

export function useCapture(): Capture {
  const [tracker] = useState(createCaptureTracker);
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
  const starting = isPending && source !== null;
  const release = () => mutate({ source: null, cameraId: null });
  function openStream(source: Source) {
    // Only the last request can change the selected camera.
    mutate(
      { source, cameraId: useCamera.getState().cameraId },
      {
        onSuccess(stream) {
          tracker.started(source);
          const cameraId = stream?.getVideoTracks()[0]?.getSettings().deviceId;
          if (source === "camera" && cameraId) useCamera.setState({ cameraId });
        },
        onError: (error) => tracker.failed(source, error),
      },
    );
  }

  useEventListener(
    "ended",
    () => {
      tracker.end("track_ended");
      release();
    },
    stream?.getVideoTracks()[0],
  );
  useEventListener("pagehide", () => tracker.end("page_exit"));
  useUnmount(() => {
    tracker.end("page_exit");
    release();
  });

  return {
    source,
    stream,
    cameraId,
    error: error && request && explain(request, error),
    starting,
    start(source) {
      track({ event: "capture_requested", source });
      openStream(source);
    },
    stop() {
      if (starting) track({ event: "capture_cancelled" });
      tracker.end("user");
      release();
    },
    pick(cameraId: string | null) {
      tracker.end("switch");
      useCamera.setState({ cameraId });
      openStream("camera");
    },
  };
}
