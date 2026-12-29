import { mutationOptions } from "@tanstack/react-query";
import { createCapture } from "@/lib/capture";
import type { Source } from "@/types/capture";

const capture = createCapture();
type Request = { source: Source | null; cameraId: string | null };

// The scope runs changes in sequence, so a stop always follows the start before it.
export const source = mutationOptions({
  mutationKey: ["capture", "source"],
  mutationFn: ({ source, cameraId }: Request) => capture(source, cameraId),
  scope: { id: "capture" },
  networkMode: "always",
});
