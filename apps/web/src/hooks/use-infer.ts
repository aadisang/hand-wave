import { useEffect, useRef } from "react";
import { observeRecognition } from "@/analytics/recognition";
import { createStream } from "@/lib/inference/stream";
import { useConnection } from "@/stores/connection";
import { useRecorder } from "@/stores/recorder";
import { show } from "@/stores/prediction";
import type { Frame, Stream, StreamSink } from "@/types/inference";

const sink: StreamSink = {
  status: (connection) => useConnection.setState(connection, true),
  show,
  record: (trace) => useRecorder.getState().pushTrace(trace),
};

export function useInfer(live: boolean) {
  const ref = useRef<Stream | null>(null);

  useEffect(() => {
    if (!live) return;
    const stopObserving = observeRecognition();
    const stream = (ref.current = createStream(sink));
    // Each recording edge starts a new recognition segment.
    const unsubscribe = useRecorder.subscribe(
      (recorder, old) => recorder.boundary !== old.boundary && stream.reset(),
    );
    return () => {
      ref.current = null;
      unsubscribe();
      // A stream that ends closes the open recording.
      useRecorder.getState().stop();
      // A deliberate socket close is not a connection interruption.
      stopObserving();
      stream.dispose();
    };
  }, [live]);

  return (frame: Frame | null) => ref.current?.accept(frame);
}
