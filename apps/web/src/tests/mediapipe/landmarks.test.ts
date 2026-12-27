import { describe, expect, it } from "vitest";
import { createActiveHandSelector } from "@/lib/mediapipe/landmarks";
import type { HandFrame } from "@/types/landmarks";

describe("createActiveHandSelector", () => {
  it("keeps one hand after that hand starts the phrase", () => {
    const selector = createActiveHandSelector();

    selector.select(
      handFrame({
        rightHandLandmarks: [handAt(0.7, 0.4)],
        leftHandLandmarks: [handAt(0.2, 0.4)],
        poseLandmarks: [pose()],
      }),
    );
    expect(
      selector.select(
        handFrame({
          rightHandLandmarks: [handAt(0.74, 0.4)],
          leftHandLandmarks: [handAt(0.2, 0.4)],
          poseLandmarks: [pose()],
        }),
      ),
    ).toBe("Right");

    expect(
      selector.select(
        handFrame({
          rightHandLandmarks: [handAt(0.75, 0.4)],
          leftHandLandmarks: [handAt(0.35, 0.4)],
          poseLandmarks: [pose()],
        }),
      ),
    ).toBe("Right");
  });
});

function handFrame(frame: HandFrame) {
  return frame;
}

function pose() {
  return Array.from({ length: 33 }, (_, index) => {
    if (index === 0) return point(0.5, 0.2, 0, 0.1);
    if (index === 11) return point(0.35, 0.45, 0, 0.1);
    if (index === 12) return point(0.65, 0.45, 0, 0.1);
    return point(0.5, 0.6, 0, 0.1);
  });
}

function handAt(x: number, y: number) {
  return Array.from({ length: 21 }, (_, index) => ({
    x: x + index * 0.001,
    y,
    z: 0,
    visibility: 1,
  }));
}

function point(x: number, y: number, z = 0, visibility = 1) {
  return { x, y, z, visibility };
}
