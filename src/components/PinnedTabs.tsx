"use client";
// Tabs that stay fixed just under the header while the page scrolls (Plan and Activities).
// Goes first in <main>, in place of HeaderSpace: it holds the header's room too.
import type { ReactNode } from "react";
import { Fade } from "./Fade";
import { HeaderSpace } from "./ui";

export function PinnedTabs({ children, fade = true }: { children: ReactNode; fade?: boolean }) {
  return (
    <div
      style={{
        position: "sticky",
        top: 0,
        zIndex: 21,
        background: "#FFFFFF",
        // Reach the screen edges and the top of the phone, so nothing shows around it as the page scrolls.
        margin: "calc(-1 * var(--top-gap)) -24px 0",
        padding: "var(--top-gap) 24px 12px",
      }}
    >
      <HeaderSpace />
      <div style={{ marginTop: 18 }}>{children}</div>
      {fade && <Fade />}
    </div>
  );
}
