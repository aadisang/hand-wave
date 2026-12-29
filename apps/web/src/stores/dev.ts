import { create } from "zustand";
import { createRateMeter } from "@/lib/rate-meter";
import type { DevState, DevStats } from "@/types/dev";
import type { FrameMetrics } from "@/types/landmarks";

const panelMs = 250;
const sampleMs = 500;
// The weight of the running average against each new sample.
const inertia = 0.85;
const still: DevStats = { fps: 0, tripMs: 0, inferMs: 0 };
const idle = { frame: null, hand: still, pose: still, presentedFps: 0 };

const ema = (prev: number, next: number) =>
  prev ? prev * inertia + next * (1 - inertia) : next;

const smooth = (prev: DevStats, metrics: FrameMetrics) => ({
  tripMs: ema(prev.tripMs, metrics.detectorRoundTripMs),
  inferMs: ema(prev.inferMs, metrics.inferenceMs),
});

/** The dev panel's meters. Every probe is a no-op while the panel is closed. */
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
    set(idle);
  }

  return {
    enabled: false,
    ...idle,
    toggle: () => {
      rewind();
      set((s) => ({ enabled: !s.enabled }));
    },
    resetRates: rewind,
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
  };
});
