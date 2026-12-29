import { create } from "zustand";
import { createRateMeter } from "@/lib/rate-meter";
import { stamp } from "@/lib/trace";
import type { DevState, DevStats } from "@/types/dev";
import type { FrameMetrics } from "@/types/landmarks";

const caps = { traces: 5000, frames: 1200, recordings: 120 };
const panelMs = 250;
const sampleMs = 500;
// The weight of the running average against each new sample.
const inertia = 0.85;
const still: DevStats = { fps: 0, tripMs: 0, inferMs: 0 };
const idle = { hand: still, pose: still, presentedFps: 0 };

const ema = (prev: number, next: number) =>
  prev ? prev * inertia + next * (1 - inertia) : next;

const smooth = (prev: DevStats, metrics: FrameMetrics) => ({
  tripMs: ema(prev.tripMs, metrics.detectorRoundTripMs),
  inferMs: ema(prev.inferMs, metrics.inferenceMs),
});

const save = ({ recording, recordings }: DevState) =>
  recording && {
    recording: null,
    recordings: [...recordings, recording].slice(-caps.recordings),
  };

// Every probe is a no-op while the panel is closed, so callers need no guard.
export const useDev = create<DevState>((set, get) => {
  const rates = {
    hand: createRateMeter(sampleMs),
    pose: createRateMeter(sampleMs),
    presented: createRateMeter(sampleMs),
  };
  let shownAt = 0;

  function rewind() {
    for (const rate of Object.values(rates)) rate.reset();
    shownAt = 0;
  }

  return {
    enabled: false,
    boundary: 0,
    frame: null,
    ...idle,
    traces: [],
    recording: null,
    recordings: [],
    toggle: () => {
      rewind();
      set((s) => ({ enabled: !s.enabled, frame: null, ...idle, ...save(s) }));
    },
    push: (frame, metrics) => {
      if (!get().enabled) return;
      const now = performance.now();
      const fps = rates.hand.push(now);
      if (fps !== null) set((s) => ({ hand: { ...s.hand, fps } }));
      if (now - shownAt < panelMs) return;
      shownAt = now;
      set((s) => ({ frame, hand: { ...s.hand, ...smooth(s.hand, metrics) } }));
    },
    pushPose: (at, metrics) => {
      if (!get().enabled) return;
      const fps = rates.pose.push(at);
      if (fps !== null)
        set((s) => ({ pose: { fps, ...smooth(s.pose, metrics) } }));
    },
    pushPresentedFrames: (frames, at) => {
      if (!get().enabled) return;
      const presentedFps = rates.presented.push(at, frames);
      if (presentedFps !== null) set({ presentedFps });
    },
    resetRates: () => {
      rewind();
      set(idle);
    },
    pushTrace: (trace) => {
      if (!get().enabled) return;
      const stamped = { ...trace, at: new Date().toISOString() };
      set((s) => ({ traces: [...s.traces, stamped].slice(-caps.traces) }));
    },
    pushFrameTrace: (trace) =>
      set((s) => {
        if (!s.recording) return s;
        const { frames } = s.recording;
        const index = (frames.at(-1)?.index ?? -1) + 1;
        return {
          recording: {
            ...s.recording,
            frames: [
              ...frames,
              { ...trace, index, atMs: performance.now() },
            ].slice(-caps.frames),
          },
        };
      }),
    // Each recording edge bumps `boundary`, which resets the inference stream.
    record: (label) =>
      set((s) => ({
        ...save(s),
        boundary: s.boundary + 1,
        recording: {
          id: stamp(),
          label,
          startedAt: new Date().toISOString(),
          frames: [],
        },
      })),
    stop: () =>
      set((s) => (s.recording ? { ...save(s), boundary: s.boundary + 1 } : s)),
  };
});
