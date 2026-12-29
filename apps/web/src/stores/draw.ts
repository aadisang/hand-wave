import { create } from "zustand";
import { combine } from "zustand/middleware";

export const useDraw = create(
  combine({ draw: true }, (set) => ({
    toggle: () => set(({ draw }) => ({ draw: !draw })),
  })),
);
