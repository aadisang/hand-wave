import { cfg } from "@hand-wave/contract";
import { WebSocket as PartySocket } from "partysocket";
import * as z from "zod";
import { env } from "@/config/env";
import { round } from "@/lib/inference/frames";
import type {
  Caption,
  Connection,
  Message,
  Request,
  Tick,
} from "@/types/inference";

const retryCode = 4000;
const openMs = 120_000;

const schema: z.ZodType<Message> = z.discriminatedUnion("type", [
  z.object({ type: z.literal("ready") }),
  z.object({ type: z.literal("error"), detail: z.string() }),
  z.looseObject({ type: z.literal("caption") }).pipe(z.custom<Caption>()),
]);

/** A reconnecting socket that streams ticks out and captions back. */
export function connect(
  status: (connection: Connection) => void,
  caption: (caption: Caption) => void,
) {
  const url = new URL("/v1/stream", env.NEXT_PUBLIC_INFERENCE_URL);
  url.protocol = url.protocol.replace("http", "ws");
  const socket = new PartySocket(url.href, ["handwave.v2"], {
    connectionTimeout: openMs,
    minReconnectionDelay: 500,
    maxReconnectionDelay: 5_000,
    reconnectionDelayGrowFactor: 1.5,
    minUptime: 2_000,
    maxEnqueuedMessages: 0,
  });

  // A reset starts a new epoch. Captions from an older one are stale.
  let epoch = 0;
  // Ticks made before the server is ready. Null once it is.
  let waiting: Tick[] | null = [];

  const post = (request: Request) => socket.send(JSON.stringify(request));
  const tick = (frame: Tick) =>
    post(frame ? { type: "frame", frame: round(frame) } : { type: "frame" });

  const receive = (message: Message) => {
    if (message.type === "caption") {
      if (message.epoch === epoch) caption(message);
    } else if (message.type === "error") {
      console.error("Recognition failed", message.detail);
    } else {
      // A new connection has a new server session.
      post({ type: "reset", epoch });
      waiting?.forEach(tick);
      waiting = null;
      status("ready");
    }
  };

  const drop = (next: Connection) => {
    waiting ??= [];
    status(next);
  };

  status("connecting");
  socket.addEventListener("close", () => drop("connecting"));
  socket.addEventListener("error", () => drop("error"));
  socket.addEventListener("message", ({ data }) => {
    const message = schema.safeParse(JSON.parse(data));
    if (!message.success) {
      drop("error");
      return socket.reconnect(retryCode, "Invalid inference message");
    }
    receive(message.data);
  });

  return {
    send(frame: Tick) {
      if (waiting) waiting = [...waiting, frame].slice(-cfg.decode.window);
      else tick(frame);
    },
    reset() {
      epoch += 1;
      if (waiting) waiting = [];
      else post({ type: "reset", epoch });
    },
    close() {
      socket.close(1000, "stream closed");
      status("idle");
    },
  };
}
