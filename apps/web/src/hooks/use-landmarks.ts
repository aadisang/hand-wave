import { useEvent } from "@reactuses/core";
import { transfer } from "comlink";
import { useEffect, type RefObject } from "react";
import { useDevStore } from "@/stores/dev-store";
import type {
  DetectionRequest,
  FrameMetrics,
  FrameSink,
  PoseLandmarks,
} from "@/types/landmarks";
import type { Detectors } from "@/types/vision";

// MediaPipe requires increasing timestamps even after a camera restart.
let lastTime = 0;

export function useLandmarks(
  { hand, pose }: Detectors,
  videoRef: RefObject<HTMLVideoElement | null>,
  onFrame: FrameSink,
) {
  const emit = useEvent(onFrame);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const session = new AbortController();
    let latest: PoseLandmarks = [];
    let presented = 0;
    useDevStore.getState().resetRates();

    const readHand = reader(session.signal, hand.detect, ({ frame }, metrics) =>
      emit({ ...frame, poseLandmarks: latest }, metrics),
    );
    const readPose = reader(
      session.signal,
      pose.detect,
      ({ poseLandmarks }, metrics) => {
        latest = poseLandmarks;
        const dev = useDevStore.getState();
        if (dev.enabled) dev.pushPose(performance.now(), metrics);
      },
    );

    const tick: VideoFrameRequestCallback = (now, { presentedFrames }) => {
      id = video.requestVideoFrameCallback(tick);
      if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return;
      const dev = useDevStore.getState();
      if (dev.enabled) {
        const count = presented ? Math.max(1, presentedFrames - presented) : 1;
        dev.pushPresentedFrames(count, now);
        presented = presentedFrames;
      }
      lastTime = Math.max(now, lastTime + 1);
      readHand(video, lastTime);
      readPose(video, lastTime);
    };
    // The first decoded frame can precede playback on a newly attached stream.
    let id = 0;
    const start = () => {
      id = video.requestVideoFrameCallback(tick);
    };
    if (!video.paused && video.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA)
      start();
    else
      video.addEventListener("playing", start, {
        once: true,
        signal: session.signal,
      });
    return () => {
      session.abort();
      video.cancelVideoFrameCallback(id);
      useDevStore.getState().resetRates();
      void hand.reset();
      void pose.reset();
    };
  }, [hand, pose, videoRef, emit]);
}

// Each worker skips frames while busy. A slow pose must not block hand tracking.
function reader<T extends { inferenceMs: number }>(
  signal: AbortSignal,
  detect: (request: DetectionRequest) => Promise<T>,
  receive: (result: T, metrics: FrameMetrics) => void,
) {
  let busy = false;
  let failed = false;

  async function read(video: HTMLVideoElement, timestamp: number) {
    const start = performance.now();
    const image = await snapshot(video);
    if (signal.aborted) return image.close();
    const result = await detect(transfer({ image, timestamp }, [image]));
    if (signal.aborted) return;
    receive(result, {
      detectorRoundTripMs: performance.now() - start,
      inferenceMs: result.inferenceMs,
    });
    failed = false;
  }

  return (video: HTMLVideoElement, timestamp: number) => {
    if (busy) return;
    busy = true;
    void read(video, timestamp)
      .catch((error) => {
        if (!signal.aborted && !failed)
          console.error("Landmark detection failed", error);
        failed = true;
      })
      .finally(() => {
        busy = false;
      });
  };
}

function snapshot(video: HTMLVideoElement) {
  const { videoWidth: width, videoHeight: height } = video;
  const scale = 640 / Math.max(width, height);
  if (scale >= 1) return createImageBitmap(video);
  return createImageBitmap(video, {
    resizeWidth: Math.max(1, Math.round(width * scale)),
    resizeHeight: Math.max(1, Math.round(height * scale)),
    resizeQuality: "low",
  });
}
