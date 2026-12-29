import { beforeEach, describe, expect, test, vi } from "vitest";
import { cfg } from "@hand-wave/contract";
import { createStream, stallMs } from "@/lib/inference/stream";
import { usePrediction } from "@/stores/prediction";
import type { Frame, RecognizeIn, RecognizeOut } from "@/types/inference";

const { lost, min: minFrames, stride } = cfg.stream;

const inference = vi.hoisted(() => ({
  prepare: vi.fn<() => Promise<void>>(),
  recognize: vi.fn<(payload: RecognizeIn) => Promise<RecognizeOut>>(),
  resetSession: vi.fn<() => Promise<void>>(),
  reset: vi.fn(),
}));

let clockStepMs = 40;

vi.mock("@/lib/inference/socket", () => ({
  connect: () => ({
    warm: inference.prepare,
    recognize: (payload: RecognizeIn) => inference.recognize(payload),
    reset: inference.resetSession,
    close: inference.reset,
  }),
}));

describe("stream controller", () => {
  beforeEach(() => {
    clockStepMs = 40;
    vi.restoreAllMocks();
    vi.stubGlobal("window", globalThis);
    usePrediction.setState(null);
    inference.recognize.mockReset();
    inference.prepare.mockReset();
    inference.prepare.mockResolvedValue();
    inference.resetSession.mockReset();
    inference.resetSession.mockResolvedValue();
    inference.reset.mockReset();

    let now = 0;
    vi.spyOn(performance, "now").mockImplementation(() => {
      now += clockStepMs;
      return now;
    });
  });

  test("resets server state without closing the transport after a frame stall", () => {
    const controller = createStream();
    clockStepMs = 100;
    controller.accept(frame(0));
    clockStepMs = stallMs + 1;
    controller.accept(frame(0.1));

    expect(inference.resetSession).toHaveBeenCalledOnce();
    expect(inference.reset).not.toHaveBeenCalled();
  });

  test("keeps a sign made while the server warms", async () => {
    const ready = deferred<void>();
    inference.prepare.mockReturnValue(ready.promise);
    inference.recognize.mockImplementation(async (payload) => {
      if (!payload.finalize) await ready.promise;
      return response("cat", Boolean(payload.finalize));
    });

    const controller = createStream();
    for (let index = 0; index < minFrames + stride + 4; index += 1) {
      controller.accept(frame(index * 0.01));
    }
    for (let index = 0; index < lost + 2; index += 1) {
      controller.accept(null);
    }

    expect(inference.recognize).toHaveBeenCalledTimes(1);
    ready.resolve();
    await flushPromises();

    controller.accept(null);
    await flushPromises();

    expect(inference.recognize).toHaveBeenCalledWith(
      expect.objectContaining({ finalize: true }),
    );
  });

  test("builds the same model window from 24 and 60 FPS input", () => {
    inference.recognize.mockResolvedValue(response("cat", false));

    const at24 = firstDecodeAtRate(24);
    inference.recognize.mockClear();
    const at60 = firstDecodeAtRate(60);

    expect(at60).toHaveLength(at24.length);
    for (let index = 0; index < at24.length; index += 1) {
      expect(at60[index]?.[0]).toBeCloseTo(at24[index]?.[0] ?? 0, 3);
    }
  });

  test("preserves a decode response after landmarks disappear", async () => {
    const decode = deferred<RecognizeOut>();
    inference.recognize.mockImplementation((payload) =>
      payload.finalize
        ? Promise.resolve(response("cat", true))
        : decode.promise,
    );

    const controller = createStream();
    for (
      let index = 0;
      inference.recognize.mock.calls.length === 0;
      index += 1
    ) {
      controller.accept(frame(index * 0.01));
      expect(index).toBeLessThan(minFrames + stride + 4);
    }

    for (let index = 0; index < lost + 2; index += 1) {
      controller.accept(null);
    }

    expect(inference.recognize).toHaveBeenCalledTimes(1);
    expect(usePrediction.getState()).toBeNull();

    decode.resolve(response("cat", false));
    await flushPromises();

    expect(usePrediction.getState()?.text).toBe("cat");

    controller.accept(null);
    await flushPromises();

    expect(inference.recognize).toHaveBeenLastCalledWith(
      expect.objectContaining({ finalize: true }),
    );
    expect(usePrediction.getState()?.text).toBe("cat");
  });

  test("does not finalize during a normal short hold", async () => {
    inference.recognize.mockImplementation((payload) =>
      Promise.resolve(response("cat", Boolean(payload.finalize))),
    );

    const controller = createStream();
    for (
      let index = 0;
      inference.recognize.mock.calls.length === 0;
      index += 1
    ) {
      controller.accept(frame(index * 0.01));
      expect(index).toBeLessThan(minFrames + stride + 4);
    }
    await flushPromises();

    const heldFrame = frame(0.24);
    const holdFrames = Math.ceil(cfg.stream.fps * 0.6);
    for (let index = 0; index < holdFrames; index += 1) {
      controller.accept(heldFrame);
    }
    await flushPromises();

    expect(inference.recognize).not.toHaveBeenCalledWith(
      expect.objectContaining({ finalize: true }),
    );
    expect(usePrediction.getState()?.text).toBe("cat");
  });
});

function frame(offset: number): Frame {
  return Array.from(
    { length: 162 },
    (_, index) => Math.round((offset + index * 0.001) * 10_000) / 10_000,
  );
}

function firstDecodeAtRate(frameRate: number) {
  let now = 0;
  const step = 1_000 / frameRate;
  vi.mocked(performance.now).mockImplementation(() => {
    now += step;
    return now;
  });
  const controller = createStream();
  for (let index = 0; inference.recognize.mock.calls.length === 0; index += 1) {
    controller.accept(frame(index / frameRate));
    expect(index).toBeLessThan(frameRate * 2);
  }
  const payload = inference.recognize.mock.calls[0]?.[0];
  controller.dispose();
  return payload?.frames ?? [];
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((innerResolve) => {
    resolve = innerResolve;
  });
  return { promise, resolve };
}

async function flushPromises() {
  await Promise.resolve();
  await Promise.resolve();
  await new Promise((resolve) => setTimeout(resolve, 0));
}

function response(text: string, committed: boolean): RecognizeOut {
  const prediction = {
    label: text,
    confidence: 0.92,
    lm_score: null,
    logit_score: null,
    raw_label: null,
  };
  return {
    state: {
      display: null,
      final_candidate: null,
      selected_text: text,
      selected_streak: 1,
      display_misses: 0,
      counts: [],
    },
    display_prediction: prediction,
    committed,
    trace: {
      prediction: null,
      decode: committed
        ? null
        : {
            buffered_frames: 1,
            input_text: text,
            display_text: text,
            idle_frames: 0,
            motion: 0,
            latency_ms: 1,
          },
      finalize: committed
        ? {
            text,
            confidence: prediction.confidence,
            committed: true,
            endpoint_reason: "landmark-lost",
            segment_frames: minFrames,
          }
        : null,
    },
  };
}
