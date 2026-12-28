import { useCallback, useEffect, useRef } from "react";
import { createStreamCtrl } from "@/lib/inference/stream";
import type { Frame, StreamCtrl } from "@/types/inference";

export function useInfer(live: boolean, boundary: number) {
  const ctrlRef = useRef<StreamCtrl | null>(null);

  useEffect(() => {
    if (!live) return;

    const ctrl = createStreamCtrl();
    ctrlRef.current = ctrl;
    void ctrl.start();

    return () => {
      ctrlRef.current = null;
      ctrl.dispose();
    };
  }, [live]);

  useEffect(() => {
    ctrlRef.current?.reset();
  }, [boundary]);

  return useCallback((frame: Frame | null) => {
    ctrlRef.current?.accept(frame);
  }, []);
}
