import { DownloadIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { downloadTraces } from "@/lib/trace";
import { useDev } from "@/stores/dev";

export function Export() {
  const ready = useDev(
    (s) => !s.recording && s.traces.length + s.recordings.length > 0,
  );

  return (
    <Button
      disabled={!ready}
      onClick={() => {
        const { traces, recordings } = useDev.getState();
        downloadTraces(traces, recordings);
      }}
      size="xs"
      variant="outline"
    >
      <DownloadIcon className="size-3" />
      Export
    </Button>
  );
}
