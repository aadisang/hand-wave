import type { Source } from "@/types/capture";
import { track } from "./track";

function duration(seconds: number) {
  if (seconds < 10) return "under_10s";
  if (seconds < 60) return "under_1m";
  if (seconds < 300) return "under_5m";
  return "5m_plus";
}

function failure(name: string) {
  if (name === "NotAllowedError") return "denied_or_cancelled";
  if (
    ["NotFoundError", "NotReadableError", "OverconstrainedError"].includes(name)
  )
    return "unavailable";
  return "other";
}

export function captureAnalytics() {
  let live: { source: Source; start: number } | undefined;

  function end(reason: "user" | "track_ended" | "switch" | "page_exit") {
    if (!live) return;
    const seconds = (performance.now() - live.start) / 1000;
    track({
      event: "capture_stopped",
      reason,
      source: live.source,
      duration: duration(seconds),
    });
    live = undefined;
  }

  return {
    end,
    started(source: Source) {
      live = { source, start: performance.now() };
      track({ event: "capture_started", source });
    },
    failed(source: Source, error: Error) {
      track({
        event: "capture_failed",
        source,
        reason: failure(error.name),
      });
    },
  };
}
