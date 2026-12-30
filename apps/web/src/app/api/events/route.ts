import { payload } from "@/analytics/events";
import { site } from "@/config/site";

export async function POST(request: Request) {
  const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN;
  const headers = request.headers;
  if (!token || headers.get("dnt") === "1" || headers.get("sec-gpc") === "1")
    return new Response(null, { status: 204 });
  if (headers.get("sec-fetch-site") !== "same-origin")
    return new Response(null, { status: 403 });
  if (
    headers.get("content-type") !== "application/json" ||
    Number(headers.get("content-length") ?? Infinity) > 512
  )
    return new Response(null, { status: 400 });

  const result = payload.safeParse(await request.json().catch(() => null));
  if (!result.success) return new Response(null, { status: 400 });

  const { id, data } = result.data;
  const { event, ...properties } = data;
  const host = process.env.POSTHOG_HOST || "https://us.i.posthog.com";
  // Build a fresh request. Never proxy visitor headers, cookies or IP addresses.
  const response = await fetch(new URL("/i/v0/e/", host), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal: AbortSignal.timeout(3000),
    body: JSON.stringify({
      api_key: token,
      distinct_id: id,
      event,
      properties: {
        ...properties,
        $current_url:
          data.event === "$pageview" ? site.origin + data.$pathname : undefined,
        $process_person_profile: false,
        $geoip_disable: true,
      },
    }),
  }).catch(() => null);
  return new Response(null, { status: response?.ok ? 204 : 502 });
}
