import { useEventListener, useUnmount } from "@reactuses/core";
import { useMutation } from "@tanstack/react-query";
import { explain } from "@/lib/capture";
import { source as options } from "@/queries/capture";
import { useCamera } from "@/stores/camera";
import type { Capture } from "@/types/capture";

export function useCapture(): Capture {
  const cameraId = useCamera((camera) => camera.cameraId);
  const {
    mutate: start,
    variables: request = null,
    data: stream = null,
    error,
    isPending,
  } = useMutation(options);
  const source = error ? null : request;
  const stop = () => start(null);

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
