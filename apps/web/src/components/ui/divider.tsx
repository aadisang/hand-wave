import { Toolbar } from "@base-ui/react/toolbar";

export function Divider() {
  return (
    <Toolbar.Separator
      orientation="vertical"
      className="my-1.5 w-px shrink-0 self-stretch bg-border"
    />
  );
}
