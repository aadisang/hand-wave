import { OneEuroFilter } from "1eurofilter";
import type { NormalizedLandmark } from "@mediapipe/tasks-vision";
import { cfg } from "@hand-wave/contract";

export function createSmoother(kind: keyof typeof cfg.mp.smooth) {
  const { freq, cutoff, beta, dCutoff } = cfg.mp.smooth[kind];
  const axis = () => new OneEuroFilter(freq, cutoff, beta, dCutoff);
  const point = () => {
    const [x, y, z] = [axis(), axis(), axis()];
    return (landmark: NormalizedLandmark, seconds: number) => ({
      ...landmark,
      x: x.filter(landmark.x, seconds),
      y: y.filter(landmark.y, seconds),
      z: z.filter(landmark.z, seconds),
    });
  };
  let banks: ReturnType<typeof point>[][] = [];

  return {
    smooth(sets: NormalizedLandmark[][], timestamp: number) {
      const seconds = timestamp / 1_000;
      // A set whose size changed is a different detection; start it afresh.
      banks = sets.map((points, set) => {
        const bank = banks[set];
        return bank?.length === points.length ? bank : points.map(point);
      });
      return sets.map((points, set) =>
        points.map(
          (landmark, index) =>
            banks[set]?.[index]?.(landmark, seconds) ?? landmark,
        ),
      );
    },
    reset() {
      banks = [];
    },
  };
}
