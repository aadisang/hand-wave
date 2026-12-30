import { queryOptions } from "@tanstack/react-query";
import { site } from "@/config/site";
import { warm } from "@/lib/inference/client";

// Other origins start inference through the capture WebSocket.
const warmupOrigins = [
  site.origin,
  "http://localhost:3000",
  "http://127.0.0.1:3000",
];

export const warmup = queryOptions({
  queryKey: ["inference", "warmup"],
  enabled: () => warmupOrigins.includes(location.origin),
  queryFn: warm,
  retry: false,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
});
