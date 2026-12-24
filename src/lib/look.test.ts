// Keeps the look in one place: colours and fonts are set in globals.css and used through src/lib/session.ts.
// If this fails, use INK, GREY, DIVIDER, LOOKS, inkAlpha() and so on, and TYPE (src/components/ui.tsx) for text sizes.
// Only add a colour to ALLOWED if it's a new, agreed exception (see "Design rules" in designs/README.md).
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const SRC = join(__dirname, "..");

const ALLOWED: Record<string, string> = {
  "#FFFFFF": "white",
  "#F5F5F5": "the phone's own bar above the header (layout.tsx), which can't use a CSS variable",
};

/** Every rule a line breaks. */
function strays(line: string): string[] {
  const out: string[] = [];
  for (const [hex] of line.matchAll(/#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b/gi)) if (!(hex.toUpperCase() in ALLOWED)) out.push(`colour ${hex}`);
  // See-through white is fine; see-through ink comes from inkAlpha().
  for (const [rgb] of line.matchAll(/rgba?\([^)]*\)?/gi)) if (!/^rgba?\((255, ?255, ?255|var\(--ink-rgb\))/i.test(rgb)) out.push(`colour ${rgb}`);
  if (/fontFamily|font-family/.test(line)) out.push("font set outside globals.css");
  return out;
}

const files = readdirSync(SRC, { recursive: true, encoding: "utf8" }).filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f));

describe("the look is set in one place", () => {
  it("finds the app's files", () => expect(files.length).toBeGreaterThan(30));

  it("has no colours or fonts of their own in the screens", () => {
    const found = files.flatMap((f) =>
      readFileSync(join(SRC, f), "utf8")
        .split("\n")
        .flatMap((line, i) => strays(line).map((s) => `${f}:${i + 1} ${s}`)),
    );
    expect(found).toEqual([]);
  });

  it.each([`color: "#0E2A2C"`, `color: "#161616"`, `color: "#5e5e5e"`, `border: "1px solid rgba(14, 42, 44, 0.1)"`, `background: "rgba(22, 22, 22, 0.1)"`, `fontFamily: "Inter"`])("catches %s", (line) =>
    expect(strays(line)).toHaveLength(1),
  );
  it.each([`background: "#FFFFFF"`, `color: INK`, "border: `1px solid ${inkAlpha(0.1)}`"])("allows %s", (line) => expect(strays(line)).toEqual([]));
});
