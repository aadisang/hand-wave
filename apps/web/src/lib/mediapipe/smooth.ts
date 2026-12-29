import { OneEuroFilter } from "1eurofilter";
import type { NormalizedLandmark } from "@mediapipe/tasks-vision";
import { cfg } from "@hand-wave/contract";

export function createSmoother(kind: keyof typeof cfg.mp.smooth) {
  const { freq, cutoff, beta, dCutoff } = cfg.mp.smooth[kind];
  const axis = () => new OneEuroFilter(freq, cutoff, beta, dCutoff);
  const point = () => ({ x: axis(), y: axis(), z: axis() });
  let filters: ReturnType<typeof point>[][] = [];

  return {
    smooth(sets: NormalizedLandmark[][], timestamp: number) {
      const seconds = timestamp / 1_000;
      // A set whose size changed is a different detection; start it afresh.
      filters = sets.map((points, set) =>
        filters[set]?.length === points.length
          ? filters[set]
          : points.map(point),
      );
      return sets.map((points, set) =>
        points.map((landmark, index) => {
          const { x, y, z } = filters[set][index];
          return {
            ...landmark,
            x: x.filter(landmark.x, seconds),
            y: y.filter(landmark.y, seconds),
            z: z.filter(landmark.z, seconds),
          };
        }),
      );
    },
    reset() {
      filters = [];
    },
  };
}
