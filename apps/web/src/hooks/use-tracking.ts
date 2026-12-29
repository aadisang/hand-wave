import { useEffect, useEffectEvent } from "react";
import { sampler } from "@/lib/mediapipe/sample";
import { useDev } from "@/stores/dev";
import type { FrameSink, PoseLandmarks } from "@/types/landmarks";
import type { Detectors } from "@/types/vision";

export function useTracking(
  { hand, pose }: Detectors,
  video: HTMLVideoElement,
  onFrame: FrameSink,
) {
  const emit = useEffectEvent(onFrame);

  useEffect(() => {
    const session = new AbortController();
    const dev = useDev.getState;
    let body: PoseLandmarks = [];
    let presented = 0;
    let request = 0;

    const hands = sampler(session.signal, hand.detect, ({ frame }, metrics) =>
      emit({ ...frame, poseLandmarks: body }, metrics),
    );
    const poses = sampler(
      session.signal,
      pose.detect,
      ({ poseLandmarks }, metrics) => {
        body = poseLandmarks;
        dev().pushPose(performance.now(), metrics);
      },
    );

    const tick: VideoFrameRequestCallback = (now, { presentedFrames }) => {
      request = video.requestVideoFrameCallback(tick);
      if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return;
      dev().pushPresentedFrames(
        presented ? Math.max(1, presentedFrames - presented) : 1,
        now,
      );
      presented = presentedFrames;
      void hands(video, now);
      void poses(video, now);
    };
    const start = () => {
      request = video.requestVideoFrameCallback(tick);
    };

    dev().resetRates();
    // The first decoded frame can precede playback on a newly attached stream.
    if (!video.paused && video.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA)
      start();
    else
      video.addEventListener("playing", start, {
        once: true,
        signal: session.signal,
      });

    return () => {
      session.abort();
      video.cancelVideoFrameCallback(request);
      dev().resetRates();
      void hand.reset();
      void pose.reset();
    };
  }, [hand, pose, video]);
}
