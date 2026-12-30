import { useState } from "react";
import { track } from "@/analytics/track";
import { Button } from "@/components/ui/button";
import { batchStatus, parseLabels } from "@/lib/batch";
import { useRecorder } from "@/stores/recorder";

type Props = {
  live: boolean;
};

export function Recorder({ live }: Props) {
  const [text, setText] = useState("");
  const [index, setIndex] = useState(0);
  const label = useRecorder((s) => s.recording?.label);
  const saved = useRecorder((s) => s.recordings.length);
  const record = useRecorder((s) => s.record);
  const stop = useRecorder((s) => s.stop);
  const labels = parseLabels(text);
  const recording = label !== undefined;
  const next = index < labels.length - 1 ? "Save & next" : "Finish recording";

  const advance = () => {
    const at = recording ? index + 1 : 0;
    const upcoming = labels[at];
    if (upcoming === undefined) return stop();
    setIndex(at);
    record(upcoming);
    if (!recording) track({ event: "recording_started" });
  };

  return (
    <div className="mb-2 space-y-1.5 border-b pb-2">
      <textarea
        aria-label="Trace batch labels"
        className="h-trace-input w-full resize-none rounded-md border border-input bg-background/70 px-2 py-1 text-foreground outline-none transition duration-150 ease-out focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
        disabled={recording}
        onChange={(event) => setText(event.currentTarget.value)}
        placeholder="one label per line"
        spellCheck={false}
        value={text}
      />
      <div className="flex items-center justify-between gap-2">
        <span
          aria-live="polite"
          className="min-w-0 truncate text-muted-foreground"
        >
          {recording
            ? `Recording ${index + 1} of ${labels.length}: ${label}`
            : batchStatus(live, labels.length, saved)}
        </span>
        <Button
          disabled={!recording && !(live && labels.length)}
          onClick={advance}
          size="xs"
          variant={recording ? "default" : "outline"}
        >
          {recording ? next : "Start recording"}
        </Button>
      </div>
    </div>
  );
}
