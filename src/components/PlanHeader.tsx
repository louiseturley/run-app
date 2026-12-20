"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Segmented, TopBar } from "./ui";
import { formatDay, todayNZ } from "@/lib/dates";
import { TOTAL_WEEKS } from "@/lib/plan";

/** The top bar and the Week / overview switch. Both views show the same top bar: Plan and today's date. */
export function PlanHeader({ view }: { view: "week" | "all" }) {
  const router = useRouter();
  // The switch moves at once, before the other view has arrived.
  const [shown, setShown] = useState(view);
  return (
    <>
      <TopBar left="Plan" right={formatDay(todayNZ())} />
      <div style={{ marginTop: 18 }}>
        <Segmented
          options={[
            { value: "week", label: "Week" },
            { value: "all", label: `${TOTAL_WEEKS} week overview` },
          ]}
          value={shown}
          onChange={(v) => {
            setShown(v as typeof view);
            router.replace(v === "week" ? "/plan" : "/plan/all");
          }}
        />
      </div>
    </>
  );
}
