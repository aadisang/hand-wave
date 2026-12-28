import type { VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";
import { buttonVariants } from "./button-variants";

type Props = ComponentProps<"a"> & VariantProps<typeof buttonVariants>;

export function ButtonLink({
  children,
  className,
  variant,
  size,
  ...props
}: Props) {
  return (
    <a
      data-slot="button-link"
      className={cn(buttonVariants({ className, size, variant }))}
      {...props}
    >
      {children}
    </a>
  );
}
