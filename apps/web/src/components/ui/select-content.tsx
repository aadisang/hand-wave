import { Select } from "@base-ui/react/select";
import { ChevronDownIcon, ChevronUpIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const arrow =
  "z-50 flex h-6 w-full cursor-default items-center justify-center before:pointer-events-none before:absolute before:inset-x-px before:h-[200%] before:from-50% before:from-popover";

export function SelectContent({ children }: { children: ReactNode }) {
  return (
    <Select.Portal>
      <Select.Positioner
        align="start"
        alignItemWithTrigger
        side="bottom"
        sideOffset={4}
        className="z-50 select-none"
      >
        <Select.Popup className="origin-(--transform-origin) text-foreground outline-none transition-[opacity,scale] duration-150 ease-[var(--ease-out)] data-[ending-style]:scale-95 data-[starting-style]:scale-95 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0 motion-reduce:transition-none">
          <Select.ScrollUpArrow
            className={cn(
              arrow,
              "top-0 before:top-px before:rounded-t-[calc(var(--radius-lg)-1px)] before:bg-linear-to-b",
            )}
          >
            <ChevronUpIcon className="relative size-4.5 sm:size-4" />
          </Select.ScrollUpArrow>
          <div className="relative h-full min-w-(--anchor-width) rounded-lg border bg-popover not-dark:bg-clip-padding shadow-lg/5 before:pointer-events-none before:absolute before:inset-0 before:rounded-[calc(var(--radius-lg)-1px)] before:shadow-[0_1px_--theme(--color-black/4%)] dark:before:shadow-[0_-1px_--theme(--color-white/6%)]">
            <Select.List className="max-h-(--available-height) overflow-y-auto p-0.5">
              {children}
            </Select.List>
          </div>
          <Select.ScrollDownArrow
            className={cn(
              arrow,
              "bottom-0 before:bottom-px before:rounded-b-[calc(var(--radius-lg)-1px)] before:bg-linear-to-t",
            )}
          >
            <ChevronDownIcon className="relative size-4.5 sm:size-4" />
          </Select.ScrollDownArrow>
        </Select.Popup>
      </Select.Positioner>
    </Select.Portal>
  );
}
