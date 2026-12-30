import * as z from "zod/mini";

const source = z.enum(["camera", "screen"]);
const pagePath = z.enum(["/", "/privacy", "/404"]);

// The server checks each event. The client imports only the type.
const eventSchema = z.discriminatedUnion("event", [
  z.strictObject({
    event: z.literal("$pageview"),
    $pathname: pagePath,
  }),
  z.strictObject({
    event: z.literal("web_vital"),
    $pathname: pagePath,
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
    event: z.literal("model_failed"),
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
      "capture_cancelled",
      "tracking_retried",
      "recognition_connected",
      "recognition_interrupted",
      "recognition_failed",
      "first_partial_caption",
      "first_committed_caption",
      "recording_started",
      "export_requested",
    ]),
  }),
]);

export type AnalyticsEvent = z.infer<typeof eventSchema>;
export const eventRequest = z.strictObject({
  id: z.uuidv4(),
  data: eventSchema,
});
