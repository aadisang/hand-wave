import { useConnection } from "@/stores/connection";
import { usePrediction } from "@/stores/prediction";
import { useRecorder } from "@/stores/recorder";
import { track } from "./track";

export function observeRecognition() {
  let connected = false;
  let failed = false;
  const connection = useConnection.subscribe((next, previous) => {
    if (next === "ready") {
      track({
        event: connected ? "recognition_recovered" : "recognition_connected",
      });
      connected = true;
    } else if (previous === "ready" && next !== "idle") {
      track({ event: "recognition_interrupted" });
    } else if (!connected && !failed && next === "error") {
      failed = true;
      track({ event: "recognition_failed" });
    }
  });

  let captioned = false;
  const caption = usePrediction.subscribe((prediction) => {
    if (!prediction) return;
    if (!captioned) track({ event: "first_caption" });
    captioned = true;
    if (prediction.committed) {
      track({ event: "first_committed_caption" });
      caption();
    }
  });

  const recording = useRecorder.subscribe((next, previous) => {
    if (next.boundary === previous.boundary) return;
    if (!next.recording) track({ event: "recording_stopped" });
    else
      track({
        event: previous.recording ? "recording_advanced" : "recording_started",
      });
  });

  return () => {
    connection();
    caption();
    recording();
  };
}
