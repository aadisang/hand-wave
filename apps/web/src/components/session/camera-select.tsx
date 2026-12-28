import { useMediaDevices } from "@reactuses/core";
import { memo } from "react";
import { Select } from "@base-ui/react/select";
import { ChevronsUpDownIcon } from "lucide-react";
import { SelectContent } from "@/components/ui/select-content";
import { SelectItem } from "@/components/ui/select-item";
import { Tooltip } from "@/components/ui/tooltip";
import { Divider } from "@/components/ui/divider";

type Props = {
  cameraId: string | null;
  onOpenChange?: (open: boolean) => void;
  setCameraId: (cameraId: string | null) => void;
};

const cleanLabel = (label: string) =>
  label.replace(/\s*\([0-9a-f]{4}:[0-9a-f]{4}\)\s*$/i, "").trim();

const labelFor = (device: Pick<MediaDeviceInfo, "label">, index: number) =>
  cleanLabel(device.label) || `Camera ${index + 1}`;

const triggerLabelFor = (label: string) =>
  label.replace(/\s+(?:virtual\s+camera|web\s+camera|webcam|camera)$/i, "") ||
  label;

const triggerWidth = "clamp(7rem, 24vw, 10rem)";
export const CameraSelect = memo(function CameraSelect({
  cameraId,
  onOpenChange,
  setCameraId,
}: Props) {
  const [{ devices }] = useMediaDevices();
  const cameras = devices.filter((device) => device.kind === "videoinput");
  const selectedIndex = cameras.findIndex((d) => d.deviceId === cameraId);
  const selectedLabel =
    selectedIndex === -1
      ? "Select camera"
      : labelFor(cameras[selectedIndex], selectedIndex);

  if (cameras.length < 2) {
    return (
      <>
        <Divider />
        <div
          aria-disabled="true"
          className="inline-flex min-h-8 shrink-0 items-center justify-between truncate rounded-lg border border-input bg-overlay px-2.5 text-sm text-muted-foreground shadow-xs/5"
          style={{ width: triggerWidth }}
        >
          {cameras[0] ? triggerLabelFor(labelFor(cameras[0], 0)) : "Camera"}
        </div>
      </>
    );
  }

  return (
    <>
      <Divider />
      <Select.Root
        onOpenChange={onOpenChange}
        onValueChange={setCameraId}
        value={cameraId}
      >
        <Tooltip label={selectedLabel}>
          <Select.Trigger
            className="inline-flex min-h-8 min-w-0 select-none items-center justify-between gap-1.5 rounded-lg border border-input bg-overlay px-2.5 text-left text-sm text-foreground shadow-xs/5 outline-none transition-[background-color,border-color,color,box-shadow] duration-150 ease-[var(--ease-out)] focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/24 motion-reduce:transition-none"
            style={{ width: triggerWidth }}
          >
            <Select.Value
              className="flex-1 truncate data-placeholder:text-muted-foreground"
              placeholder="Select camera"
            >
              {selectedIndex < 0
                ? selectedLabel
                : triggerLabelFor(selectedLabel)}
            </Select.Value>
            <Select.Icon>
              <ChevronsUpDownIcon className="-me-1 size-4 opacity-80" />
            </Select.Icon>
          </Select.Trigger>
        </Tooltip>
        <SelectContent>
          {cameras.map((device, index) => (
            <SelectItem key={device.deviceId} value={device.deviceId}>
              {labelFor(device, index)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select.Root>
    </>
  );
});
