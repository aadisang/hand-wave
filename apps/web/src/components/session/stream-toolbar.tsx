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
import { domAnimation, LazyMotion, m, useReducedMotion } from "motion/react";
import { useHotkey } from "@tanstack/react-hotkeys";
import { Fragment, memo, useCallback, useState } from "react";
import { Toolbar as BaseToolbar } from "@base-ui/react/toolbar";
import { Tooltip as BaseTooltip } from "@base-ui/react/tooltip";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { Toolbar } from "@/components/ui/toolbar";
import { Divider } from "@/components/ui/divider";
import { Tooltip } from "@/components/ui/tooltip";
import { duration, easeOut } from "@/lib/motion";
import { cn } from "@/lib/utils";
import type { CaptureSession } from "@/types/capture";
import { useDevStore } from "@/stores/dev-store";
import { useLandmarksStore } from "@/stores/landmarks-store";
import { CameraSelect } from "./camera-select";

const repositoryUrl = "https://github.com/aadisang/hand-wave";

const shown = { opacity: 1, transform: "translate3d(0, 0, 0)" };
const hiddenState = { opacity: 0, transform: "translate3d(0, 12px, 0)" };
const reducedMotionShown = { opacity: 1 };
const reducedMotionHidden = { opacity: 0 };

type Props = {
  capture: CaptureSession;
  full: boolean;
  onFull: () => void;
  /** Whether recent stage activity should keep the controls on screen. */
  revealed: boolean;
};

export const StreamToolbar = memo(function StreamToolbar({
  capture,
  full,
  onFull,
  revealed,
}: Props) {
  const devEnabled = useDevStore((s) => s.enabled);
  const toggleDev = useDevStore((s) => s.toggle);
  const drawLandmarks = useLandmarksStore((s) => s.draw);
  const toggleLandmarks = useLandmarksStore((s) => s.toggleDraw);
  const { cameraId, setCameraId, start, state, stop } = capture;
  const startScreen = useCallback(() => start("screen"), [start]);
  const startCamera = useCallback(() => start("camera"), [start]);
  const isCapturing = state.intent !== null;
  const isCamera = state.intent?.kind === "camera";
  const landmarksLabel = drawLandmarks ? "Hide landmarks" : "Show landmarks";
  const devLabel = devEnabled ? "Hide dev panel" : "Show dev panel";
  const fullLabel = full ? "Exit fullscreen" : "Enter fullscreen";

  useHotkey(
    "Space",
    () => {
      if (isCapturing) {
        stop();
      } else {
        startCamera();
      }
    },
    {
      enabled: state.status !== "starting",
      ignoreInputs: true,
      preventDefault: true,
      requireReset: true,
    },
  );
  useHotkey("F", onFull, {
    ignoreInputs: true,
    preventDefault: true,
    requireReset: true,
  });
  useHotkey("D", toggleDev, {
    ignoreInputs: true,
    preventDefault: true,
    requireReset: true,
  });

  const shouldReduceMotion = useReducedMotion();
  const [hover, setHover] = useState(false);
  const [focusWithin, setFocusWithin] = useState(false);
  const [selectOpen, setSelectOpen] = useState(false);

  // Only auto-hide while live — otherwise the start controls are the primary
  // call to action and must stay put.
  const canHide = state.status === "live";
  const visible = !canHide || revealed || hover || focusWithin || selectOpen;

  const motionState = shouldReduceMotion
    ? visible
      ? reducedMotionShown
      : reducedMotionHidden
    : visible
      ? shown
      : hiddenState;
  const transition = shouldReduceMotion
    ? { duration: 0.16, ease: easeOut }
    : { duration: duration.toolbar, ease: easeOut };

  return (
    <div className="pointer-events-none absolute right-0 bottom-4 left-0 z-20 flex justify-center px-3 sm:bottom-5">
      <LazyMotion features={domAnimation}>
        <BaseTooltip.Provider delay={350}>
          <m.div
            animate={motionState}
            className={cn(
              visible ? "pointer-events-auto" : "pointer-events-none",
            )}
            initial={false}
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) {
                setFocusWithin(false);
              }
            }}
            onFocus={(event) => {
              // Keyboard focus keeps the bar visible so it can't hide out from
              // under a tabbing user; a mouse click leaves focus behind but
              // should not pin it open.
              if (
                event.target instanceof HTMLElement &&
                event.target.matches(":focus-visible")
              ) {
                setFocusWithin(true);
              }
            }}
            onPointerEnter={() => setHover(true)}
            onPointerLeave={() => setHover(false)}
            transition={transition}
          >
            <Toolbar
              aria-label="Stream controls"
              className="min-h-control-center w-fit max-w-toolbar-inset flex-nowrap items-center justify-center gap-1 px-1.5 py-1"
            >
              <BaseToolbar.Group className="flex shrink-0 items-center justify-center gap-1">
                {isCapturing ? (
                  <Tooltip key="stop-sharing" label="Stop sharing">
                    <Button
                      aria-label="Stop sharing"
                      onClick={stop}
                      size="icon-sm"
                      variant="destructive"
                    >
                      <CircleStop />
                    </Button>
                  </Tooltip>
                ) : (
                  <Fragment key="start-actions">
                    <Tooltip label="Share screen">
                      <Button
                        aria-label="Share screen"
                        onClick={startScreen}
                        size="sm"
                      >
                        <Share2 />
                        <span className="hidden sm:inline">Share Screen</span>
                      </Button>
                    </Tooltip>
                    <Tooltip label="Start camera">
                      <Button
                        aria-label="Start camera"
                        onClick={startCamera}
                        size="sm"
                        variant="outline"
                      >
                        <Video />
                        <span className="hidden sm:inline">Start Camera</span>
                      </Button>
                    </Tooltip>
                  </Fragment>
                )}
              </BaseToolbar.Group>

              {isCamera && (
                <CameraSelect
                  cameraId={cameraId}
                  onOpenChange={setSelectOpen}
                  setCameraId={setCameraId}
                />
              )}

              <Divider />

              <Tooltip label={landmarksLabel}>
                <Button
                  aria-label={landmarksLabel}
                  aria-pressed={drawLandmarks}
                  onClick={toggleLandmarks}
                  size="icon-sm"
                  variant={drawLandmarks ? "secondary" : "ghost"}
                >
                  {drawLandmarks ? <Eye /> : <EyeOff />}
                </Button>
              </Tooltip>

              <Tooltip label={devLabel}>
                <Button
                  aria-label={devLabel}
                  aria-pressed={devEnabled}
                  onClick={toggleDev}
                  size="icon-sm"
                  variant={devEnabled ? "secondary" : "ghost"}
                >
                  <Bug />
                </Button>
              </Tooltip>

              <Tooltip label="Star on GitHub">
                <ButtonLink
                  aria-label="Star hand-wave on GitHub"
                  className="max-sm:hidden"
                  href={repositoryUrl}
                  rel="noreferrer"
                  size="icon-sm"
                  target="_blank"
                  variant="ghost"
                >
                  <Star />
                </ButtonLink>
              </Tooltip>

              <Tooltip label={fullLabel}>
                <Button
                  aria-label={fullLabel}
                  onClick={onFull}
                  size="icon-sm"
                  variant="ghost"
                >
                  {full ? <Minimize /> : <Maximize />}
                </Button>
              </Tooltip>
            </Toolbar>
          </m.div>
        </BaseTooltip.Provider>
      </LazyMotion>
    </div>
  );
});
