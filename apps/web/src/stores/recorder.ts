import { create } from "zustand";
import { stamp } from "@/lib/trace";
import { useDev } from "@/stores/dev";
import type { RecorderState } from "@/types/dev";

const caps = { traces: 5000, frames: 1200, recordings: 120 };

const save = ({ recording, recordings }: RecorderState) =>
  recording && {
    recording: null,
    recordings: [...recordings, recording].slice(-caps.recordings),
  };

/** Labelled landmark recordings and the service's traces, for export. */
export const useRecorder = create<RecorderState>((set) => ({
  boundary: 0,
  traces: [],
  recording: null,
  recordings: [],
  pushTrace: (trace) => {
    if (!useDev.getState().enabled) return;
    const stamped = { ...trace, at: new Date().toISOString() };
    set((s) => ({ traces: [...s.traces, stamped].slice(-caps.traces) }));
  },
  pushFrame: (frame) =>
    set((s) => {
      if (!s.recording) return s;
      const { frames } = s.recording;
      const index = (frames.at(-1)?.index ?? -1) + 1;
      const next = { ...frame, index, atMs: performance.now() };
      return {
        recording: {
          ...s.recording,
          frames: [...frames, next].slice(-caps.frames),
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
}));

// Closing the panel ends the open recording.
useDev.subscribe((dev) => {
  if (!dev.enabled) useRecorder.getState().stop();
});
