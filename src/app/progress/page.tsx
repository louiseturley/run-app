"use client";
// Progress tab. At a glance on top: how you're going (one word and why) and km per week.
// The details below are the improvement metrics from section 3 of docs/rules.md (src/lib/progress.ts).
// A row shows a dash until there's something to compare.
import { TopBar } from "@/components/ui";
import { formatDay, todayNZ } from "@/lib/dates";
import { TOTAL_WEEKS, WEEKS, weekEnd, weekOf, weekStart } from "@/lib/plan";
import { progressSummary, type DetailRow } from "@/lib/progress";
import { DIVIDER, GREY, INK, PHASE_COLOR } from "@/lib/session";
import { useStore } from "@/lib/store";
import { IMPROVEMENT } from "@/rules/rules.config";

export default function Progress() {
  const { sessions, activities } = useStore();
  const today = todayNZ();
  const current = Math.min(Math.max(weekOf(today), 1), TOTAL_WEEKS);

  // Km per week from logged runs. Runs saved unlinked ("Keep mine") would count twice, so leave them out.
  const kmByWeek = WEEKS.map((w) => {
    const start = weekStart(w.week);
    const end = weekEnd(w.week);
    return activities
      .filter((a) => a.planned_session_id && a.date >= start && a.date <= end)
      .reduce((sum, a) => sum + (a.distance_km ?? 0), 0);
  });
  const top = Math.max(1, ...kmByWeek.slice(0, current));
  const thisWeek = kmByWeek[current - 1];
  const lastWeek = current > 1 ? kmByWeek[current - 2] : null;

  const early = current < IMPROVEMENT.statusFromWeek;
  const { word, why, rows } = progressSummary(sessions, activities, today, current);

  return (
    <main className="screen">
      <TopBar left="Progress" right={formatDay(today)} />

      <Label left="How you’re going" right={early ? "So far" : "Last 4 weeks"} style={{ marginTop: 30, paddingBottom: 0, borderBottom: "none" }} />
      <div style={{ fontSize: 44, lineHeight: 1, letterSpacing: "-0.05em", marginTop: 10 }}>{word}</div>
      <p style={{ margin: "12px 0 0", fontSize: 16, lineHeight: 1.4 }}>{why}</p>

      <Label left="Distance" right="km per week" style={{ marginTop: 28, paddingBottom: 0, borderBottom: "none" }} />
      <div style={{ display: "flex", gap: 3, alignItems: "flex-end", marginTop: 12 }} role="img" aria-label="Kilometres run each week">
        {WEEKS.map((w, i) => {
          const past = w.week <= current;
          const h = past ? Math.max(4, Math.round((kmByWeek[i] / top) * 64)) : 4;
          return (
            <div key={w.week} style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-end", gap: 6, height: 88 }}>
              <span
                style={{
                  width: "100%",
                  height: h,
                  borderRadius: past ? 4 : 2,
                  background: PHASE_COLOR[w.phase],
                  opacity: !past ? 0.35 : w.week === current ? 0.45 : 1,
                }}
              />
              <span style={{ fontSize: 10, color: w.week === current ? INK : GREY, fontWeight: w.week === current ? 700 : 400 }}>{w.week}</span>
            </div>
          );
        })}
      </div>
      <div style={{ fontSize: 13, color: GREY, marginTop: 10 }}>
        This week so far {fmtKm(thisWeek)}
        {lastWeek !== null && ` · last week ${fmtKm(lastWeek)}`}
      </div>

      <Label left="The details" right={early ? "So far" : "Last 4 weeks"} style={{ marginTop: 40 }} />
      {rows.map((r) => (
        <Row key={r.name} row={r} />
      ))}
    </main>
  );
}

const fmtKm = (n: number) => `${Math.round(n * 10) / 10}km`;

function Label({ left, right, style }: { left: string; right: string; style?: React.CSSProperties }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, fontWeight: 600, paddingBottom: 10, borderBottom: `1px solid ${DIVIDER}`, ...style }}>
      <span>{left}</span>
      <span style={{ color: GREY, fontWeight: 500 }}>{right}</span>
    </div>
  );
}

function Row({ row: { name, sub, value, trend } }: { row: DetailRow }) {
  // Design 60: a small ▲ in teal when better, ▼ in grey when worse, nothing when steady.
  const arrow = trend === "improving" ? { mark: "▲", color: "#00A896" } : trend === "declining" ? { mark: "▼", color: GREY } : null;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 14, minHeight: 64, borderBottom: `1px solid ${DIVIDER}` }}>
      <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 4 }}>
        <span style={{ fontSize: 16, fontWeight: 600, letterSpacing: "-0.01em" }}>{name}</span>
        <span style={{ fontSize: 13, color: GREY }}>{sub}</span>
      </span>
      <span style={{ fontSize: 16, fontWeight: 500, fontVariantNumeric: "tabular-nums", textAlign: "right" }}>
        {arrow && <span style={{ color: arrow.color, fontSize: 12, marginRight: 5 }}>{arrow.mark}</span>}
        {value}
      </span>
    </div>
  );
}
