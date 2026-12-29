import type { UseQueryResult } from "@tanstack/react-query";
import type { Remote } from "comlink";
import type { HandDetectorApi, PoseDetectorApi } from "./landmarks";

export type VisionModel = {
  name: "hand" | "pose";
  bytes: number;
  sha256: string;
  source: string;
};
export type OnBytes = (bytes: number) => void;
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
