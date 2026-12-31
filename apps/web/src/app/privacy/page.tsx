import type { Metadata } from "next";
import Link from "next/link";
import { site } from "@/config/site";

export const metadata: Metadata = {
  title: "Privacy Policy | Hand Wave",
  description: "How Hand Wave uses your data.",
  alternates: { canonical: "/privacy" },
  openGraph: {
    type: "website",
    url: "/privacy",
    siteName: site.name,
    images: [site.image],
  },
};

const sections = [
  {
    title: "Camera and recognition data",
    body: [
      "Hand Wave uses images from your camera or shared screen to find points on your hands and body. These points are called landmarks. Hand Wave processes the images on your device. It does not save the images or send them to a server.",
      "Hand Wave can send landmark coordinates, time data, and recognition context to the inference server. The server uses this data to predict text. Hand Wave does not intentionally keep this data after the server completes the request.",
    ],
  },
  {
    title: "Accounts, tracking, and advertising",
    body: [
      "You do not need an account to use the mobile app. It has no ads and does not track you across apps.",
      "The iOS app uses PostHog to count camera sessions, camera switches, recognition errors and first captions. It reports the camera type and a duration range. Each session gets a new random ID. You can turn off anonymous analytics in the privacy menu on the start screen.",
      "The website uses PostHog to count page visits and measure performance. It reports which controls you use and whether you share your camera or screen. It also reports the duration range, the type of error, and whether a caption appeared.",
      "A random ID connects events during your visit. The website creates a new ID when you reload the page. PostHog does not use cookies or record your screen on this website.",
      "We do not send images, screen content, landmarks, captions, recordings, or labels to PostHog. We do not send your device name or IP address to PostHog.",
      "The website does not send analytics if your browser sends a Do Not Track or Global Privacy Control signal.",
    ],
  },
  {
    title: "Connected services",
    body: [
      "If you use Meta glasses, Meta manages registration, permissions, and the connection to your device. The Meta privacy policy applies to these services.",
    ],
  },
  {
    title: "Retention and security",
    body: [
      "The inference server processes only the data necessary for live recognition. The security of this data during transmission depends on your network connection. Use only an inference server that you trust.",
    ],
  },
  {
    title: "Changes and contact",
    body: [
      "We publish changes to this policy on this page. Send questions or privacy requests to mail@aadisanghvi.com.",
    ],
  },
] as const;

export default function Privacy() {
  return (
    <main
      className="min-h-svh bg-neutral-950 px-6 py-10 text-neutral-100 sm:px-10 sm:py-16"
      id="main"
    >
      <article className="mx-auto max-w-2xl">
        <Link
          prefetch={false}
          className="text-sm text-neutral-400 transition-colors hover:text-neutral-200"
          href="/"
        >
          Hand Wave
        </Link>

        <header className="mb-14 mt-14 border-b border-white/10 pb-10">
          <p className="mb-4 font-mono text-xs uppercase tracking-[0.18em] text-neutral-400">
            Effective December 30, 2026
          </p>
          <h1 className="font-heading text-5xl font-semibold tracking-[-0.045em] sm:text-6xl">
            Privacy policy
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-8 text-neutral-400">
            This policy explains how Hand Wave uses your data.
          </p>
        </header>

        <div className="space-y-12">
          {sections.map((section, index) => (
            <section
              className="grid gap-4 sm:grid-cols-[2rem_1fr] sm:gap-6"
              key={section.title}
            >
              <span className="pt-1 font-mono text-xs text-neutral-400">
                {String(index + 1).padStart(2, "0")}
              </span>
              <div>
                <h2 className="text-xl font-medium tracking-tight">
                  {section.title}
                </h2>
                <div className="mt-4 space-y-4 text-base leading-7 text-neutral-400">
                  {section.body.map((paragraph) => (
                    <p key={paragraph}>{paragraph}</p>
                  ))}
                </div>
              </div>
            </section>
          ))}
        </div>
      </article>
    </main>
  );
}
