"use client";

import { usePathname } from "next/navigation";
import { useReportWebVitals } from "next/web-vitals";
import { useEffect, useRef } from "react";
import { track } from "./track";

const report: Parameters<typeof useReportWebVitals>[0] = ({ name, rating }) => {
  track({ event: "web_vital", metric: name, rating });
};

export function NavigationAnalytics() {
  const path = usePathname();
  const previous = useRef<string | null>(null);
  useReportWebVitals(report);
  useEffect(() => {
    if (previous.current === path) return;
    previous.current = path;
    track({
      event: "$pageview",
      $pathname: path === "/" || path === "/privacy" ? path : "/404",
    });
  }, [path]);
  return null;
}
