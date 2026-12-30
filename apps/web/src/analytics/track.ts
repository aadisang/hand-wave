import type { AnalyticsEvent } from "@/lib/schemas/analytics";

// The browser discards this ID when the page reloads.
let documentId: string | undefined;

export function track(data: AnalyticsEvent) {
  if (
    !process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN ||
    !window.isSecureContext ||
    navigator.doNotTrack === "1" ||
    ("globalPrivacyControl" in navigator && navigator.globalPrivacyControl)
  )
    return;

  documentId ??= crypto.randomUUID();
  void fetch("/api/events", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "omit",
    referrerPolicy: "no-referrer",
    keepalive: true,
    body: JSON.stringify({ id: documentId, data }),
  }).catch(() => {
    // Analytics must never interrupt recognition.
  });
}
