"use client";
// Tabs that stay fixed just under the header while the page scrolls (Plan and Activities).
// Goes first in <main>, and reaches up behind the header, so its height is all the room taken at the top.
// A line shows under it once the page has scrolled. The 16 week overview has none: its week headings have their own.
import { useEffect, useRef, type ReactNode } from "react";
import { DIVIDER } from "@/lib/session";

export function PinnedTabs({ children, line = true, background = "#FFFFFF", gap = 16 }: { children: ReactNode; line?: boolean; background?: string; gap?: number }) {
  const el = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const update = () => {
      if (el.current) el.current.style.opacity = window.scrollY > 0 ? "1" : "0";
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [line]);
  return (
    <div style={{ position: "sticky", top: 0, zIndex: 21, background, marginTop: "calc(-1 * var(--header-h))", padding: `calc(var(--header-h) + 24px) 24px ${gap}px` }}>
      {children}
      {line && <span ref={el} aria-hidden="true" style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 1, background: DIVIDER, opacity: 0, transition: "opacity 0.15s" }} />}
    </div>
  );
}
