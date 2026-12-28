import { createQueryKeys } from "@lukemorales/query-key-factory";
import { queryOptions } from "@tanstack/react-query";
import { warmInference } from "@/lib/inference/client";

const keys = createQueryKeys("inference", {
  warmup: { queryKey: null, queryFn: warmInference },
});

export const warmup = queryOptions({
  ...keys.warmup,
  enabled: !import.meta.env.SSR,
  retry: false,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
});
