import { create } from "zustand";
import type { Connection } from "@/types/inference";

export const useConnection = create<Connection>(() => "idle");
