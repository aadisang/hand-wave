import { site } from "@/config/site";
import { eventRequest } from "@/lib/schemas/analytics";

const maxEventBytes = 512;
const posthogTimeoutMs = 3000;
const posthogHost = process.env.POSTHOG_HOST || "https://us.i.posthog.com";

export async function POST(request: Request) {
  const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN;
  const headers = request.headers;
  if (!token || headers.get("dnt") === "1" || headers.get("sec-gpc") === "1")
    return new Response(null, { status: 204 });
  if (headers.get("content-type") !== "application/json")
    return new Response(null, { status: 415 });
  if (Number(headers.get("content-length") ?? Infinity) > maxEventBytes)
    return new Response(null, { status: 413 });

  const result = eventRequest.safeParse(await request.json().catch(() => null));
  if (!result.success) return new Response(null, { status: 400 });

  const { id, data } = result.data;
  const { event, ...properties } = data;
  const camera = headers.get("x-handwave-ios-camera");
  const ios = camera === "front" || camera === "back" || camera === "glasses";
  // Do not send the visitor's request headers to PostHog.
  const response = await fetch(new URL("/i/v0/e/", posthogHost), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal: AbortSignal.timeout(posthogTimeoutMs),
    body: JSON.stringify({
      api_key: token,
      distinct_id: id,
      event,
      properties: {
        ...properties,
        platform: ios ? "ios" : "web",
        camera: ios ? camera : undefined,
        $current_url:
          data.event === "$pageview" ? site.origin + data.$pathname : undefined,
        $process_person_profile: false,
        $geoip_disable: true,
      },
    }),
  }).catch(() => null);
  return new Response(null, { status: response?.ok ? 204 : 502 });
}
