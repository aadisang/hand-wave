import { m, useReducedMotion } from "motion/react";
import { useState, type ReactNode } from "react";
import { duration, easeOut, fade, rise } from "@/lib/motion";
import { cn } from "@/lib/utils";

type Props = {
  /** Keeps the dock on screen. Hover and keyboard focus also keep it there. */
  pinned: boolean;
  children: ReactNode;
};

const lift = rise(12);
const glide = { duration: duration.toolbar, ease: easeOut };
const quick = { duration: 0.16, ease: easeOut };

export function Dock({ pinned, children }: Props) {
  const still = useReducedMotion();
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const visible = pinned || hover || focus;

  return (
    <div className="pointer-events-none absolute right-0 bottom-4 left-0 z-20 flex justify-center px-3 sm:bottom-5">
      <m.div
        animate={visible ? "shown" : "hidden"}
        className={cn(visible && "pointer-events-auto")}
        initial={false}
        onBlur={(event) =>
          setFocus(event.currentTarget.contains(event.relatedTarget))
        }
        // A mouse click leaves focus behind but must not hold the dock open.
        onFocus={(event) => setFocus(event.target.matches(":focus-visible"))}
        onPointerEnter={() => setHover(true)}
        onPointerLeave={() => setHover(false)}
        transition={still ? quick : glide}
        variants={still ? fade : lift}
      >
        {children}
      </m.div>
    </div>
  );
}
