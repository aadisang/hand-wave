import { Tooltip as Base } from "@base-ui/react/tooltip";
import type { ReactElement } from "react";

type Props = { label: string; children: ReactElement };

export function Tooltip({ label, children }: Props) {
  return (
    <Base.Root>
      <Base.Trigger render={children} />
      <Base.Portal>
        <Base.Positioner
          side="top"
          sideOffset={8}
          collisionPadding={8}
          className="z-50"
        >
          <Base.Popup className="max-w-64 origin-(--transform-origin) rounded-md border bg-popover px-2 py-1 text-xs font-medium text-popover-foreground shadow-lg/5 outline-none transition-[opacity,scale] duration-125 ease-[var(--ease-out)] data-[ending-style]:scale-95 data-[starting-style]:scale-95 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0 data-[instant]:transition-none motion-reduce:transition-none">
            {label}
          </Base.Popup>
        </Base.Positioner>
      </Base.Portal>
    </Base.Root>
  );
}
