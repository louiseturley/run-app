"use client";
// The soft white fade under anything that stays at the top of the screen, so what scrolls beneath it
// fades out instead of being cut off. Goes inside the fixed or sticky element and hangs below it, taking no room.
// Only the lowest fixed thing on a screen has one.
import { useEffect, useRef } from "react";

export const FADE = 20;

/** `whenScrolled`: hidden at the top of the page and shown over the first few px of scrolling, for places
    where the content starts too close to leave the fade on all the time. */
export function Fade({ whenScrolled = false }: { whenScrolled?: boolean }) {
  const el = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!whenScrolled) return;
    const update = () => {
      if (el.current) el.current.style.opacity = String(Math.min(1, Math.max(0, window.scrollY / FADE)));
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [whenScrolled]);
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
        opacity: whenScrolled ? 0 : 1,
        // White at 0, not "transparent", which can look grey part-way in Safari.
        background: "linear-gradient(to bottom, #FFFFFF, rgba(255, 255, 255, 0))",
        pointerEvents: "none",
      }}
    />
  );
}
