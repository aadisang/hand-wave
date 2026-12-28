import { Select } from "@base-ui/react/select";
import { Check } from "lucide-react";
import type { ReactNode } from "react";

export function SelectItem({
  children,
  value,
}: {
  children: ReactNode;
  value: string;
}) {
  return (
    <Select.Item
      value={value}
      className="grid min-h-8 in-data-[side=none]:min-w-[calc(var(--anchor-width)+0.75rem)] cursor-default grid-cols-[minmax(0,1fr)_1rem] items-center gap-2 rounded-sm py-1 ps-2.5 pe-1.5 text-base outline-none data-disabled:pointer-events-none data-highlighted:bg-accent data-highlighted:text-accent-foreground data-disabled:opacity-64 sm:min-h-7 sm:text-sm"
    >
      <Select.ItemText className="col-start-1 min-w-0">
        {children}
      </Select.ItemText>
      <Select.ItemIndicator className="col-start-2 justify-self-end">
        <Check className="size-4" />
      </Select.ItemIndicator>
    </Select.Item>
  );
}
