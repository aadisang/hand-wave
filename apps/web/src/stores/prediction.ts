import { create } from "zustand";
import type { Prediction } from "@/types/prediction";

export const usePrediction = create<Prediction | null>(() => null);

export function show(next: Prediction | null) {
  const now = usePrediction.getState();
  if (now?.text !== next?.text || now?.committed !== next?.committed)
    usePrediction.setState(next, true);
}
