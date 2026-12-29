import type { Frame } from "@/types/inference";

// The wire carries four decimals.
export const compact = (frames: Frame[]) =>
  frames.map((frame) => frame.map((value) => Math.round(value * 1e4) / 1e4));

export const lerp = (from: Frame, to: Frame, t: number) =>
  from.map((value, i) => value + (to[i] - value) * t);

/** Mean x/y travel of the first hand's landmarks between two frames. */
export function motion(from: Frame | null, to: Frame) {
  if (!from) return 0;
  const count = Math.min(21, from.length / 3, to.length / 3);
  let total = 0;
  for (let i = 0; i < count * 3; i += 3) {
    total += Math.abs(from[i] - to[i]) + Math.abs(from[i + 1] - to[i + 1]);
  }
  return total / count;
}
