import { m, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";
import { usePrediction } from "@/stores/prediction";

const pulse = { opacity: [0.4, 0.85, 0.4] };
const dim = { opacity: 0.6 };
const solid = { opacity: 1 };
const loop = { duration: 1.6, ease: "easeInOut", repeat: Infinity } as const;
const settle = { duration: 0.2 };

export function StatusDot() {
  const committed = usePrediction((s) => s?.committed);
  const steady = useReducedMotion() || committed;

  return (
    <div className="pointer-events-none absolute top-4 right-4 z-20 flex h-2 items-center">
      <m.span
        animate={committed ? solid : steady ? dim : pulse}
        aria-hidden
        className={cn(
          "block size-1.5 rounded-full",
          committed ? "bg-white/90" : "bg-white/60",
        )}
        transition={steady ? settle : loop}
      />
    </div>
  );
}
