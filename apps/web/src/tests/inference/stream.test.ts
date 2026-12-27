import { afterEach, expect, test, vi } from "vitest";
import { createStreamCtrl } from "@/lib/inference/stream";
import { streamTiming } from "@/lib/inference/stream-gate";
import type { Frame, RecognizeIn, RecognizeOut } from "@/types/inference";

const inference = vi.hoisted(() => ({
  clearInferenceSession: vi.fn(async () => {}),
  closeInferenceStream: vi.fn(),
  recognizeFrames: vi.fn<(payload: RecognizeIn) => Promise<RecognizeOut>>(),
}));

vi.mock("@/lib/inference/client", () => inference);

afterEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

test("resets server state without closing the transport after a frame stall", () => {
  const clock = vi.spyOn(performance, "now").mockReturnValue(100);
  const controller = createStreamCtrl();
  controller.accept(frame(0));
  clock.mockReturnValue(101 + streamTiming().stallMs);
  controller.accept(frame(0.1));

  expect(inference.clearInferenceSession).toHaveBeenCalledOnce();
  expect(inference.closeInferenceStream).not.toHaveBeenCalled();
});

test("builds the same model window from 24 and 60 FPS input", () => {
  const at24 = firstDecodeAtRate(24);
  const at60 = firstDecodeAtRate(60);
  expect(at60).toHaveLength(at24.length);
  for (let index = 0; index < at24.length; index += 1) {
    expect(at60[index]?.[0]).toBeCloseTo(at24[index]?.[0] ?? 0, 3);
  }
});

function frame(offset: number): Frame {
  return Array.from(
    { length: 162 },
    (_, index) => Math.round((offset + index * 0.001) * 10_000) / 10_000,
  );
}

function firstDecodeAtRate(frameRate: number) {
  const clock = vi.spyOn(performance, "now");
  inference.recognizeFrames.mockClear();
  // Inspect the outgoing window before the first response arrives.
  inference.recognizeFrames.mockReturnValue(
    new Promise<RecognizeOut>(() => {}),
  );
  const controller = createStreamCtrl();
  for (let index = 0; index < frameRate * 2; index += 1) {
    clock.mockReturnValue(((index + 1) * 1000) / frameRate);
    controller.accept(frame(index / frameRate));
    if (inference.recognizeFrames.mock.calls.length) break;
  }
  controller.dispose();
  const frames = inference.recognizeFrames.mock.calls[0]?.[0].frames;
  if (!frames?.length) throw new Error(`No decode at ${frameRate} FPS`);
  return frames;
}
