import { useThrottleFn, useTimeoutFn } from "@reactuses/core";
import { useState } from "react";

const hideMs = 2_600;
const refreshMs = 250;

export function useAutohide() {
  const [revealed, setRevealed] = useState(true);
  const [, schedule, cancel] = useTimeoutFn(() => setRevealed(false), hideMs, {
    immediate: false,
  });
  const refresh = useThrottleFn(schedule, refreshMs, { trailing: false });

  return {
    revealed,
    reveal() {
      setRevealed(true);
      refresh.run();
    },
    hide() {
      refresh.cancel();
      cancel();
      setRevealed(false);
    },
  };
}
