import type { AnalyticsEvent } from "./events";

// One anonymous funnel per document. Never persist or reuse across reloads.
let id: string | undefined;

export function track(data: AnalyticsEvent) {
  if (
    !process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN ||
    typeof window === "undefined" ||
    navigator.doNotTrack === "1" ||
    ("globalPrivacyControl" in navigator && navigator.globalPrivacyControl) ||
    !crypto.randomUUID
  )
    return;

  id ??= crypto.randomUUID();
  void fetch("/api/events", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "omit",
    referrerPolicy: "no-referrer",
    keepalive: true,
    body: JSON.stringify({ id, data }),
  }).catch(() => {
    // Analytics must never interrupt recognition.
  });
}
