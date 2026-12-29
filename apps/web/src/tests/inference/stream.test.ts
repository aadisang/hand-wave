import { beforeEach, describe, expect, test, vi } from "vitest";
import { cfg } from "@hand-wave/contract";
import { createStream, stallMs } from "@/lib/inference/stream";
import type { Frame, Tick } from "@/types/inference";

const socket = vi.hoisted(() => ({
  send: vi.fn<(tick: Tick) => void>(),
  reset: vi.fn(),
  close: vi.fn(),
}));
const sink = { status: vi.fn(), show: vi.fn(), record: vi.fn() };

vi.mock("@/lib/inference/socket", () => ({ connect: () => socket }));

describe("stream", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
  });

  test("resets server state without closing the transport after a frame stall", () => {
    const clock = vi.spyOn(performance, "now");
    const stream = createStream(sink);
    clock.mockReturnValue(100);
    stream.accept(frame(0));
    clock.mockReturnValue(100 + stallMs + 1);
    stream.accept(frame(0.1));

    expect(socket.reset).toHaveBeenCalledOnce();
    expect(socket.close).not.toHaveBeenCalled();
  });

  test("builds the same model window from 24 and 60 FPS input", () => {
    const at24 = ticksAtRate(24);
    const at60 = ticksAtRate(60);

    expect(at24.length).toBeGreaterThan(cfg.stream.min);
    expect(at60).toHaveLength(at24.length);
    for (const [index, tick] of at24.entries()) {
      expect(at60[index]?.[0]).toBeCloseTo(tick?.[0] ?? 0, 3);
    }
  });
});

/** One second of a hand that moves at a constant speed. */
function ticksAtRate(frameRate: number) {
  const clock = vi.spyOn(performance, "now");
  const stream = createStream(sink);
  socket.send.mockClear();
  for (let index = 0; index <= frameRate; index += 1) {
    const seconds = index / frameRate;
    clock.mockReturnValue(1_000 * seconds);
    stream.accept(frame(seconds));
  }
  return socket.send.mock.calls.map(([tick]) => tick);
}

function frame(offset: number): Frame {
  return Array.from({ length: 162 }, () => offset);
}
