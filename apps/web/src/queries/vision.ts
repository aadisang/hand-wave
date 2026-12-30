import { queryOptions } from "@tanstack/react-query";
import { track } from "@/analytics/track";
import { hand, pose } from "@/lib/mediapipe/assets";
import { loadHand, loadPose } from "@/lib/mediapipe/load";
import { setBytes } from "@/stores/progress";
import type {
  OnBytes,
  Tracking,
  VisionModel,
  VisionResults,
} from "@/types/vision";

// Reuse the workers when the camera restarts.
function detectorQuery<T>(
  model: VisionModel,
  load: (onBytes: OnBytes) => Promise<T>,
) {
  return queryOptions({
    queryKey: ["vision", model.name, model.sha256],
    async queryFn() {
      try {
        return await load((bytes) => setBytes({ [model.name]: bytes }));
      } catch (error) {
        track({ event: "model_failed", model: model.name });
        throw error;
      }
    },
    staleTime: Infinity,
    gcTime: Infinity,
    retry: false,
    refetchOnWindowFocus: false,
    networkMode: "always",
  });
}

function combine([hands, poses]: VisionResults): Tracking {
  if (hands.isSuccess && poses.isSuccess) {
    return {
      status: "ready",
      detectors: { hand: hands.data, pose: poses.data },
    };
  }
  const failed = [hands, poses].filter((result) => result.isError);
  if (!failed.length) return { status: "pending" };
  return {
    status: "error",
    retry: () => {
      track({ event: "tracking_retried" });
      failed.forEach((result) => void result.refetch());
    },
  };
}

export const vision = {
  queries: [
    detectorQuery(hand, loadHand),
    detectorQuery(pose, loadPose),
  ] as const,
  combine,
};
