import { DownloadIcon } from "lucide-react";
import { track } from "@/analytics/track";
import { Button } from "@/components/ui/button";
import { downloadTraces } from "@/lib/trace";
import { useRecorder } from "@/stores/recorder";

export function Export() {
  const ready = useRecorder(
    (s) => !s.recording && s.traces.length + s.recordings.length > 0,
  );

  return (
    <Button
      disabled={!ready}
      onClick={() => {
        const { traces, recordings } = useRecorder.getState();
        downloadTraces(traces, recordings);
        track({ event: "export_requested" });
      }}
      size="xs"
      variant="outline"
    >
      <DownloadIcon className="size-3" />
      Export
    </Button>
  );
}
