import { useEventListener, useUnmount } from "@reactuses/core";
import { useMutation } from "@tanstack/react-query";
import { explain } from "@/lib/capture";
import { source as options } from "@/queries/capture";
import { useCamera } from "@/stores/camera";
import type { Capture, Source } from "@/types/capture";

export function useCapture(): Capture {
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
  const stop = () => mutate({ source: null, cameraId: null });
  function start(source: Source) {
    // Per-call callbacks run only for the latest mutation.
    mutate(
      { source, cameraId: useCamera.getState().cameraId },
      {
        onSuccess(stream) {
          const cameraId = stream?.getVideoTracks()[0]?.getSettings().deviceId;
          if (source === "camera" && cameraId) useCamera.setState({ cameraId });
        },
      },
    );
  }

  useEventListener("ended", stop, stream?.getVideoTracks()[0]);
  useUnmount(stop);

  return {
    source,
    stream,
    cameraId,
    error: error && request && explain(request, error),
    starting: isPending && source !== null,
    start,
    stop,
    pick(cameraId: string | null) {
      useCamera.setState({ cameraId });
      start("camera");
    },
  };
}
