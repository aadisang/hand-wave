import * as z from "zod/mini";

export const clientEnvironment = {
  NEXT_PUBLIC_INFERENCE_URL: z.url({ protocol: /^https?$/ }),
};
