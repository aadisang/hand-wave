import { afterEach, describe, expect, test, vi } from "vitest";
import { connect } from "@/lib/inference/socket";
import type { Frame } from "@/types/inference";

describe("inference WebSocket client", () => {
  afterEach(() => {
    FakeWebSocket.instances = [];
    vi.unstubAllGlobals();
  });

  test("an old connection failure cannot close its replacement", async () => {
    vi.stubGlobal("WebSocket", FakeWebSocket);
    const client = connect(vi.fn(), vi.fn());
    const firstSocket = await fakeSocket(0);
    client.close();

    const status = vi.fn();
    const replacement = connect(status, vi.fn());
    const secondSocket = await fakeSocket(1);
    expect(secondSocket).not.toBe(firstSocket);
    secondSocket.open();
    secondSocket.receive({ type: "ready" });

    expect(status).toHaveBeenLastCalledWith("ready");
    expect(secondSocket.readyState).toBe(FakeWebSocket.OPEN);
    replacement.close();
  });

  test("reconnects the same PartySocket after a network close", async () => {
    vi.stubGlobal("WebSocket", FakeWebSocket);
    const status = vi.fn();
    const client = connect(status, vi.fn());
    const firstSocket = await fakeSocket(0);
    firstSocket.open();
    firstSocket.receive({ type: "ready" });

    firstSocket.drop();
    expect(status).toHaveBeenLastCalledWith("connecting");
    const secondSocket = await fakeSocket(1);
    secondSocket.open();
    secondSocket.receive({ type: "ready" });

    expect(status).toHaveBeenLastCalledWith("ready");
    expect(FakeWebSocket.instances).toHaveLength(2);
    client.close();
  });

  test("sends a sign made while the server warms once it is ready", async () => {
    vi.stubGlobal("WebSocket", FakeWebSocket);
    const client = connect(vi.fn(), vi.fn());
    client.send(frame(0));
    client.send(null);

    const socket = await fakeSocket(0);
    socket.open();
    expect(socket.sent).toHaveLength(0);
    socket.receive({ type: "ready" });

    expect(requests(socket)).toEqual([
      { type: "reset", epoch: 0 },
      { type: "frame", frame: frame(0) },
      { type: "frame" },
    ]);
    client.close();
  });

  test("drops a caption that a reset abandoned", async () => {
    vi.stubGlobal("WebSocket", FakeWebSocket);
    const caption = vi.fn();
    const client = connect(vi.fn(), caption);
    const socket = await fakeSocket(0);
    socket.open();
    socket.receive({ type: "ready" });

    client.reset();
    socket.receive({ type: "caption", epoch: 0, committed: false });
    expect(caption).not.toHaveBeenCalled();

    socket.receive({ type: "caption", epoch: 1, committed: false });
    expect(caption).toHaveBeenCalledOnce();
    client.close();
  });
});

class FakeWebSocket extends EventTarget {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSING = 2;
  static readonly CLOSED = 3;
  static instances: FakeWebSocket[] = [];

  readonly sent: string[] = [];
  readyState = FakeWebSocket.CONNECTING;

  constructor(
    readonly url: string,
    readonly protocols?: string | string[],
  ) {
    super();
    FakeWebSocket.instances.push(this);
  }

  open() {
    this.readyState = FakeWebSocket.OPEN;
    this.dispatchEvent(new Event("open"));
  }

  send(data: string) {
    this.sent.push(data);
  }

  receive(data: object) {
    this.dispatchEvent(
      new MessageEvent("message", { data: JSON.stringify(data) }),
    );
  }

  drop() {
    this.readyState = FakeWebSocket.CLOSED;
    this.dispatchEvent(new Event("close"));
  }

  close(_code?: number, _reason?: string) {
    this.readyState = FakeWebSocket.CLOSED;
    this.dispatchEvent(new Event("close"));
  }
}

async function fakeSocket(index: number) {
  while (!FakeWebSocket.instances[index]) {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  return FakeWebSocket.instances[index];
}

function requests(socket: FakeWebSocket) {
  return socket.sent.map((message) => JSON.parse(message) as unknown);
}

function frame(value: number): Frame {
  return Array(162).fill(value) as Frame;
}
