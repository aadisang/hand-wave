const root = "/assets/mediapipe";
export const version = "0.10.35";
export const wasmPath = `${root}/${version}`;
export const compressedPath = `${root}/br`;
export const binaryPath = `${compressedPath}/wasm/${version}`;

export const hand = {
  bytes: 7819105,
  sha256: "fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1",
  source: "hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",
};
export const pose = {
  bytes: 5777746,
  sha256: "59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a",
  source:
    "pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task",
};

export type VisionModel = typeof hand;

export function modelUrl(model: VisionModel) {
  return `${compressedPath}/models/${model.sha256}.task.br`;
}
