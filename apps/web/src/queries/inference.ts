import { queryOptions } from "@tanstack/react-query";
import { warm } from "@/lib/inference/client";

export const warmup = queryOptions({
  queryKey: ["inference", "warmup"],
  queryFn: warm,
  retry: false,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
});
