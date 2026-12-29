import { AnimatePresence, m, useReducedMotion } from "motion/react";
import { surfaceVariants } from "@/components/ui/surface-variants";
import { duration, easeOut, fade, rise } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { usePrediction } from "@/stores/prediction";

const float = rise(6);
const transition = { duration: duration.overlay, ease: easeOut };

export function Caption() {
  const prediction = usePrediction();
  const still = useReducedMotion();

  return (
    <div className="pointer-events-none absolute right-0 bottom-16 left-0 z-20 flex justify-center px-4 sm:bottom-20 sm:px-8">
      <AnimatePresence initial={false}>
        {prediction && (
          <m.p
            animate="shown"
            aria-hidden="true"
            className={cn(
              surfaceVariants(),
              "max-w-[40rem] px-5 py-3 text-center text-[clamp(1.25rem,3.2vw,2rem)] font-semibold leading-tight tracking-[-0.02em] text-balance text-white",
            )}
            exit="hidden"
            initial="hidden"
            transition={transition}
            variants={still ? fade : float}
          >
            {prediction.text}
          </m.p>
        )}
      </AnimatePresence>
      <span aria-atomic="true" aria-live="polite" className="sr-only">
        {prediction?.committed && prediction.text}
      </span>
    </div>
  );
}
