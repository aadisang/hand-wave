import { create } from "zustand";
import { hand, pose } from "@/lib/mediapipe/assets";

const useBytes = create(() => ({ hand: 0, pose: 0 }));

export const setBytes = useBytes.setState;

export function useProgress() {
  return useBytes((bytes) =>
    Math.floor((100 * (bytes.hand + bytes.pose)) / (hand.bytes + pose.bytes)),
  );
}
