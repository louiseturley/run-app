"use client";
// The soft white fade under what stays at the top of the screen, so what scrolls beneath it
// fades out instead of being cut off. Goes inside the fixed or sticky element and hangs below it, taking no room.
// It's hidden at the top of the page and comes in over the first few px of scrolling, so it never washes out
// what sits close below at rest. Only the lowest fixed thing on a screen has one, and the 16 week overview has
// none: its week headings have a line instead.
import { useEffect, useRef } from "react";

const FADE = 20;

export function Fade() {
  const el = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const update = () => {
      if (el.current) el.current.style.opacity = String(Math.min(1, Math.max(0, window.scrollY / FADE)));
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);
  return (
    <span
      ref={el}
      aria-hidden="true"
      style={{
        position: "absolute",
        top: "100%",
        left: 0,
        right: 0,
        height: FADE,
        opacity: 0,
        // White at 0, not "transparent", which can look grey part-way in Safari.
        background: "linear-gradient(to bottom, #FFFFFF, rgba(255, 255, 255, 0))",
        pointerEvents: "none",
      }}
    />
  );
}
