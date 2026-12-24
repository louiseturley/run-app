"use client";
// The top of the Plan tab: the top bar and the Week / 16 week overview switch.
// It lives in the Plan layout, so switching views only changes what's below it.
// It stays pinned to the top while the page scrolls.
import { PinnedTabs } from "./PinnedTabs";
import { Segmented } from "./ui";
import { TOTAL_WEEKS } from "@/lib/plan";

export type PlanView = "week" | "all";

export function PlanHeader({ view, onChange }: { view: PlanView; onChange?: (v: PlanView) => void }) {
  return (
    // On the overview the week headings stick under this, with a grey band of their own.
    <PinnedTabs line={view === "week"} gap={view === "week" ? 12 : 24}>
      <Segmented
        options={[
          { value: "week", label: "Week" },
          { value: "all", label: `${TOTAL_WEEKS} week overview` },
        ]}
        value={view}
        onChange={(v) => onChange?.(v as PlanView)}
      />
    </PinnedTabs>
  );
}
