import { Toolbar as BaseToolbar } from "@base-ui/react/toolbar";
import { Tooltip as BaseTooltip } from "@base-ui/react/tooltip";
import { useHotkey } from "@tanstack/react-hotkeys";
import {
  Bug,
  CircleStop,
  Eye,
  EyeOff,
  Maximize,
  Minimize,
  Share2,
  Star,
  Video,
} from "lucide-react";
import dynamic from "next/dynamic";
import { useState } from "react";
import { track } from "@/analytics/track";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { Divider } from "@/components/ui/divider";
import { IconButton } from "@/components/ui/icon-button";
import { Toolbar } from "@/components/ui/toolbar";
import { Tooltip } from "@/components/ui/tooltip";
import { site } from "@/config/site";
import { useDev } from "@/stores/dev";
import { useDraw } from "@/stores/draw";
import type { Capture } from "@/types/capture";
import { Dock } from "./dock";

const CameraSelect = dynamic(() =>
  import("./camera-select").then((module) => module.CameraSelect),
);

type Props = {
  capture: Capture;
  full: boolean;
  onFull: () => void;
  onPrepare: () => void;
  /** Recent stage activity. */
  revealed: boolean;
};

const hotkey = { ignoreInputs: true, preventDefault: true, requireReset: true };

export function Controls({
  capture,
  full,
  onFull,
  onPrepare,
  revealed,
}: Props) {
  const { source, stream, starting, cameraId, start, stop, pick } = capture;
  const dev = useDev((s) => s.enabled);
  const toggleDev = () => {
    useDev.getState().toggle();
    track({ event: "dev_panel_toggled", enabled: useDev.getState().enabled });
  };
  const { draw, toggle: toggleDraw } = useDraw();
  const [picking, setPicking] = useState(false);

  useHotkey("Space", () => (source ? stop() : start("camera")), {
    ...hotkey,
    enabled: !starting,
  });
  useHotkey("F", onFull, hotkey);
  useHotkey("D", toggleDev, hotkey);

  return (
    // The start buttons are the primary action, so the dock hides only while live.
    <Dock pinned={!stream || revealed || picking}>
      <BaseTooltip.Provider delay={350}>
        <Toolbar
          aria-label="Stream controls"
          className="min-h-control-center w-fit max-w-toolbar-inset flex-nowrap items-center justify-center gap-1 px-1.5 py-1"
        >
          <BaseToolbar.Group
            className="flex shrink-0 items-center justify-center gap-1"
            onFocus={onPrepare}
            onPointerEnter={onPrepare}
          >
            {source ? (
              <IconButton
                label="Stop sharing"
                onClick={stop}
                variant="destructive"
              >
                <CircleStop />
              </IconButton>
            ) : (
              <>
                <Tooltip label="Share screen">
                  <Button
                    aria-label="Share screen"
                    onClick={() => start("screen")}
                  >
                    <Share2 />
                    <span className="hidden sm:inline">Share Screen</span>
                  </Button>
                </Tooltip>
                <Tooltip label="Start camera">
                  <Button
                    aria-label="Start camera"
                    onClick={() => start("camera")}
                    variant="outline"
                  >
                    <Video />
                    <span className="hidden sm:inline">Start Camera</span>
                  </Button>
                </Tooltip>
              </>
            )}
          </BaseToolbar.Group>
          {source === "camera" && (
            <>
              <Divider />
              <CameraSelect
                cameraId={cameraId}
                onOpenChange={setPicking}
                onPick={pick}
              />
            </>
          )}
          <Divider />
          <IconButton
            label={draw ? "Hide landmarks" : "Show landmarks"}
            onClick={() => {
              toggleDraw();
              track({ event: "landmarks_toggled", enabled: !draw });
            }}
            pressed={draw}
          >
            {draw ? <Eye /> : <EyeOff />}
          </IconButton>
          <IconButton
            label={dev ? "Hide dev panel" : "Show dev panel"}
            onClick={toggleDev}
            pressed={dev}
          >
            <Bug />
          </IconButton>
          <Tooltip label="Star on GitHub">
            <ButtonLink
              aria-label="Star hand-wave on GitHub"
              className="max-sm:hidden"
              href={site.repo}
              onClick={() =>
                track({ event: "outbound_clicked", destination: "github" })
              }
              rel="noreferrer"
              size="icon-sm"
              target="_blank"
              variant="ghost"
            >
              <Star />
            </ButtonLink>
          </Tooltip>
          <IconButton
            label={full ? "Exit fullscreen" : "Enter fullscreen"}
            onClick={onFull}
          >
            {full ? <Minimize /> : <Maximize />}
          </IconButton>
        </Toolbar>
      </BaseTooltip.Provider>
    </Dock>
  );
}
