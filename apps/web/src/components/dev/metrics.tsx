import { useDev } from "@/stores/dev";
import { Row } from "./row";

type Props = {
  trackFps: number | null;
};

const ms = (value: number) => `${value.toFixed(1)} ms`;

export function Metrics({ trackFps }: Props) {
  const hand = useDev((s) => s.hand);
  const pose = useDev((s) => s.pose);
  const presentedFps = useDev((s) => s.presentedFps);

  return (
    <>
      <Row label="Track FPS" value={trackFps?.toFixed(1) ?? "-"} />
      <Row label="Presented FPS" value={presentedFps.toFixed(1)} />
      <Row label="Hand FPS" value={hand.fps.toFixed(1)} />
      <Row label="Pose FPS" value={pose.fps.toFixed(1)} />
      <Row label="Hand round trip" value={ms(hand.tripMs)} />
      <Row label="Hand inference" value={ms(hand.inferMs)} />
      <Row label="Pose round trip" value={ms(pose.tripMs)} />
      <Row label="Pose inference" value={ms(pose.inferMs)} />
    </>
  );
}
