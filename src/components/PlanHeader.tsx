"use client";
// The top of the Plan tab: the top bar and the Week / 16 week overview switch.
// It lives in the Plan layout, so switching views only changes what's below it.
// It stays pinned to the top while the page scrolls.
import { Fade } from "./Fade";
import { HeaderSpace, Segmented } from "./ui";
import { TOTAL_WEEKS } from "@/lib/plan";

export type PlanView = "week" | "all";

export function PlanHeader({ view, onChange }: { view: PlanView; onChange?: (v: PlanView) => void }) {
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
      <div style={{ marginTop: 18 }}>
        <Segmented
          options={[
            { value: "week", label: "Week" },
            { value: "all", label: `${TOTAL_WEEKS} week overview` },
          ]}
          value={view}
          onChange={(v) => onChange?.(v as PlanView)}
        />
      </div>
      {/* On the overview the week headings stick under this, and they have the fade instead. */}
      {view === "week" && <Fade whenScrolled />}
    </div>
  );
}
