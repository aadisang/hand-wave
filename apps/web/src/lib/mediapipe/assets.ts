import type { VisionModel } from "../../types/vision";

const root = "/assets/mediapipe";
export const wasmPath = `${root}/0.10.35`;
export const wasmModule = `${wasmPath}/vision_wasm_module_internal`;
export const modelsPath = `${root}/br/models`;

export const hand = {
  name: "hand",
  bytes: 7819105,
  sha256: "fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1",
  source: "hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",
} as const satisfies VisionModel;
export const pose = {
  name: "pose",
  bytes: 5777746,
  sha256: "59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a",
  source:
    "pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task",
} as const satisfies VisionModel;

export function modelUrl(model: VisionModel) {
  return `${modelsPath}/${model.sha256}.task.br`;
}
