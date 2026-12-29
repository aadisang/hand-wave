import { cfg } from "@hand-wave/contract";
import { lerp } from "@/lib/inference/frames";
import { connect } from "@/lib/inference/socket";
import type { Frame, Stream, StreamSink } from "@/types/inference";

const frameMs = 1_000 / cfg.stream.fps;
/** A gap between frames this long means the camera stalled mid-sign. */
export const stallMs = cfg.stream.holdMs / 2;

/** Resamples camera frames to the model's fixed rate and streams them. */
export function createStream({ status, show, record }: StreamSink): Stream {
  const socket = connect(status, ({ prediction, committed, trace }) => {
    show(prediction ? { text: prediction.label, committed } : null);
    if (trace) record(trace);
  });
  // The last camera frame, and when the next tick falls due.
  let clock: { frame: Frame | null; at: number; due: number } | null = null;

  const reset = () => {
    clock = null;
    show(null);
    socket.reset();
  };

  return {
    // A null frame means no hand is in view.
    accept(frame) {
      const at = performance.now();
      if (clock && at - clock.at > stallMs) reset();
      if (!clock) {
        clock = { frame, at, due: at + frameMs };
        return socket.send(frame);
      }

      const from = clock;
      let { due } = from;
      for (; due <= at; due += frameMs) {
        const t = (due - from.at) / (at - from.at);
        socket.send(from.frame && frame ? lerp(from.frame, frame, t) : frame);
      }
      clock = { frame, at, due };
    },
    reset,
    dispose() {
      show(null);
      socket.close();
    },
  };
}
