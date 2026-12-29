import type { ReactNode } from "react";

export function Notice({ children }: { children: ReactNode }) {
  return (
    <div
      aria-live="polite"
      className="pointer-events-none absolute inset-x-0 top-4 z-10 flex justify-center"
    >
      <div className="flex items-center gap-2.5 rounded-full bg-black/65 px-4 py-2.5 text-sm text-white tabular-nums shadow-sm backdrop-blur-md">
        {children}
      </div>
    </div>
  );
}
