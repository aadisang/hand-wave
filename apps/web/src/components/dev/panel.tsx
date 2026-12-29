import { Surface } from "@/components/ui/surface";
import { Export } from "./export";
import { Hands } from "./hands";
import { Metrics } from "./metrics";
import { Recorder } from "./recorder";

type Props = { stream: MediaStream | null };

export function DevPanel({ stream }: Props) {
  const trackFps = stream?.getVideoTracks()[0]?.getSettings().frameRate;

  return (
    <Surface
      className="absolute top-4 left-4 z-20 w-dev-panel max-w-[calc(100%-2rem)] font-mono text-xs leading-relaxed"
      padding="sm"
    >
      <div className="mb-2 flex items-center justify-between gap-3">
        <span className="text-muted-foreground">Dev</span>
        <Export />
      </div>
      <Recorder live={stream !== null} />
      <Metrics trackFps={trackFps ?? null} />
      <Hands />
    </Surface>
  );
}
