import { create } from "zustand";
import { persist } from "zustand/middleware";

import type { CameraState } from "@/types/capture";

export const useCameraStore = create<CameraState>()(
  persist(
    (set) => ({
      cameraId: null,
      setCameraId: (cameraId) => set({ cameraId }),
    }),
    {
      name: "hand-wave:camera",
      partialize: ({ cameraId }) => ({ cameraId }),
    },
  ),
);
