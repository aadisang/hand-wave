import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import type { Source } from "@/types/capture";
import type { Frame } from "@/types/inference";
import type { Tracking } from "@/types/vision";
import { Landmarks } from "./landmarks";

type Props = {
  source: Source;
  stream: MediaStream | null;
  tracking: Tracking;
  onFrame: (frame: Frame | null) => void;
};

export function Preview({ source, stream, tracking, onFrame }: Props) {
  const [video, setVideo] = useState<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (video) video.srcObject = stream;
  }, [video, stream]);

  return (
    <>
      <video
        ref={setVideo}
        aria-label={source === "camera" ? "Camera preview" : "Screen preview"}
        autoPlay
        className={cn(
          "h-full w-full bg-stage",
          source === "camera" ? "object-cover" : "object-contain",
        )}
        muted
        playsInline
      />
      {video && stream && tracking.status === "ready" && (
        <Landmarks
          key={stream.id}
          detectors={tracking.detectors}
          onFrame={onFrame}
          source={source}
          video={video}
        />
      )}
    </>
  );
}
