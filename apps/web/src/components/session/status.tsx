import { Spinner } from "@/components/ui/spinner";
import { useConnection } from "@/stores/connection";
import { useProgress } from "@/stores/progress";
import type { Tracking } from "@/types/vision";
import { Notice } from "./notice";
import { StatusDot } from "./status-dot";

type Props = { tracking: Tracking };

export function Status({ tracking }: Props) {
  const connection = useConnection();
  const percent = useProgress();

  if (tracking.status === "error")
    return (
      <Notice>
        Tracking failed to load.
        <button
          type="button"
          className="pointer-events-auto underline underline-offset-2"
          onClick={tracking.retry}
        >
          Retry
        </button>
      </Notice>
    );
  if (tracking.status === "pending" && percent < 100)
    return (
      <Notice>
        Loading tracking models <span aria-hidden>{percent}%</span>
      </Notice>
    );
  if (tracking.status === "pending")
    return (
      <Notice>
        <Spinner />
        Preparing hand tracking…
      </Notice>
    );
  if (connection !== "ready")
    return (
      <Notice>
        <Spinner />
        {connection === "error" ? "Still connecting…" : "Starting recognition…"}
      </Notice>
    );
  return <StatusDot />;
}
