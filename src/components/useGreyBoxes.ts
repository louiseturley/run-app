import { useEffect, useRef, useState } from "react";

/** Wait this long before showing grey boxes. A screen that arrives sooner just appears, with no boxes. */
export const GREY_BOXES_AFTER_MS = 400;
/** Once grey boxes show, keep them at least this long, so they never blink on and straight off. */
const GREY_BOXES_AT_LEAST_MS = 300;

/**
 * Whether to show grey boxes while `want` (the screen asked for) isn't yet `have` (the screen showing).
 * Nothing for a quick screen; for a slow one, boxes after a moment, held long enough not to flash.
 */
export function useGreyBoxes(want: string, have: string): boolean {
  const [show, setShow] = useState(false);
  const shownAt = useRef(0);
  const waiting = want !== have;

  useEffect(() => {
    if (waiting) {
      if (show) return;
      const t = setTimeout(() => {
        shownAt.current = Date.now();
        setShow(true);
        window.scrollTo(0, 0);
      }, GREY_BOXES_AFTER_MS);
      return () => clearTimeout(t);
    }
    if (!show) return;
    const left = GREY_BOXES_AT_LEAST_MS - (Date.now() - shownAt.current);
    if (left <= 0) {
      setShow(false);
      return;
    }
    const t = setTimeout(() => setShow(false), left);
    return () => clearTimeout(t);
  }, [waiting, show]);

  return show;
}
