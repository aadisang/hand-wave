import { mutationOptions } from "@tanstack/react-query";
import { capture } from "@/lib/capture";
import { useCamera } from "@/stores/camera";
import type { Source } from "@/types/capture";

// The scope runs changes in sequence, so a stop always follows the start before it.
export const source = mutationOptions({
  mutationKey: ["capture", "source"],
  mutationFn: (source: Source | null) =>
    capture(source, useCamera.getState().cameraId),
  scope: { id: "capture" },
  networkMode: "always",
  onSuccess(stream, source) {
    const cameraId = stream?.getVideoTracks()[0].getSettings().deviceId;
    if (source === "camera" && cameraId) useCamera.setState({ cameraId });
  },
});
