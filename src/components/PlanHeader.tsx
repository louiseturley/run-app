"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Segmented, TopBar } from "./ui";
import { formatDay } from "@/lib/dates";
import { RACE_DATE, TOTAL_WEEKS } from "@/lib/plan";

export function PlanHeader({ view, right }: { view: "week" | "all"; right?: string }) {
  const router = useRouter();
  // The switch moves at once, before the other view has arrived.
  const [shown, setShown] = useState(view);
  return (
    <>
      <TopBar left="Plan" right={right ?? `${TOTAL_WEEKS} weeks · race ${formatDay(RACE_DATE)}`} />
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
