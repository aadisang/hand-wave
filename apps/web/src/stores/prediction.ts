import { create } from "zustand";
import type { Prediction } from "@/types/prediction";

export const usePrediction = create<Prediction | null>(() => null);
