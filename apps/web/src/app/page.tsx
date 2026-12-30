import type { Metadata } from "next";
import { appJsonLd, homeUrl, site } from "@/config/site";
import { Session } from "@/components/session/session";
import { AuthorLink } from "@/components/app/author-link";

export const metadata: Metadata = {
  alternates: { canonical: homeUrl },
  openGraph: {
    type: "website",
    siteName: site.name,
    url: homeUrl,
    images: [site.image],
  },
};

export default function Home() {
  return (
    <div className="dark flex h-svh flex-col overflow-hidden bg-background p-3 text-foreground">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(appJsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <main
        className="flex min-h-0 flex-1 items-center justify-center"
        id="main"
      >
        <h1 className="sr-only">Hand Wave</h1>
        <div className="stage-frame">
          <Session />
        </div>
      </main>
      <footer className="shrink-0 pt-2 text-center text-muted-foreground text-xs">
        Designed and built by <AuthorLink />
      </footer>
    </div>
  );
}
