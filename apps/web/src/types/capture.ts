import type { useCapture } from "@/hooks/use-capture";

export type Source = "camera" | "screen";
export type Capture = ReturnType<typeof useCapture>;
