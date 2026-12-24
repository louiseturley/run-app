"use client";
// Progress tab. At a glance on top: how you're going (one word and why) and km per week.
// The details below are the improvement metrics from section 3 of docs/rules.md (src/lib/progress.ts).
// A row shows a dash until there's something to compare.
import { Heading, Section, TYPE } from "@/components/ui";
import { todayNZ } from "@/lib/dates";
import { TOTAL_WEEKS, WEEKS, weekOf } from "@/lib/plan";
import { progressSummary, type DetailRow } from "@/lib/progress";
import { BETTER, DIVIDER, GREY, INK, PHASE_COLOR } from "@/lib/session";
import { useStore } from "@/lib/store";
import { weekKm } from "@/lib/week";
import { IMPROVEMENT } from "@/rules/rules.config";

export default function Progress() {
  const { sessions, activities } = useStore();
  const today = todayNZ();
  const current = Math.min(Math.max(weekOf(today), 1), TOTAL_WEEKS);

  const kmByWeek = WEEKS.map((w) => weekKm(w.week, activities));
  const top = Math.max(1, ...kmByWeek.slice(0, current));
  const thisWeek = kmByWeek[current - 1];
  const lastWeek = current > 1 ? kmByWeek[current - 2] : null;

  const early = current < IMPROVEMENT.statusFromWeek;
  const { word, why, rows } = progressSummary(sessions, activities, today, current);

  return (
    <main className="screen">
      <Section first label="How you’re going" style={{ paddingTop: 48 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", ...TYPE.bodyMedium, color: GREY }}>
          <span>How you’re going</span>
          <span style={TYPE.small}>{early ? "So far" : "Last 4 weeks"}</span>
        </div>
        <h1 style={{ margin: "12px 0 0", ...TYPE.h40 }}>{word}</h1>
        <p style={{ margin: "16px 0 0", ...TYPE.body }}>{why}</p>

        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 40, ...TYPE.smallMedium }}>
          <span>Distance</span>
          <span style={{ color: GREY, fontWeight: 400 }}>km per week</span>
        </div>
        <div style={{ display: "flex", gap: 2, alignItems: "flex-end", marginTop: 12 }} role="img" aria-label="Kilometres run each week">
          {WEEKS.map((w, i) => {
            const past = w.week <= current;
            const now = w.week === current;
            return (
              <div key={w.week} style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
                <span style={{ width: "100%", height: past ? Math.max(4, Math.round((kmByWeek[i] / top) * 64)) : 4, background: PHASE_COLOR[w.phase], opacity: !past ? 0.35 : now ? 0.45 : 1 }} />
                <span style={{ ...(now ? TYPE.tinyMedium : TYPE.tiny), color: now ? INK : GREY }}>{w.week}</span>
              </div>
            );
          })}
        </div>
        <div style={{ ...TYPE.small, color: GREY, marginTop: 12 }}>
          This week so far {fmtKm(thisWeek)}
          {lastWeek !== null && ` · last week ${fmtKm(lastWeek)}`}
        </div>
      </Section>

      <Section label="The details" band={false} style={{ paddingTop: 16 }}>
        <Heading right={early ? "So far" : "Last 4 weeks"}>The details</Heading>
        <div style={{ marginTop: 8, marginBottom: -16 }}>
          {rows.map((r, i) => (
            <Row key={r.name} row={r} first={i === 0} />
          ))}
        </div>
      </Section>
    </main>
  );
}

const fmtKm = (n: number) => `${Math.round(n * 10) / 10}km`;

function Row({ row: { name, sub, value, trend }, first }: { row: DetailRow; first: boolean }) {
  // A small ▲ in teal when better, ▼ in grey when worse, nothing when steady.
  const arrow = trend === "improving" ? { mark: "▲", color: BETTER } : trend === "declining" ? { mark: "▼", color: GREY } : null;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 16, padding: "16px 0", borderTop: first ? 0 : `1px solid ${DIVIDER}` }}>
      <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 2 }}>
        <span style={TYPE.bodyMedium}>{name}</span>
        <span style={{ ...TYPE.small, color: GREY }}>{sub}</span>
      </span>
      <span style={{ ...TYPE.bodyMedium, textAlign: "right", whiteSpace: "nowrap" }}>
        {arrow && <span style={{ color: arrow.color, fontSize: 12, marginRight: 5 }}>{arrow.mark}</span>}
        {value}
      </span>
    </div>
  );
}
