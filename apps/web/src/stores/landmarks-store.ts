import { create } from "zustand";

import type { LandmarksState } from "@/types/landmarks";

export const useLandmarksStore = create<LandmarksState>((set) => ({
  draw: true,
  toggleDraw: () => set((state) => ({ draw: !state.draw })),
}));
