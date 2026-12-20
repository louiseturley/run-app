"use client";
// Loading screens for each tab: the screen's real heading, with grey boxes standing in for the rest.
// Shown the moment a screen is tapped, while it loads, so a slow tap never looks like a missed one.
import { useRouter } from "next/navigation";
import { PlanHeader } from "./PlanHeader";
import { ChevronLeft, TopBar } from "./ui";
import { formatDay, todayNZ } from "@/lib/dates";
import { DIVIDER, INK } from "@/lib/session";

export function Box({ w, h, r = 6, style }: { w: number | string; h: number; r?: number; style?: React.CSSProperties }) {
  return <span className="skeleton" style={{ display: "block", width: w, height: h, borderRadius: r, flexShrink: 0, ...style }} />;
}

/** The week view's content, below the Plan switch. */
export function PlanWeekBody() {
  return (
    <div aria-busy="true" aria-label="Loading" style={{ display: "contents" }}>
      <div style={{ height: 44, marginTop: 10, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 6 }}>
        <Box w={130} h={24} r={8} />
        <Box w={120} h={11} />
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", marginTop: 20 }}>
        <Box w={80} h={13} />
        <Box w={90} h={13} />
      </div>
      <div style={{ display: "flex", flexDirection: "column", marginTop: 14 }}>
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <div key={i} style={{ display: "flex", gap: 10, padding: "8px 0", borderTop: `1px solid ${DIVIDER}` }}>
            <div style={{ width: 40, display: "flex", flexDirection: "column", gap: 6, paddingTop: 10 }}>
              <Box w={28} h={12} />
              <Box w={18} h={10} />
            </div>
            <Box w="100%" h={52} r={16} style={{ flex: 1 }} />
          </div>
        ))}
        <div style={{ borderTop: `1px solid ${DIVIDER}` }} />
      </div>
    </div>
  );
}

/** The 16 week overview's content, below the Plan switch. */
export function PlanAllBody() {
  return (
    <div aria-busy="true" aria-label="Loading" style={{ display: "contents" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginTop: 10 }}>
        <Box w={150} h={28} r={8} />
        <Box w={70} h={13} />
      </div>
      <Box w={140} h={13} style={{ marginTop: 8 }} />
      <Box w="100%" h={34} r={5} style={{ marginTop: 22 }} />
      <div style={{ display: "flex", flexDirection: "column", marginTop: 36 }}>
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <div key={i} style={{ display: "flex", alignItems: "center", gap: 14, minHeight: 64, borderTop: `1px solid ${DIVIDER}` }}>
            <Box w={i % 2 ? 110 : 140} h={15} />
            <Box w={44} h={15} style={{ marginLeft: "auto" }} />
          </div>
        ))}
      </div>
    </div>
  );
}

/** The whole Plan tab, for the moment after its tab is tapped. */
export function PlanWeekLoading() {
  return (
    <main className="screen" aria-busy="true" aria-label="Loading">
      <PlanHeader view="week" />
      <PlanWeekBody />
    </main>
  );
}

export function ActivitiesLoading() {
  return (
    <main className="screen" aria-busy="true" aria-label="Loading">
      <TopBar left="Activities" right={formatDay(todayNZ())} />
      <Box w="100%" h={32} r={999} style={{ marginTop: 18 }} />
      <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 14 }}>
        {[0, 1, 2].map((i) => (
          <div key={i} style={{ display: "flex", flexDirection: "column", padding: 18, borderRadius: 22, background: "#F4F5F2" }}>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <Box w={130} h={12} />
              <Box w={60} h={12} />
            </div>
            <Box w={i === 1 ? 120 : 170} h={26} r={8} style={{ marginTop: 12 }} />
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8, marginTop: 16 }}>
              {[0, 1, 2].map((j) => (
                <div key={j} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <Box w={56} h={20} />
                  <Box w={48} h={10} />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}

export function SettingsLoading() {
  const router = useRouter();
  return (
    <main className="screen" aria-busy="true" aria-label="Loading">
      <TopBar
        left={
          <>
            <button
              type="button"
              aria-label="Back"
              onClick={() => router.push("/")}
              style={{ width: 32, height: 32, marginLeft: -8, border: 0, background: "transparent", color: INK, display: "flex", alignItems: "center", justifyContent: "center" }}
            >
              <ChevronLeft />
            </button>
            Settings
          </>
        }
      />
      <div style={{ marginTop: 24, padding: 18, borderRadius: 22, background: "#F4F5F2", display: "flex", flexDirection: "column", gap: 10 }}>
        <Box w={56} h={12} />
        <Box w={180} h={24} r={8} />
        <Box w="85%" h={13} />
        <Box w={150} h={44} r={999} style={{ marginTop: 8 }} />
      </div>
      <div style={{ marginTop: 28, paddingTop: 20, borderTop: `1px solid ${DIVIDER}` }}>
        <Box w="100%" h={48} r={999} />
      </div>
    </main>
  );
}

export function ProgressLoading() {
  return (
    <main className="screen" aria-busy="true" aria-label="Loading">
      <TopBar left="Progress" right={formatDay(todayNZ())} />
      <Box w={120} h={12} style={{ marginTop: 32 }} />
      <Box w={220} h={40} r={8} style={{ marginTop: 14 }} />
      <Box w="100%" h={14} style={{ marginTop: 16 }} />
      <Box w="70%" h={14} style={{ marginTop: 8 }} />
      <Box w="100%" h={88} r={8} style={{ marginTop: 40 }} />
      <div style={{ marginTop: 40, borderTop: `1px solid ${DIVIDER}` }}>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", height: 64, borderBottom: `1px solid ${DIVIDER}` }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <Box w={100} h={14} />
              <Box w={150} h={10} />
            </div>
            <Box w={40} h={14} />
          </div>
        ))}
      </div>
    </main>
  );
}
