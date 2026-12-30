import * as z from "zod";

const source = z.enum(["camera", "screen"]);

// This schema runs only on the server. Client calls use its inferred type.
const event = z.discriminatedUnion("event", [
  z.strictObject({
    event: z.literal("$pageview"),
    $pathname: z.enum(["/", "/privacy", "/404"]),
  }),
  z.strictObject({
    event: z.literal("web_vital"),
    metric: z.enum(["CLS", "FCP", "INP", "LCP", "TTFB"]),
    rating: z.enum(["good", "needs-improvement", "poor"]),
  }),
  z.strictObject({
    event: z.enum(["capture_requested", "capture_started"]),
    source,
  }),
  z.strictObject({
    event: z.literal("capture_failed"),
    source,
    reason: z.enum(["denied_or_cancelled", "unavailable", "other"]),
  }),
  z.strictObject({
    event: z.literal("capture_stopped"),
    source,
    reason: z.enum(["user", "track_ended", "switch", "page_exit"]),
    duration: z.enum(["under_10s", "under_1m", "under_5m", "5m_plus"]),
  }),
  z.strictObject({
    event: z.enum(["model_ready", "model_failed"]),
    model: z.enum(["hand", "pose"]),
  }),
  z.strictObject({
    event: z.enum([
      "landmarks_toggled",
      "dev_panel_toggled",
      "fullscreen_toggled",
    ]),
    enabled: z.boolean(),
  }),
  z.strictObject({
    event: z.literal("outbound_clicked"),
    destination: z.enum(["github", "author"]),
  }),
  z.strictObject({
    event: z.enum([
      "camera_switch_requested",
      "capture_cancelled",
      "tracking_retried",
      "warmup_ready",
      "warmup_failed",
      "recognition_connected",
      "recognition_interrupted",
      "recognition_failed",
      "recognition_recovered",
      "first_caption",
      "first_committed_caption",
      "recording_started",
      "recording_advanced",
      "recording_stopped",
      "export_requested",
    ]),
  }),
]);

export type AnalyticsEvent = z.infer<typeof event>;
export const payload = z.strictObject({ id: z.uuidv4(), data: event });
