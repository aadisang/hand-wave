import { queryOptions } from "@tanstack/react-query";
import { track } from "@/analytics/track";
import { hand, pose } from "@/lib/mediapipe/assets";
import { loadHand, loadPose } from "@/lib/mediapipe/load";
import { setBytes } from "@/stores/progress";
import type { Tracking, VisionResults } from "@/types/vision";

// Keep warm workers across camera sessions. Only an explicit retry restarts a failed worker.
const warm = {
  enabled: typeof window !== "undefined",
  staleTime: Infinity,
  gcTime: Infinity,
  retry: false,
  refetchOnWindowFocus: false,
  networkMode: "always",
} as const;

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
    queryOptions({
      queryKey: ["vision", "hand", hand.sha256],
      queryFn: () => loadHand((hand) => setBytes({ hand })),
      ...warm,
    }),
    queryOptions({
      queryKey: ["vision", "pose", pose.sha256],
      queryFn: () => loadPose((pose) => setBytes({ pose })),
      ...warm,
    }),
  ] as const,
  combine,
};
