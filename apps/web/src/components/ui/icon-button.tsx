import type { ComponentProps } from "react";
import { Button } from "./button";
import { Tooltip } from "./tooltip";

type Props = ComponentProps<typeof Button> & {
  label: string;
  pressed?: boolean;
};

export function IconButton({ label, pressed, ...props }: Props) {
  return (
    <Tooltip label={label}>
      <Button
        aria-label={label}
        aria-pressed={pressed}
        size="icon-sm"
        variant={pressed ? "secondary" : "ghost"}
        {...props}
      />
    </Tooltip>
  );
}
