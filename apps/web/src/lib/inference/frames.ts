import type { Frame } from "@/types/inference";

// The wire carries four decimals.
const precision = 1e4;

export const round = (frame: Frame) =>
  frame.map((value) => Math.round(value * precision) / precision);

export const lerp = (from: Frame, to: Frame, t: number) =>
  from.map((value, i) => value + ((to[i] ?? value) - value) * t);
