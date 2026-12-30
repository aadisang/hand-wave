"use client";

import {
  QueryCache,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import { useState } from "react";
import { preload } from "react-dom";
import { track } from "@/analytics/track";
import { hand, modelUrl, pose } from "@/lib/mediapipe/assets";
import { Stage } from "./stage";

function reportLoad([group, name]: readonly unknown[], success: boolean) {
  if (group === "vision" && (name === "hand" || name === "pose"))
    track({ event: success ? "model_ready" : "model_failed", model: name });
  if (group === "inference" && name === "warmup")
    track({ event: success ? "warmup_ready" : "warmup_failed" });
}

export function Session() {
  for (const model of [hand, pose])
    preload(modelUrl(model), { as: "fetch", crossOrigin: "anonymous" });
  const [client] = useState(
    () =>
      new QueryClient({
        queryCache: new QueryCache({
          onSuccess: (_, query) => reportLoad(query.queryKey, true),
          onError: (_, query) => reportLoad(query.queryKey, false),
        }),
      }),
  );
  return (
    <QueryClientProvider client={client}>
      <Stage />
    </QueryClientProvider>
  );
}
