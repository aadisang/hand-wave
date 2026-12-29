import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Stage } from "@/components/session/stage";
import { hand, modelUrl, pose } from "@/lib/mediapipe/assets";
import { warmup } from "@/queries/inference";

export const Route = createFileRoute("/")({
  head: () => ({
    links: [hand, pose].map((model) => ({
      rel: "preload",
      as: "fetch",
      crossOrigin: "anonymous",
      href: modelUrl(model),
    })),
  }),
  component: Home,
});

function Home() {
  useQuery(warmup);

  return (
    <div className="dark flex h-svh flex-col overflow-hidden bg-background p-3 text-foreground">
      <main
        className="flex min-h-0 flex-1 items-center justify-center"
        id="main"
      >
        <h1 className="sr-only">Hand Wave</h1>
        <div className="stage-frame">
          <Stage />
        </div>
      </main>
      <footer className="shrink-0 pt-2 text-center text-muted-foreground text-xs">
        Designed and built by{" "}
        <a
          className="text-foreground transition-colors hover:text-muted-foreground"
          href="https://aadisanghvi.com"
          rel="noreferrer"
          target="_blank"
        >
          Aadi Sanghvi
        </a>
      </footer>
    </div>
  );
}
