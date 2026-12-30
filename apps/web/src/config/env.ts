import { createEnv } from "@t3-oss/env-nextjs";
import { clientEnvironment } from "@/lib/schemas/environment";

export const env = createEnv({
  client: clientEnvironment,
  runtimeEnv: {
    NEXT_PUBLIC_INFERENCE_URL: process.env.NEXT_PUBLIC_INFERENCE_URL,
  },
  emptyStringAsUndefined: true,
});
