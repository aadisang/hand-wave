import { create } from "zustand";
import { persist } from "zustand/middleware";

export const useCamera = create(
  persist(() => ({ cameraId: null as string | null }), {
    name: "hand-wave:camera",
  }),
);
