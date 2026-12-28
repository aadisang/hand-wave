import createClient from "openapi-fetch";
import { env } from "@/config/env";
import type { paths } from "@/lib/inference/generated/openapi";
import { compactFrames, InferenceSocket } from "@/lib/inference/socket";
import type { Frame, RecognizeIn, RecognizeOut } from "@/types/inference";

const client = createClient<paths>({ baseUrl: env.VITE_INFERENCE_URL });
// Native model work keeps running after a client timeout. Leave enough time for
// a queued decode instead of dropping a result that may still arrive.
const streamTimeoutMs = 30_000;
const inferenceSocket = new InferenceSocket();

// Wake the model without holding a WebSocket open on an idle page.
export async function warmInference() {
  const frame: Frame = Array(162).fill(0);
  const { data, response } = await client.POST("/v1/predict", {
    body: { frames: compactFrames([frame]) },
    signal: AbortSignal.timeout(120_000),
  });
  if (!data)
    throw new Error(`Inference startup failed: HTTP ${response.status}`);
  return data;
}

export function recognizeFrames(
  payload: RecognizeIn,
  timeoutMs = streamTimeoutMs,
): Promise<RecognizeOut> {
  return inferenceSocket.recognize(payload, timeoutMs);
}

export function prepareInferenceStream() {
  return inferenceSocket.prepare();
}

export function clearInferenceSession() {
  return inferenceSocket.clearRecognition(streamTimeoutMs);
}

export function closeInferenceStream() {
  inferenceSocket.close();
}
