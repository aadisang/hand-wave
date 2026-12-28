import { createQueryKeys } from "@lukemorales/query-key-factory";
import { queryOptions } from "@tanstack/react-query";
import { hand, pose } from "@/lib/mediapipe/assets";
import { loadHand, loadPose } from "@/lib/mediapipe/load";
import type { Tracking, VisionResults } from "@/types/vision";

const keys = createQueryKeys("vision", {
  hand: { queryKey: [hand.sha256], queryFn: loadHand },
  pose: { queryKey: [pose.sha256], queryFn: loadPose },
});

// Keep warm workers across camera sessions. Only an explicit retry restarts a failed worker.
const options = {
  enabled: !import.meta.env.SSR,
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
    retry: () => failed.forEach((result) => void result.refetch()),
  };
}

export const vision = {
  queries: [
    queryOptions({ ...keys.hand, ...options }),
    queryOptions({ ...keys.pose, ...options }),
  ] as const,
  combine,
};
