import { cfg } from "@hand-wave/contract";
import type { DevRecording, DevTrace } from "@/types/dev";

export const stamp = () => new Date().toISOString().replace(/[:.]/g, "-");

export function downloadTraces(traces: DevTrace[], recordings: DevRecording[]) {
  const data = {
    schemaVersion: 3,
    exportedAt: new Date().toISOString(),
    config: cfg,
    userAgent: navigator.userAgent,
    traces,
    recordings,
  };
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = `handwave-trace-${stamp()}.json`;
  link.click();
  URL.revokeObjectURL(url);
}
