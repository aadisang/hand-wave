import { cfg } from "@hand-wave/contract";
import { lerp, motion } from "@/lib/inference/frames";
import { connect } from "@/lib/inference/socket";
import { useDev } from "@/stores/dev";
import { usePrediction } from "@/stores/prediction";
import type {
  EndpointReason,
  Frame,
  RecognizeIn,
  RecognizeOut,
  Stream,
  Trace,
} from "@/types/inference";

const { holdMs } = cfg.stream;
const frameMs = 1_000 / cfg.stream.fps;
const minMs = cfg.stream.min * frameMs;
const strideMs = cfg.stream.stride * frameMs;
const idleMs = cfg.stream.idle * frameMs;
const lostMs = cfg.stream.lost * frameMs;
/** A gap between frames this long means the camera stalled mid-sign. */
export const stallMs = holdMs / 2;

const segment = () => ({
  frames: [] as Frame[],
  seen: 0,
  last: null as Frame | null,
  startedAt: 0,
  idleAt: 0,
  missingAt: 0,
  decodedAt: 0,
  idle: 0,
  lost: 0,
  moved: false,
});

function show(label?: string, committed = false) {
  const next = label === undefined ? null : { text: label, committed };
  const now = usePrediction.getState();
  if (now?.text !== next?.text || now?.committed !== next?.committed)
    usePrediction.setState(next, true);
}

// The connection status reports a failed handshake or reset.
const ignore = () => {};

function record(trace: Trace) {
  const dev = useDev.getState();
  if (dev.enabled) dev.pushTrace({ ...trace, at: new Date().toISOString() });
}

/** Cuts camera frames into signs and streams each one for recognition. */
export function createStream(): Stream {
  const socket = connect();
  let seg = segment();
  // The last camera frame, and when the next fixed-rate sample falls due.
  let prev: { frame: Frame; at: number } | null = null;
  let due = 0;
  let speed = 0;
  let ended = false;
  let state: RecognizeIn["state"] = null;
  let flight: symbol | null = null;
  let queued: Pick<RecognizeIn, "frames" | "context"> | null = null;
  let hold = 0;

  socket.warm().catch(ignore);

  const wipe = () => {
    window.clearTimeout(hold);
    show();
    seg = segment();
    prev = null;
    state = null;
  };

  const halt = () => {
    flight = queued = null;
    ended = false;
    wipe();
  };

  const context = (idle: number, reason?: EndpointReason) => ({
    idle_frames: idle,
    missing_frames: seg.lost,
    segment_frames: seg.seen,
    motion: speed,
    endpoint_reason: reason,
  });

  // A reply only lands if no reset abandoned its request in the meantime.
  const ask = (
    input: RecognizeIn,
    done: (out: RecognizeOut) => void,
    failed = wipe,
  ) => {
    const id = (flight = Symbol());
    const mine =
      <T>(land: (value: T) => void) =>
      (value: T) => {
        if (flight !== id) return;
        flight = null;
        land(value);
      };
    void socket.recognize(input).then(mine(done), mine(failed));
  };

  const decode = (frames: Frame[], idle: number) =>
    ask(
      { frames, state, context: context(idle) },
      ({ state: next, display_prediction, trace }) => {
        const latencyMs = trace.decode?.latency_ms ?? 0;
        state = next;
        if (trace.prediction) {
          record({
            type: "predict",
            prediction: trace.prediction,
            frames: frames.length,
            idleFrames: idle,
            motion: speed,
            latencyMs,
          });
        }
        if (display_prediction) show(display_prediction.label);
        if (trace.decode) {
          record({
            type: "decode",
            bufferedFrames: trace.decode.buffered_frames,
            inputText: trace.decode.input_text,
            displayText: trace.decode.display_text,
            idleFrames: trace.decode.idle_frames,
            motion: trace.decode.motion,
            latencyMs,
          });
        }
        finalize();
      },
      () => {
        queued = null;
        wipe();
      },
    );

  const finalize = () => {
    if (!queued) return;
    const input = { ...queued, state, finalize: true };
    queued = state = null;
    if (!input.state) return show();
    ask(input, ({ display_prediction, committed, trace }) => {
      show(display_prediction?.label, committed);
      if (display_prediction) hold = window.setTimeout(show, holdMs * 2);
      if (trace.finalize) {
        record({
          type: "finalize",
          text: trace.finalize.text,
          confidence: trace.finalize.confidence,
          committed: trace.finalize.committed,
          endpointReason: trace.finalize.endpoint_reason,
          segmentFrames: trace.finalize.segment_frames,
        });
      }
    });
  };

  const end = (reason: EndpointReason) => {
    queued = { frames: seg.frames, context: context(seg.idle, reason) };
    window.clearTimeout(hold);
    ended = true;
    seg = segment();
    if (!flight) finalize();
  };

  const move = (frame: Frame, at: number) => {
    speed = motion(seg.last, frame);
    if (speed >= cfg.stream.motion) {
      window.clearTimeout(hold);
      if (ended) seg = segment();
      ended = false;
      seg.moved = true;
      seg.idle = 0;
      seg.idleAt = 0;
    } else if (seg.moved) {
      seg.idle += 1;
      seg.idleAt ||= at;
    }
    seg.last = frame;
  };

  const sample = (frame: Frame, at: number) => {
    seg.lost = 0;
    seg.missingAt = 0;
    move(frame, at);
    seg.startedAt ||= at;
    if (ended) return;

    seg.frames = [...seg.frames, frame].slice(-cfg.decode.window);
    seg.seen += 1;

    if (seg.idleAt && at - seg.idleAt >= idleMs) return end("idle");
    if (at - seg.startedAt < minMs || at - seg.decodedAt < strideMs || flight)
      return;
    seg.decodedAt = at;
    decode(seg.frames, seg.idle);
  };

  const miss = () => {
    prev = null;
    if (ended) return;
    const now = performance.now();
    const short = !seg.startedAt || now - seg.startedAt < minMs;
    if (!seg.moved || (short && !state && !flight)) return wipe();

    seg.missingAt ||= now;
    seg.idleAt ||= now;
    seg.lost = Math.max(1, Math.round((now - seg.missingAt) / frameMs));
    seg.idle = Math.max(seg.idle, Math.round((now - seg.idleAt) / frameMs));
    if (now - seg.missingAt >= lostMs || now - seg.idleAt >= idleMs)
      end("landmark-lost");
  };

  const reset = () => {
    halt();
    socket.reset().catch(ignore);
  };

  // Resamples whatever rate the camera delivers to the model's fixed rate.
  const accept = (frame: Frame | null) => {
    if (!frame) return miss();
    const at = performance.now();
    if (prev && at - prev.at > stallMs) reset();

    const from = prev;
    prev = { frame, at };
    if (!from) {
      due = at + frameMs;
      return sample(frame, at);
    }
    for (; due <= at; due += frameMs) {
      sample(lerp(from.frame, frame, (due - from.at) / (at - from.at)), due);
    }
  };

  return {
    accept,
    reset,
    dispose: () => {
      halt();
      socket.close();
    },
  };
}
