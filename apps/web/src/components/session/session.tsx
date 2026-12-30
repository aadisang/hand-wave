"use client";

import {
  environmentManager,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import { useState } from "react";
import { Stage } from "./stage";

// Reuse the model workers across page visits. Each server render has its own cache.
const browserClient = environmentManager.isServer() ? null : new QueryClient();

export function Session() {
  const [client] = useState(() => browserClient ?? new QueryClient());
  return (
    <QueryClientProvider client={client}>
      <Stage />
    </QueryClientProvider>
  );
}
