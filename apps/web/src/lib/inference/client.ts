import createClient from "openapi-fetch";
import { env } from "@/config/env";
import { model } from "@/config/model";
import type { paths } from "@/lib/inference/generated/openapi";

const api = createClient<paths>({ baseUrl: env.NEXT_PUBLIC_INFERENCE_URL });

// Wakes the model without holding a WebSocket open on an idle page.
export async function warm() {
  const { data, response } = await api.POST("/v1/predict", {
    body: { frames: [Array<number>(model.width).fill(0)] },
    signal: AbortSignal.timeout(120_000),
  });
  if (!data)
    throw new Error(`Inference startup failed: HTTP ${response.status}`);
  return data;
}
