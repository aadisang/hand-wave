import type { UseQueryResult } from "@tanstack/react-query";
import type { Remote } from "comlink";
import type { hand, pose } from "@/lib/mediapipe/assets";
import type { HandDetectorApi, PoseDetectorApi } from "./landmarks";

export type VisionModel = typeof hand | typeof pose;
export type Detectors = {
  hand: Remote<HandDetectorApi>;
  pose: Remote<PoseDetectorApi>;
};

export type VisionResults = [
  UseQueryResult<Detectors["hand"]>,
  UseQueryResult<Detectors["pose"]>,
];

export type Tracking =
  | { status: "pending" }
  | { status: "error"; retry: () => void }
  | { status: "ready"; detectors: Detectors };
