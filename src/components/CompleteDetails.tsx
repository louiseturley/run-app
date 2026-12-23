"use client";
// Workout details once a run is done (designs 22–25): what was run, plan against actual,
// and the "Found on your Garmin" banner when a run typed in by hand turns up on Garmin later.
// For Garmin runs, "How it went" and the rep pills come from the section 2 rules (src/rules/judging.ts),
// and a small heart rate graph sits under the heart rate line.
import { useEffect, useRef, useState } from "react";
import { BigNumber, HeroNumber, Numbers, TickButton } from "./ui";
import { useSlow } from "./useGreyBoxes";
import { addDays } from "@/lib/dates";
import { clock, pace, runKm } from "@/lib/format";
import { actualRows, hardLaps, laterFinds, needsSplitsTip, recoveriesRow, splitNote, type ActualRow } from "@/lib/garmin";
import { howItWent } from "@/lib/howItWent";
import { fetchHrTrace, fetchLaps, type HrTrace } from "@/lib/intervals";
import { DIVIDER, GREY, INK, LOOKS, headline, isQuality, lookOf, rx, shoeOf, title, inkAlpha } from "@/lib/session";
import { useStore } from "@/lib/store";
import type { GarminRun, Lap, PlannedSession } from "@/lib/types";

type FindState = "idle" | "checking" | "nothing" | "failed";

export function CompleteDetails({ session: s, onTick }: { session: PlannedSession; onTick: () => void }) {
  const { sessions, activities, garminRuns, refreshGarmin, saveGarminRun, setAsideGarminRun } = useStore();
  const activity = activities.find((a) => a.planned_session_id === s.id) ?? null;
  const look = lookOf(s);
  const h = headline(s);

  // A Garmin run for this day that isn't saved yet: offer it when the run was typed in, or never logged.
  const find = activity?.source === "garmin" ? null : (laterFinds(s, garminRuns, activities)[0] ?? null);
  const [findState, setFindState] = useState<FindState>("idle");

  const findOnGarmin = async () => {
    setFindState("checking");
    try {
      const runs = await refreshGarmin(addDays(s.date, -1), addDays(s.date, 1));
      setFindState(laterFinds(s, runs, activities).length ? "idle" : "nothing");
    } catch {
      setFindState("failed");
    }
  };

  const stats: { value: string; unit: string; label: string }[] = [];
  if (activity?.distance_km) stats.push({ value: runKm(activity.distance_km), unit: "km", label: "Distance" });
  if (activity?.avg_pace_s_per_km) stats.push({ value: pace(activity.avg_pace_s_per_km), unit: "/km", label: "Avg pace" });
  if (activity?.time_s) stats.push({ value: clock(activity.time_s), unit: "", label: "Time" });
  if (activity?.avg_hr) stats.push({ value: String(activity.avg_hr), unit: "bpm", label: "Avg HR" });

  // Heart rate over time, from intervals.icu, for the graph (and long-run drift).
  const externalId = activity?.source === "garmin" ? activity.external_id : null;
  const [trace, setTrace] = useState<HrTrace | null | "loading">(externalId ? "loading" : null);
  useEffect(() => {
    if (!externalId) return setTrace(null);
    let live = true;
    setTrace("loading");
    fetchHrTrace(externalId).then(
      (t) => live && setTrace(t),
      () => live && setTrace(null),
    );
    return () => {
      live = false;
    };
  }, [externalId]);

  // Saved before its laps were ready (or while offline): get them now, so the splits aren't lost for good.
  const noLaps = externalId !== null && !activity?.laps?.length;
  useEffect(() => {
    if (!noLaps || !activity) return;
    let live = true;
    const run: GarminRun = {
      external_id: externalId,
      date: activity.date,
      start_time: "",
      distance_km: activity.distance_km ?? 0,
      time_s: activity.time_s ?? 0,
      avg_pace_s_per_km: activity.avg_pace_s_per_km ?? 0,
      avg_hr: activity.avg_hr,
      max_hr: activity.max_hr,
    };
    fetchLaps(externalId).then(
      (laps) => live && laps.length && saveGarminRun(s.id, run, laps),
      () => {},
    );
    return () => {
      live = false;
    };
    // Once per run: saving the laps changes the activity, which mustn't start it again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalId, noLaps]);
  const hrTrace = trace && trace !== "loading" ? trace : null;
  const slowTrace = useSlow(trace === "loading");

  // The recoveries are hidden to start with, so the reps read at a glance: one average row stands in for them, after the last rep.
  // A single recovery has nothing to average, so it always shows. With no laps there's nothing to switch on.
  const [showRecoveries, setShowRecoveries] = useState(false);
  const allRows = actualRows(s, activity);
  const average = recoveriesRow(s, activity);
  const canSwitch = Boolean(average?.actual);
  const hidden = average !== null && !(canSwitch && showRecoveries);
  const afterReps = allRows.findLastIndex((r) => r.work || r.recovery) + 1;
  const rows = hidden ? [...allRows.slice(0, afterReps).filter((r) => !r.recovery), average, ...allRows.slice(afterReps)] : allRows;
  const what = rx(s).type === "interval" ? "rep" : "block";
  const went = activity ? howItWent(s, activity, hrTrace?.hr ?? null, sessions) : null;

  return (
    <>
      {find && <FoundLater session={s} run={find} hasOwn={Boolean(activity)} onUse={(laps) => saveGarminRun(s.id, find, laps)} onKeep={() => setAsideGarminRun(find)} />}

      <section aria-label="Session" style={{ display: "flex", flexDirection: "column", marginTop: find ? 28 : 24 }}>
        <span style={{ fontSize: 13, fontWeight: 600, color: look.color === LOOKS.easy.color ? "#4B57E8" : look.color, marginBottom: 10 }}>Complete</span>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, fontWeight: 500, color: GREY }}>
          <span>
            <span style={{ color: INK, fontWeight: 600 }}>{title(s)}</span> · {shoeOf(s).short}
          </span>
        </div>
        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", marginTop: 8 }}>
          <HeroNumber value={h.big} unit={h.unit} />
          <TickButton done color={look.color} onClick={onTick} label={title(s).toLowerCase()} style={{ marginBottom: 6 }} />
        </div>
        {stats.length > 0 && (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: `repeat(${stats.length}, minmax(0, 1fr))`,
              gap: 8,
              marginTop: 26,
              paddingBottom: 24,
              borderBottom: `1px solid ${DIVIDER}`,
            }}
          >
            {stats.map((c) => (
              <div key={c.label} style={{ display: "flex", flexDirection: "column", gap: 6, minWidth: 0 }}>
                <BigNumber value={c.value} unit={c.unit} size={stats.length > 3 ? 23 : 26} spacing="-0.05em" unitSize={12} />
                <span style={{ fontSize: 12, color: GREY }}>{c.label}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      {went && (
        <section aria-label="How it went" style={{ marginTop: 24, display: "flex", flexDirection: "column", gap: 6 }}>
          <span style={{ fontSize: 13, color: GREY }}>How it went</span>
          <span style={{ fontSize: 24, lineHeight: 1.15, fontWeight: "var(--display-weight)", letterSpacing: "-0.03em" }}>
            <Numbers>{went.headline}</Numbers>
          </span>
          {went.detail && <span style={{ fontSize: 14, lineHeight: 1.4, color: GREY }}>{went.detail}</span>}
        </section>
      )}

      {activity?.source !== "garmin" && (
        <section aria-label="How it went" style={{ marginTop: 24, display: "flex", flexDirection: "column", gap: 6 }}>
          <span style={{ fontSize: 13, color: GREY }}>How it went</span>
          <span style={{ fontSize: 24, lineHeight: 1.15, fontWeight: "var(--display-weight)", letterSpacing: "-0.03em" }}>{activity ? "Entered by you." : "Ticked off."}</span>
          <span style={{ fontSize: 14, lineHeight: 1.4, color: GREY }}>
            {!activity
              ? "No run is saved for this one."
              : isQuality(s)
                ? `You entered the distance and average pace, so there’s no detail for each ${what} yet.`
                : "You entered the distance and average pace."}
          </span>
          {!find && (
            <>
              <button
                type="button"
                onClick={findOnGarmin}
                disabled={findState === "checking"}
                style={{
                  marginTop: 12,
                  alignSelf: "flex-start",
                  height: 44,
                  padding: "0 18px",
                  border: `1.5px solid ${INK}`,
                  borderRadius: 999,
                  background: "transparent",
                  color: INK,
                  fontSize: 14,
                  fontWeight: 600,
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  opacity: findState === "checking" ? 0.5 : 1,
                }}
              >
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M20 11a8 8 0 1 0-2.3 5.7" />
                  <path d="M20 5v6h-6" />
                </svg>
                {findState === "checking" ? "Checking…" : "Find it on my Garmin"}
              </button>
              {(findState === "nothing" || findState === "failed") && (
                <span role="status" style={{ fontSize: 13, color: GREY, marginTop: 4 }}>
                  {findState === "nothing" ? "Not on your Garmin yet." : "Couldn’t reach your Garmin. Try again in a moment."}
                </span>
              )}
            </>
          )}
        </section>
      )}

      <section aria-label="Planned and actual" style={{ marginTop: 32 }}>
        {/* The switch is taller than the text, so it's pulled up to keep the heading where it was. */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 13, fontWeight: 600, ...(canSwitch ? { marginTop: -8 } : { marginBottom: 6 }) }}>
          <span>Step by step</span>
          {canSwitch ? <RecoverySwitch on={showRecoveries} onToggle={() => setShowRecoveries((v) => !v)} /> : <span style={{ color: GREY, fontWeight: 500 }}>You ran</span>}
        </div>
        <ol style={{ listStyle: "none", margin: 0, padding: 0 }}>
          {rows.map((r, i) => (
            <ActualStep key={i} row={r} avg={r === average} />
          ))}
        </ol>
        <div style={{ borderTop: `1px solid ${DIVIDER}` }} />
      </section>

      {needsSplitsTip(s, activity) && (
        <section aria-label="Next time" style={{ marginTop: 28, display: "flex", flexDirection: "column", gap: 8 }}>
          <span style={{ fontSize: 13, fontWeight: 600 }}>For splits next time</span>
          <p style={{ margin: 0, fontSize: 15, lineHeight: 1.45, color: INK }}>
            Run it as a workout on your watch, or press lap at the start and end of each {what}. The app then fills this in from your Garmin.
          </p>
        </section>
      )}

      {activity?.source === "garmin" && (
        <section aria-label="Heart rate" style={{ marginTop: 28, display: "flex", flexDirection: "column", gap: 8 }}>
          {activity.avg_hr && (
            <>
              <span style={{ fontSize: 13, fontWeight: 600 }}>Heart rate</span>
              <span style={{ fontSize: 15, lineHeight: 1.4 }}>
                Average {activity.avg_hr}
                {activity.max_hr ? `, peaking at ${activity.max_hr}` : ""}.
              </span>
            </>
          )}
          {/* Its room is held while it loads (white), and only turns into a grey box if it takes more than a second. */}
          {trace === "loading" && <span className={slowTrace ? "skeleton fade-in" : undefined} style={{ display: "block", height: GRAPH_H + 24, borderRadius: 8, marginTop: 8 }} />}
          {hrTrace && <HrGraph trace={hrTrace} work={workSpans(activity.laps, hardLaps(rx(s), activity.laps))} tint={look.tint} />}
          <span style={{ fontSize: 13, color: GREY }}>From your Garmin</span>
        </section>
      )}
    </>
  );
}

function ActualStep({ row, avg }: { row: ActualRow; avg?: boolean }) {
  return (
    <li style={{ display: "flex", gap: 14, padding: "13px 0", borderTop: `1px solid ${DIVIDER}` }}>
      <span aria-hidden="true" style={{ width: 3, borderRadius: 2, background: row.color, flexShrink: 0 }} />
      <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 4 }}>
        <span style={{ fontSize: 16, fontWeight: 600, letterSpacing: "-0.01em" }}>{row.label}</span>
        <span style={{ fontSize: 14, color: GREY }}>{row.plan}</span>
      </span>
      <span style={{ flexShrink: 0, display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 5 }}>
        <span style={{ fontSize: 16, fontWeight: 500, fontVariantNumeric: "tabular-nums" }}>
          {row.actual ? row.actual.main : <span style={{ color: inkAlpha(0.35) }}>—</span>}
          {avg && row.actual && <span style={{ fontSize: 13 }}> avg</span>}
        </span>
        {row.actual?.sub && <span style={{ fontSize: 14, color: GREY, fontVariantNumeric: "tabular-nums" }}>{row.actual.sub}</span>}
      </span>
    </li>
  );
}

/** "Show recoveries", beside the Step by step heading. The whole label is tappable. */
function RecoverySwitch({ on, onToggle }: { on: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={onToggle}
      style={{ height: 44, display: "flex", alignItems: "center", gap: 10, padding: 0, border: 0, background: "transparent", color: GREY, fontSize: 13, fontWeight: 500 }}
    >
      Show recoveries
      <span aria-hidden="true" style={{ width: 44, height: 26, boxSizing: "border-box", padding: 3, borderRadius: 13, background: on ? INK : "var(--switch-off)", transition: "background 0.2s" }}>
        <span className="seg-pill" style={{ display: "block", width: 20, height: 20, borderRadius: 10, background: "#FFFFFF", transform: `translateX(${on ? 18 : 0}px)` }} />
      </span>
    </button>
  );
}

/** When each rep started and ended (seconds from the start), from the laps, to shade them on the graph. */
function workSpans(laps: Lap[] | null, work: Lap[]): [number, number][] {
  if (!laps) return [];
  const spans: [number, number][] = [];
  let t = 0;
  for (const l of laps) {
    if (work.includes(l)) spans.push([t, t + l.time_s]);
    t += l.time_s;
  }
  return spans;
}

const GRAPH_H = 112;

/** Heart rate over the whole run, with the reps shaded in the session tint. */
function HrGraph({ trace, work, tint }: { trace: HrTrace; work: [number, number][]; tint: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    setW(el.clientWidth);
    return () => ro.disconnect();
  }, []);

  const end = trace.t[trace.t.length - 1] || 1;
  // A light 3-point average, so the line reads smoothly.
  const hr = trace.hr.map((h, i, a) => (a[i - 1] ?? h) / 4 + h / 2 + (a[i + 1] ?? h) / 4);
  const lo = Math.floor((Math.min(...trace.hr) - 5) / 10) * 10;
  const hi = Math.ceil((Math.max(...trace.hr) + 5) / 10) * 10;
  const pad = 4;
  const x = (t: number) => (t / end) * w;
  const yHr = (h: number) => pad + (1 - (h - lo) / (hi - lo)) * (GRAPH_H - pad * 2);

  const path = (ys: (number | null)[]) => {
    let d = "";
    let pen = false;
    ys.forEach((y, i) => {
      if (y === null) return void (pen = false);
      d += `${pen ? "L" : "M"}${x(trace.t[i]).toFixed(1)},${y.toFixed(1)} `;
      pen = true;
    });
    return d;
  };
  const hrLine = path(hr.map(yHr));
  const axis = { fontSize: 12, color: GREY, fontVariantNumeric: "tabular-nums" } as const;
  return (
    <div style={{ marginTop: 8 }}>
      <div style={{ display: "grid", gridTemplateColumns: "26px 1fr", columnGap: 8 }}>
        <div style={{ ...axis, display: "flex", flexDirection: "column", justifyContent: "space-between", height: GRAPH_H }}>
          <span style={{ lineHeight: 1 }}>{hi}</span>
          <span style={{ lineHeight: 1 }}>{lo}</span>
        </div>
        <div ref={box} style={{ height: GRAPH_H, minWidth: 0 }}>
          {w > 0 && (
            <svg width={w} height={GRAPH_H} role="img" aria-label={`Heart rate over the run, from ${Math.min(...trace.hr)} to ${Math.max(...trace.hr)}bpm`} style={{ display: "block", overflow: "visible" }}>
              {work.map(([a, b], i) => (
                <rect key={i} x={x(a)} y={0} width={Math.max(x(b) - x(a), 2)} height={GRAPH_H} rx={5} style={{ fill: tint }} opacity={0.45} />
              ))}
              <line x1={0} x2={w} y1={GRAPH_H - 0.5} y2={GRAPH_H - 0.5} style={{ stroke: DIVIDER }} />
              <path d={hrLine} fill="none" style={{ stroke: INK }} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            </svg>
          )}
        </div>
        <div style={{ ...axis, gridColumn: 2, display: "flex", justifyContent: "space-between", marginTop: 6 }}>
          <span>0min</span>
          <span>{Math.round(end / 120)}min</span>
          <span>{Math.round(end / 60)}min</span>
        </div>
      </div>
    </div>
  );
}

/** Design 25: a dark card above the session. */
function FoundLater({
  session,
  run,
  hasOwn,
  onUse,
  onKeep,
}: {
  session: PlannedSession;
  run: GarminRun;
  hasOwn: boolean;
  onUse: (laps: Lap[] | null) => void;
  onKeep: () => void;
}) {
  const [laps, setLaps] = useState<Lap[] | null>(run.laps ?? null);
  const [loading, setLoading] = useState(!run.laps);
  useEffect(() => {
    let live = true;
    if (!run.laps) {
      setLoading(true);
      fetchLaps(run.external_id)
        .then((l) => live && setLaps(l), () => {})
        .finally(() => live && setLoading(false));
    }
    return () => {
      live = false;
    };
  }, [run]);

  return (
    <section aria-label="Garmin run found" style={{ marginTop: 20, padding: "16px 18px", borderRadius: 22, background: INK, color: "#FFFFFF", display: "flex", flexDirection: "column", gap: 6 }}>
      <span style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, color: "rgba(255, 255, 255, 0.75)" }}>
        <span style={{ width: 7, height: 7, borderRadius: 4, background: LOOKS.interval.color }} />
        Found on your Garmin · {run.start_time}
      </span>
      <span style={{ fontSize: 20, lineHeight: 1.2, letterSpacing: "-0.02em" }}>
        {runKm(run.distance_km)}km at {pace(run.avg_pace_s_per_km)}/km{splitNote(session, laps)}.
      </span>
      <div style={{ display: "flex", gap: 10, marginTop: 8 }}>
        <button
          type="button"
          onClick={() => onUse(laps)}
          disabled={loading}
          style={{ height: 44, padding: "0 18px", border: 0, borderRadius: 999, background: "#FFFFFF", color: INK, fontSize: 14, fontWeight: 600, opacity: loading ? 0.6 : 1 }}
        >
          Use Garmin run
        </button>
        <button type="button" onClick={onKeep} style={{ height: 44, padding: "0 14px", border: 0, background: "transparent", color: "#FFFFFF", fontSize: 14, fontWeight: 500 }}>
          {hasOwn ? "Keep mine" : "Not this run"}
        </button>
      </div>
    </section>
  );
}
