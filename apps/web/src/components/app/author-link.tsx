"use client";

import { track } from "@/analytics/track";

export function AuthorLink() {
  return (
    <a
      className="text-foreground transition-colors hover:text-muted-foreground"
      href="https://aadisanghvi.com"
      rel="noreferrer"
      target="_blank"
      onClick={() =>
        track({ event: "outbound_clicked", destination: "author" })
      }
    >
      Aadi Sanghvi
    </a>
  );
}
