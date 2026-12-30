import * as z from "zod/mini";
import type { Caption, Message } from "@/types/inference";

export const streamMessage: z.ZodMiniType<Message> = z.discriminatedUnion(
  "type",
  [
    z.object({ type: z.literal("ready") }),
    z.object({ type: z.literal("error"), detail: z.string() }),
    z.pipe(z.looseObject({ type: z.literal("caption") }), z.custom<Caption>()),
  ],
);
