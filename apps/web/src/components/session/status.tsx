import { useProgress } from "@/stores/progress";
import { useConnection } from "@/stores/connection";
import type { Tracking } from "@/types/vision";
import { StatusDot } from "./status-dot";

type Props = { tracking: Tracking };

export function Status({ tracking }: Props) {
  const connection = useConnection();
  const percent = useProgress();
  if (tracking.status === "ready" && connection === "ready") {
    return (
      <div className="pointer-events-none absolute top-4 right-4 z-20 flex h-2 items-center">
        <StatusDot />
      </div>
    );
  }
  const downloading = tracking.status === "pending" && percent < 100;
  return (
    <div
      aria-live="polite"
      className="pointer-events-none absolute inset-x-0 top-4 z-10 flex justify-center"
    >
      <div className="flex items-center gap-2.5 rounded-full bg-black/65 px-4 py-2.5 text-sm text-white tabular-nums shadow-sm backdrop-blur-md">
        {tracking.status === "error" ? (
          <>
            Tracking failed to load.
            <button
              type="button"
              className="pointer-events-auto underline underline-offset-2"
              onClick={tracking.retry}
            >
              Retry
            </button>
          </>
        ) : downloading ? (
          <>
            Loading tracking models <span aria-hidden>{percent}%</span>
          </>
        ) : (
          <>
            <span
              aria-hidden
              className="size-3 rounded-full border-2 border-white/30 border-t-white motion-safe:animate-spin"
            />
            {tracking.status === "pending"
              ? "Preparing hand tracking…"
              : connection === "error"
                ? "Still connecting…"
                : "Starting recognition…"}
          </>
        )}
      </div>
    </div>
  );
}
