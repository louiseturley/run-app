"use client";
import { useRouter } from "next/navigation";
import { Segmented, TopBar } from "./ui";
import { formatDay } from "@/lib/dates";
import { RACE_DATE, TOTAL_WEEKS } from "@/lib/plan";

export function PlanHeader({ view, right }: { view: "week" | "all"; right?: string }) {
  const router = useRouter();
  return (
    <>
      <TopBar left="Plan" right={right ?? `${TOTAL_WEEKS} weeks · race ${formatDay(RACE_DATE)}`} />
      <div style={{ marginTop: 18 }}>
        <Segmented
          options={[
            { value: "week", label: "Week" },
            { value: "all", label: `All ${TOTAL_WEEKS} weeks` },
          ]}
          value={view}
          onChange={(v) => router.replace(v === "week" ? "/plan" : "/plan/all")}
        />
      </div>
    </>
  );
}
