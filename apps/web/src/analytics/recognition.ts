import { useConnection } from "@/stores/connection";
import { usePrediction } from "@/stores/prediction";
import { track } from "./track";

export function observeRecognition() {
  let hasConnected = false;
  let reportedFailure = false;
  const unsubscribeConnection = useConnection.subscribe((next, previous) => {
    if (next === "ready") {
      track({ event: "recognition_connected" });
      hasConnected = true;
    } else if (previous === "ready" && next !== "idle") {
      track({ event: "recognition_interrupted" });
    } else if (!hasConnected && !reportedFailure && next === "error") {
      reportedFailure = true;
      track({ event: "recognition_failed" });
    }
  });

  let hasPartialCaption = false;
  let hasCommittedCaption = false;
  const unsubscribeCaption = usePrediction.subscribe((prediction) => {
    if (!prediction) return;
    if (prediction.committed && !hasCommittedCaption) {
      track({ event: "first_committed_caption" });
      hasCommittedCaption = true;
    } else if (!prediction.committed && !hasPartialCaption) {
      track({ event: "first_partial_caption" });
      hasPartialCaption = true;
    }
    if (hasPartialCaption && hasCommittedCaption) unsubscribeCaption();
  });

  return () => {
    unsubscribeConnection();
    unsubscribeCaption();
  };
}
