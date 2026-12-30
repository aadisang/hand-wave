import { useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

type Props = {
  /** Keeps the dock on screen. Hover and keyboard focus also keep it there. */
  pinned: boolean;
  children: ReactNode;
};

export function Dock({ pinned, children }: Props) {
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const visible = pinned || hover || focus;

  return (
    <div className="pointer-events-none absolute right-0 bottom-4 left-0 z-20 flex justify-center px-3 sm:bottom-5">
      <div
        className={cn(
          "transition-[opacity,translate] duration-240 ease-[var(--ease-out)] motion-reduce:duration-160",
          visible
            ? "pointer-events-auto"
            : "opacity-0 motion-safe:translate-y-3",
        )}
        onBlur={(event) =>
          setFocus(event.currentTarget.contains(event.relatedTarget))
        }
        // A mouse click leaves focus behind but must not hold the dock open.
        onFocus={(event) => setFocus(event.target.matches(":focus-visible"))}
        onPointerEnter={() => setHover(true)}
        onPointerLeave={() => setHover(false)}
      >
        {children}
      </div>
    </div>
  );
}
