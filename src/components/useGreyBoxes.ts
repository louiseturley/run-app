import { useEffect, useRef, useState } from "react";

/** A screen that arrives this quickly swaps straight in, with no white in between. */
const BLANK_AFTER_MS = 100;
/** After that the page goes white (header and nav stay), and grey boxes only show if it takes this long. */
export const GREY_BOXES_AFTER_MS = 1000;
/** Once grey boxes show, keep them at least this long, so they never blink on and straight off. */
const GREY_BOXES_AT_LEAST_MS = 300;

/** True once `active` has stayed true for longer than GREY_BOXES_AFTER_MS: for grey boxes that should only show when loading is slow. */
export function useSlow(active: boolean): boolean {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!active) {
      setSlow(false);
      return;
    }
    const t = setTimeout(() => setSlow(true), GREY_BOXES_AFTER_MS);
    return () => clearTimeout(t);
  }, [active]);
  return active && slow;
}

/**
 * What to show while `want` (the screen asked for) isn't yet `have` (the screen showing):
 * the old "screen" for a moment, then "blank" (white), then "boxes" if it's slow, held long enough not to flash.
 */
export function useGreyBoxes(want: string, have: string): "screen" | "blank" | "boxes" {
  const [stage, setStage] = useState<"screen" | "blank" | "boxes">("screen");
  const shownAt = useRef(0);
  const waiting = want !== have;

  useEffect(() => {
    if (waiting) {
      if (stage === "boxes") return;
      const blank = setTimeout(() => {
        setStage("blank");
        window.scrollTo(0, 0);
      }, BLANK_AFTER_MS);
      const boxes = setTimeout(() => {
        shownAt.current = Date.now();
        setStage("boxes");
      }, GREY_BOXES_AFTER_MS);
      return () => {
        clearTimeout(blank);
        clearTimeout(boxes);
      };
    }
    if (stage === "screen") return;
    const left = stage === "boxes" ? GREY_BOXES_AT_LEAST_MS - (Date.now() - shownAt.current) : 0;
    if (left <= 0) {
      setStage("screen");
      return;
    }
    const t = setTimeout(() => setStage("screen"), left);
    return () => clearTimeout(t);
    // Only re-run when waiting starts or stops, or boxes come on, so the timers aren't reset by "blank".
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waiting, stage === "boxes"]);

  // A blank page is only ever shown while waiting; the moment the screen arrives it shows.
  if (stage === "boxes") return "boxes";
  return waiting && stage === "blank" ? "blank" : "screen";
}
