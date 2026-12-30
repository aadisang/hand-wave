import { createEnv } from "@t3-oss/env-nextjs";
import * as z from "zod";

export const env = createEnv({
  client: {
    NEXT_PUBLIC_INFERENCE_URL: z.url({ protocol: /^https?$/ }),
  },
  runtimeEnv: {
    NEXT_PUBLIC_INFERENCE_URL: process.env.NEXT_PUBLIC_INFERENCE_URL,
  },
  emptyStringAsUndefined: true,
});
