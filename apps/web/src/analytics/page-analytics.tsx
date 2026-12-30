"use client";

import { usePathname } from "next/navigation";
import { useReportWebVitals } from "next/web-vitals";
import { useEffect, useRef } from "react";
import { track } from "./track";

function pagePath(path: string) {
  return path === "/" || path === "/privacy" ? path : "/404";
}

const reportWebVital: Parameters<typeof useReportWebVitals>[0] = ({
  name,
  rating,
}) => {
  track({
    event: "web_vital",
    $pathname: pagePath(location.pathname),
    metric: name,
    rating,
  });
};

export function PageAnalytics() {
  const path = usePathname();
  const previousPath = useRef<string | null>(null);
  useReportWebVitals(reportWebVital);
  useEffect(() => {
    if (previousPath.current === path) return;
    previousPath.current = path;
    track({ event: "$pageview", $pathname: pagePath(path) });
  }, [path]);
  return null;
}
