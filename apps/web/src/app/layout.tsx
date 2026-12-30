import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import { site } from "@/config/site";
import { NavigationAnalytics } from "@/analytics/navigation";
import "./globals.css";

const satoshi = localFont({
  src: "./fonts/Satoshi-Variable.woff2",
  weight: "300 900",
  display: "optional",
  variable: "--font-satoshi",
});

export const viewport: Viewport = { themeColor: "#0a0a0a" };
export const metadata: Metadata = {
  metadataBase: new URL(site.origin),
  title: site.title,
  description: site.description,
  manifest: "/site.webmanifest",
  icons: {
    icon: ["/favicon.ico", "/favicon.svg"],
    apple: "/apple-touch-icon.png",
  },
  twitter: { card: "summary_large_image", images: [site.image] },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html className={`${satoshi.variable} dark`} lang="en">
      <body>
        <a className="skip-link" href="#main">
          Skip to main content
        </a>
        {children}
        {process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN && (
          <NavigationAnalytics />
        )}
      </body>
    </html>
  );
}
