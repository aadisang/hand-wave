import { transfer } from "comlink";
import type { DetectionRequest, FrameMetrics } from "@/types/landmarks";

const maxSide = 640;

// Each detector skips frames while busy. A slow pose must not block hand tracking.
export function sampler<T extends { inferenceMs: number }>(
  signal: AbortSignal,
  detect: (request: DetectionRequest) => Promise<T>,
  receive: (result: T, metrics: FrameMetrics) => void,
) {
  let busy = false;
  let failed = false;

  async function sample(video: HTMLVideoElement, timestamp: number) {
    const start = performance.now();
    const image = await snapshot(video);
    if (signal.aborted) return image.close();
    const result = await detect(transfer({ image, timestamp }, [image]));
    if (signal.aborted) return;
    receive(result, {
      detectorRoundTripMs: performance.now() - start,
      inferenceMs: result.inferenceMs,
    });
  }

  // One failure is reported once. The next frame tries again.
  function report(error: unknown) {
    if (!failed && !signal.aborted)
      console.error("Landmark detection failed", error);
    return true;
  }

  return async (video: HTMLVideoElement, timestamp: number) => {
    if (busy) return;
    busy = true;
    failed = await sample(video, timestamp).then(() => false, report);
    busy = false;
  };
}

function snapshot(video: HTMLVideoElement) {
  const { videoWidth: width, videoHeight: height } = video;
  const scale = maxSide / Math.max(width, height);
  if (scale >= 1) return createImageBitmap(video);
  return createImageBitmap(video, {
    resizeWidth: Math.max(1, Math.round(width * scale)),
    resizeHeight: Math.max(1, Math.round(height * scale)),
    resizeQuality: "low",
  });
}
