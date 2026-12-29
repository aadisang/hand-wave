import { useEffect, useRef } from "react";
import { createStream } from "@/lib/inference/stream";
import { useDev } from "@/stores/dev";
import type { Frame, Stream } from "@/types/inference";

export function useInfer(live: boolean) {
  const ref = useRef<Stream | null>(null);

  useEffect(() => {
    if (!live) return;
    const stream = (ref.current = createStream());
    // Each recording edge starts a new recognition segment.
    const unsubscribe = useDev.subscribe(
      (dev, old) => dev.boundary !== old.boundary && stream.reset(),
    );
    return () => {
      ref.current = null;
      unsubscribe();
      stream.dispose();
      // A stream that ends closes the open recording.
      useDev.getState().stop();
    };
  }, [live]);

  return (frame: Frame | null) => ref.current?.accept(frame);
}
