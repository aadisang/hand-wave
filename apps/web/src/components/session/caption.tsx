import { AnimatePresence, m, useReducedMotion } from "motion/react";
import { surfaceVariants } from "@/components/ui/surface-variants";
import { cn } from "@/lib/utils";
import { usePrediction } from "@/stores/prediction";

const fade = { hidden: { opacity: 0 }, shown: { opacity: 1 } };
const rise = {
  hidden: { opacity: 0, transform: "translateY(6px)" },
  shown: { opacity: 1, transform: "translateY(0)" },
};
const transition = { duration: 0.18, ease: [0.23, 1, 0.32, 1] } as const;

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
            variants={still ? fade : rise}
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
