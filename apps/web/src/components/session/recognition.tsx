import { useQueries, useQuery } from "@tanstack/react-query";
import { domAnimation, LazyMotion } from "motion/react";
import { useInfer } from "@/hooks/use-infer";
import { warmup } from "@/queries/inference";
import { vision } from "@/queries/vision";
import type { Capture } from "@/types/capture";
import { Caption } from "./caption";
import { Preview } from "./preview";
import { Status } from "./status";

export default function Recognition({
  source,
  stream,
}: Pick<Capture, "source" | "stream">) {
  useQuery(warmup);
  const tracking = useQueries(vision);
  const accept = useInfer(stream !== null);
  if (!source) return null;

  return (
    <>
      <Preview
        onFrame={accept}
        source={source}
        stream={stream}
        tracking={tracking}
      />
      {stream && (
        <LazyMotion features={domAnimation}>
          <Status tracking={tracking} />
          <Caption />
        </LazyMotion>
      )}
    </>
  );
}
