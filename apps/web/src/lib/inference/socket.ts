import { WebSocket as PartySocket } from "partysocket";
import * as z from "zod";
import { env } from "@/config/env";
import { compact } from "@/lib/inference/frames";
import { useConnection } from "@/stores/connection";
import type {
  Connection,
  Frame,
  RecognizeIn,
  RecognizeOut,
  Reply,
  Request,
} from "@/types/inference";

const protocol = 1;
const openMs = 120_000;
// Native model work keeps running after a client timeout. Leave enough time for
// a queued decode instead of dropping a result that may still arrive.
const replyMs = 30_000;

const envelope = { protocol: z.literal(protocol), sequence: z.number() };
const schema: z.ZodType<Reply> = z.discriminatedUnion("type", [
  z.object({ ...envelope, type: z.enum(["pong", "reset"]) }),
  z.object({ ...envelope, type: z.literal("error"), detail: z.string() }),
  z.object({
    ...envelope,
    type: z.literal("result"),
    result: z.looseObject({}).pipe(z.custom<RecognizeOut>()),
  }),
]);

/** One recognition session: a reconnecting socket that sends frame deltas. */
export function connect() {
  const url = new URL("/v1/stream", env.VITE_INFERENCE_URL);
  url.protocol = url.protocol.replace("http", "ws");
  const socket = new PartySocket(url.href, ["handwave.v1"], {
    connectionTimeout: openMs,
    minReconnectionDelay: 500,
    maxReconnectionDelay: 5_000,
    reconnectionDelayGrowFactor: 1.5,
    minUptime: 2_000,
    // Room for the handshake ping, which is sent before the socket opens.
    maxEnqueuedMessages: 1,
  });
  const status = useConnection.setState;

  let wait: PromiseWithResolvers<Reply> | null = null;
  let queue: Promise<unknown> = Promise.resolve();
  let sequence = 0;
  let ready = false;
  // The last frame the server holds, and whether it holds our state at all.
  let cursor: Frame | null = null;
  let synced = false;

  // A lost connection takes the pending reply and the server's session with it.
  const drop = (reason: string, next: Connection) => {
    ready = synced = false;
    cursor = null;
    socket.drainQueuedMessages();
    wait?.reject(new Error(reason));
    status(next);
  };

  const fail = (reason: string) => {
    drop(reason, "error");
    socket.reconnect(4000, reason);
  };

  status("connecting");
  socket.addEventListener("open", () => status("connecting"));
  socket.addEventListener("close", () =>
    drop("Inference socket closed", "connecting"),
  );
  socket.addEventListener("error", () =>
    drop("Inference socket failed", "error"),
  );
  socket.addEventListener("message", ({ data }) => {
    const reply = schema.safeParse(JSON.parse(data));
    if (!reply.success) fail("Invalid inference reply");
    else if (reply.data.sequence === sequence) wait?.resolve(reply.data);
  });

  const request = async <T extends Reply["type"]>(
    body: Request,
    type: T,
    ms = replyMs,
  ) => {
    if (!socket.shouldReconnect) throw new Error("Inference stream closed");
    wait = Promise.withResolvers();
    socket.send(JSON.stringify({ ...body, protocol, sequence: ++sequence }));
    const timer = setTimeout(fail, ms, "Inference reply timed out");
    const reply = await wait.promise.finally(() => clearTimeout(timer));
    if (reply.type === "error") throw new Error(reply.detail);
    if (reply.type !== type) throw new Error(`Unexpected ${reply.type} reply`);
    return reply as Extract<Reply, { type: T }>;
  };

  const shake = async () => {
    if (ready) return;
    await request({ type: "ping" }, "pong", openMs);
    ready = true;
    status("ready");
  };

  const recognize = async ({ frames = [], state, ...rest }: RecognizeIn) => {
    await shake();
    const at = cursor ? frames.lastIndexOf(cursor) : -1;
    const lost = synced && cursor && at < 0;
    if (lost) await request({ type: "reset" }, "reset");
    const resync = !synced || lost;
    const { result } = await request(
      {
        ...rest,
        type: "recognize",
        frames: compact(resync ? frames : frames.slice(at + 1)),
        state: resync ? state : undefined,
      },
      "result",
    );
    synced = true;
    cursor = rest.finalize ? null : (frames.at(-1) ?? null);
    return result;
  };

  const reset = async () => {
    cursor = null;
    synced = false;
    // Before the handshake the server has nothing to forget.
    if (ready) await request({ type: "reset" }, "reset");
  };

  // One request at a time: each delta builds on the reply before it. A failed
  // request settles the queue too, so it cannot stall the next one.
  const run = <T>(task: () => Promise<T>) => {
    const result = queue.then(task);
    queue = Promise.allSettled([result]);
    return result;
  };

  return {
    warm: () => run(shake),
    recognize: (input: RecognizeIn) => run(() => recognize(input)),
    reset: () => run(reset),
    close: () => {
      socket.close(1000, "stream closed");
      drop("Inference stream closed", "idle");
    },
  };
}
