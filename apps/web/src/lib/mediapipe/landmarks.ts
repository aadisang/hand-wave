import type { NormalizedLandmark } from "@mediapipe/tasks-vision";
import type {
  ActiveHandSelector,
  HandFrame,
  Hands,
  HandSide,
  ModelInput,
} from "@/types/landmarks";

const handCount = 21;
const poseCount = 33;
const anchors = [0, 11, 12];
const min = -0.15;
const max = 1.15;
const switchMargin = 0.012;
const minSwitchMotion = 0.015;

export function toInput(
  frame: HandFrame,
  selected?: HandSide | null,
): ModelInput | null {
  const hands = handsOf(frame);
  const pose = frame.poseLandmarks[0];
  const side =
    selected && hands[selected]
      ? selected
      : hands.Right
        ? "Right"
        : hands.Left
          ? "Left"
          : null;
  const hand = side && hands[side];
  if (!hand || !pose) return null;

  // Left hands are mirrored into the model's canonical space; the returned
  // frame keeps the source hand for drawing.
  const source = [...hand, ...pose];
  const points = side === "Left" ? source.map(mirror) : source;
  if (
    hand.length !== handCount ||
    pose.length !== poseCount ||
    !hand.every(finite) ||
    !anchors.every((index) => inFrame(points[handCount + index]))
  )
    return null;

  return {
    features: points.flatMap(({ x, y, z }) => [x, y, z]),
    frame: {
      rightHandLandmarks: side === "Right" ? [hand] : [],
      leftHandLandmarks: side === "Left" ? [hand] : [],
      poseLandmarks: [pose],
    },
  };
}

export function createHandSelector(): ActiveHandSelector {
  let active: HandSide | null = null;
  let locked = false;
  let previous: Hands = {};

  function choose({ Right, Left }: Hands): HandSide | null {
    if (!Right || !Left) return Right ? "Right" : Left ? "Left" : null;

    const moved = {
      Right: motion(previous.Right, Right),
      Left: motion(previous.Left, Left),
    };
    if (!active) {
      if (Math.abs(moved.Left - moved.Right) > switchMargin)
        return moved.Left > moved.Right ? "Left" : "Right";
      return span(Left) > span(Right) ? "Left" : "Right";
    }

    const other = active === "Right" ? "Left" : "Right";
    const switches =
      !locked &&
      moved[other] > minSwitchMotion &&
      moved[other] > moved[active] + switchMargin;
    return switches ? other : active;
  }

  return {
    select(frame) {
      const hands = handsOf(frame);
      const side = choose(hands);
      // Once the chosen hand moves it keeps the phrase until it leaves.
      if (side && motion(previous[side], hands[side]) > minSwitchMotion)
        locked = true;
      if (!side || (active && !hands[active])) locked = false;
      active = side;
      previous = hands;
      return side;
    },
  };
}

function handsOf(frame: HandFrame): Hands {
  return {
    Right: frame.rightHandLandmarks[0],
    Left: frame.leftHandLandmarks[0],
  };
}

function motion(from?: NormalizedLandmark[], to?: NormalizedLandmark[]) {
  if (!from || !to || from.length !== to.length) return 0;
  const total = to.reduce((sum, b, index) => {
    const a = from[index];
    return sum + Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
  }, 0);
  return total / to.length;
}

function span(points: NormalizedLandmark[]) {
  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  return Math.hypot(
    Math.max(...xs) - Math.min(...xs),
    Math.max(...ys) - Math.min(...ys),
  );
}

function mirror(point: NormalizedLandmark) {
  return { ...point, x: 1 - point.x };
}

function finite({ x, y, z }: NormalizedLandmark) {
  return [x, y, z].every(Number.isFinite);
}

function inFrame(point: NormalizedLandmark) {
  return (
    finite(point) &&
    point.x >= min &&
    point.x <= max &&
    point.y >= min &&
    point.y <= max
  );
}
