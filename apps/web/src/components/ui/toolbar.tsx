"use client";

import { Toolbar as ToolbarPrimitive } from "@base-ui/react/toolbar";
import type { ReactElement } from "react";
import { cn } from "@/lib/utils";
import { surfaceVariants } from "./surface-variants";

export function Toolbar({
  className,
  ...props
}: ToolbarPrimitive.Root.Props): ReactElement {
  return (
    <ToolbarPrimitive.Root
      className={cn(
        surfaceVariants({ padding: "toolbar" }),
        "relative flex gap-2",
        className,
      )}
      data-slot="toolbar"
      {...props}
    />
  );
}
