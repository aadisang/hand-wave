import { Select } from "@base-ui/react/select";
import { useMediaDevices } from "@reactuses/core";
import { ChevronsUpDownIcon } from "lucide-react";
import { SelectContent } from "@/components/ui/select-content";
import { SelectItem } from "@/components/ui/select-item";
import { Tooltip } from "@/components/ui/tooltip";

type Props = {
  cameraId: string | null;
  onOpenChange: (open: boolean) => void;
  onPick: (cameraId: string | null) => void;
};

const width = { width: "clamp(7rem, 24vw, 10rem)" };
const usbId = /\s*\([0-9a-f]{4}:[0-9a-f]{4}\)\s*$/i;
const suffix = /\s+(?:virtual\s+camera|web\s+camera|webcam|camera)$/i;
const brief = (label: string) => label.replace(suffix, "") || label;

export function CameraSelect({ cameraId, onOpenChange, onPick }: Props) {
  const [{ devices }] = useMediaDevices();
  const cameras = devices
    .filter((device) => device.kind === "videoinput")
    .map(({ deviceId, label }, index) => ({
      id: deviceId,
      label: label.replace(usbId, "").trim() || `Camera ${index + 1}`,
    }));
  const selected = cameras.find((camera) => camera.id === cameraId)?.label;

  if (cameras.length < 2)
    return (
      <div
        aria-disabled="true"
        className="inline-flex min-h-8 shrink-0 items-center justify-between truncate rounded-lg border border-input bg-overlay px-2.5 text-sm text-muted-foreground shadow-xs/5"
        style={width}
      >
        {cameras[0] ? brief(cameras[0].label) : "Camera"}
      </div>
    );

  return (
    <Select.Root
      onOpenChange={onOpenChange}
      onValueChange={onPick}
      value={cameraId}
    >
      <Tooltip label={selected ?? "Select camera"}>
        <Select.Trigger
          className="inline-flex min-h-8 min-w-0 select-none items-center justify-between gap-1.5 rounded-lg border border-input bg-overlay px-2.5 text-left text-sm text-foreground shadow-xs/5 outline-none transition-[background-color,border-color,color,box-shadow] duration-150 ease-[var(--ease-out)] focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/24 motion-reduce:transition-none"
          style={width}
        >
          <Select.Value
            className="flex-1 truncate data-placeholder:text-muted-foreground"
            placeholder="Select camera"
          >
            {selected ? brief(selected) : "Select camera"}
          </Select.Value>
          <Select.Icon>
            <ChevronsUpDownIcon className="-me-1 size-4 opacity-80" />
          </Select.Icon>
        </Select.Trigger>
      </Tooltip>
      <SelectContent>
        {cameras.map((camera) => (
          <SelectItem key={camera.id} value={camera.id}>
            {camera.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select.Root>
  );
}
