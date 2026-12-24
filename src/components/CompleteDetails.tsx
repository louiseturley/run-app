"use client";
// Workout details once a run is done (designs 22–25): what was run, plan against actual,
// and the "Found on your Garmin" banner when a run typed in by hand turns up on Garmin later.
// For Garmin runs, how it went comes from the section 2 rules (src/rules/judging.ts).
import { useEffect, useState } from "react";
import { Button, Heading, HeroNumber, RefreshIcon, Section, Stat, TYPE, TitleBlock } from "./ui";
import { useSlow } from "./useGreyBoxes";
import { addDays } from "@/lib/dates";
import { clock, pace, runKm } from "@/lib/format";
import { actualRows, hardLaps, laterFinds, needsSplitsTip, recoveriesRow, splitNote, type ActualRow } from "@/lib/garmin";
import { howItWent } from "@/lib/howItWent";
import { fetchHrTrace, fetchLaps, type HrTrace } from "@/lib/intervals";
import { GREY, GREY_2, INK, LOOKS, REST, SUBTLE, headline, isQuality, lookOf, planLine, rx, shoeOf, title, type Look } from "@/lib/session";
import { useStore } from "@/lib/store";
import type { GarminRun, Lap, PlannedSession } from "@/lib/types";

type FindState = "idle" | "checking" | "nothing" | "failed";

export function CompleteDetails({ session: s, day, onUndo }: { session: PlannedSession; day: string; onUndo: () => void }) {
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

  // Saved before its laps were ready (or while offline): get them now, so the splits aren't lost for good. The same for
  // laps that aren't the watch's own (all of them before 24 Dec 2026), so the paces match Garmin Connect.
  const noLaps = externalId !== null && !activity?.laps?.some((l) => l.from_watch);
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
      (laps) => live && laps.length && (laps[0].from_watch || !activity.laps?.length) && saveGarminRun(s.id, run, laps),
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

  // A paragraph after the splits: how it went, or for a run typed in or only ticked off, what that means.
  const story = went
    ? { head: went.headline, text: went.detail }
    : activity?.source === "garmin"
      ? null
      : {
          head: activity ? "Entered by you." : "Ticked off.",
          text: !activity
            ? "No run is saved for this one."
            : isQuality(s)
              ? `You entered the distance and average pace, so there’s no detail for each ${what} yet.`
              : "You entered the distance and average pace.",
        };
  const tip = needsSplitsTip(s, activity);
  const heartRate = activity?.source === "garmin" && (
    <div role="group" aria-label="Heart rate" style={{ marginTop: 48 }}>
      {activity.avg_hr && (
        <>
          <Heading>Heart rate</Heading>
          <p style={{ margin: "12px 0 0", ...TYPE.body }}>
            Average {activity.avg_hr}
            {activity.max_hr ? `, peaking at ${activity.max_hr}` : ""}.
          </p>
        </>
      )}
      {/* Its room is held while it loads (white), and only turns into a grey box if it takes more than a second. */}
      {trace === "loading" && <span className={slowTrace ? "skeleton fade-in" : undefined} style={{ display: "block", height: GRAPH_H + 24, borderRadius: 8, marginTop: 24 }} />}
      {hrTrace && <HrGraph trace={hrTrace} look={look} on={hrSpans(s, activity.laps)} />}
      <p style={{ margin: "24px 0 0", ...TYPE.small, color: GREY }}>From your Garmin</p>
    </div>
  );
  const undo = (
    <Button kind="text" onClick={onUndo} style={{ marginTop: 48, marginBottom: -12 }}>
      Undo complete
    </Button>
  );

  return (
    <>
      <Section first label="Session">
        {find && <FoundLater session={s} run={find} hasOwn={Boolean(activity)} onUse={(laps) => saveGarminRun(s.id, find, laps)} onKeep={() => setAsideGarminRun(find)} />}
        <TitleBlock over={day} right={<span style={{ color: look.text }}>Complete</span>}>
          {title(s)} · <span style={{ color: GREY }}>{shoeOf(s).short}</span>
        </TitleBlock>
        <HeroNumber value={h.big} unit={h.unit} />
        {stats.length > 0 && (
          <div style={{ ...(stats.length > 3 ? { display: "flex", justifyContent: "space-between", gap: 8 } : { display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))" }), marginTop: 28 }}>
            {stats.map((c) => (
              <Stat key={c.label} value={c.value} unit={c.unit} smallUnit label={c.label} />
            ))}
          </div>
        )}
      </Section>

      <Section band={false} style={{ paddingTop: 24 }}>
        {/* The switch is taller than the heading, so the row keeps the same height with and without it. */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", height: 24 }}>
          <Heading>Splits</Heading>
          {canSwitch && <RecoverySwitch on={showRecoveries} onToggle={() => setShowRecoveries((v) => !v)} />}
        </div>
        <Splits rows={rows} average={average} look={look} />
        <p style={{ margin: "16px 0 0", ...TYPE.small, color: GREY }}>Plan: {planLine(s)}</p>

        {story && (
          <div role="group" aria-label="How it went" style={{ marginTop: 68 }}>
            <Heading>{story.head}</Heading>
            {story.text && <p style={{ margin: "8px 0 0", ...TYPE.body }}>{story.text}</p>}
          </div>
        )}
        {activity?.source !== "garmin" && !find && (
          <>
            <Button kind="outline" onClick={findOnGarmin} disabled={findState === "checking"} dim style={{ marginTop: 16 }}>
              <RefreshIcon />
              {findState === "checking" ? "Checking…" : "Find it on my Garmin"}
            </Button>
            {(findState === "nothing" || findState === "failed") && (
              <span role="status" style={{ ...TYPE.small, color: GREY, marginTop: 8 }}>
                {findState === "nothing" ? "Not on your Garmin yet." : "Couldn’t reach your Garmin. Try again in a moment."}
              </span>
            )}
          </>
        )}
        {!tip && heartRate}
        {!tip && undo}
      </Section>

      {tip && (
        <Section band={false} style={{ paddingTop: 20 }}>
          <div role="group" aria-label="Next time">
            <Heading>For splits next time</Heading>
            <p style={{ margin: "12px 0 0", ...TYPE.body }}>
              Run it as a workout on your watch, or press lap at the start and end of each {what}. The app then fills this in from your Garmin.
            </p>
          </div>
          {heartRate}
          {undo}
        </Section>
      )}
    </>
  );
}

/** "4:27/km" and "2:40" out of a row, whichever way round they are (time trials and the race lead with the time). */
function split(row: ActualRow): { pace: string; secs: number; time: string } | null {
  if (!row.actual) return null;
  const parts = [row.actual.main, row.actual.sub];
  const perKm = parts.find((p) => p.endsWith("/km"))?.replace("/km", "") ?? "";
  const [m, sec] = perKm.split(":").map(Number);
  return { pace: perKm, secs: perKm ? m * 60 + sec : 0, time: parts.find((p) => p && !p.endsWith("/km")) ?? "" };
}

const STEP_W = 88;
const TIME_W = 44;

/** Each step as a bar: the quicker the pace, the longer the bar. The quickest fills the width. */
function Splits({ rows, average, look }: { rows: ActualRow[]; average: ActualRow | null; look: Look }) {
  const splits = rows.map(split);
  const quickest = Math.min(...splits.flatMap((x) => (x?.secs ? [x.secs] : [])));
  const cell = { ...TYPE.smallMedium, whiteSpace: "nowrap" } as const;
  const dash = <span style={{ color: GREY_2, fontWeight: 400 }}>—</span>;
  return (
    <div role="table" aria-label="Splits" style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 16 }}>
      <div role="row" style={{ display: "flex", gap: 8, marginBottom: 4, ...TYPE.small, color: GREY }}>
        <span role="columnheader" style={{ width: STEP_W }}>
          Step
        </span>
        <span role="columnheader" style={{ flex: 1, paddingLeft: 12 }}>
          Pace per km
        </span>
        <span role="columnheader">Time</span>
      </div>
      {rows.map((r, i) => {
        const x = splits[i];
        const work = r.color !== REST;
        return (
          <div role="row" key={i} style={{ display: "flex", alignItems: "center", gap: 8, height: 40 }}>
            <span role="cell" style={{ ...cell, width: STEP_W, flexShrink: 0 }}>
              {r.label}
            </span>
            <span role="cell" style={{ flex: 1, minWidth: 0, display: "flex" }}>
              {x?.pace ? (
                <span
                  className="split"
                  style={{ ...cell, width: `${(quickest / x.secs) * 100}%`, minWidth: 80, height: 40, padding: "0 12px", borderRadius: 4, background: work ? look.pale : SUBTLE, fontWeight: work ? 600 : 500, display: "flex", alignItems: "center", gap: 4 }}
                >
                  {x.pace}
                  {r === average && <span style={{ color: GREY }}>avg</span>}
                </span>
              ) : (
                <span style={{ ...cell, padding: "0 12px" }}>{dash}</span>
              )}
            </span>
            <span role="cell" style={{ ...cell, minWidth: TIME_W, textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
              {x?.time || dash}
            </span>
          </div>
        );
      })}
    </div>
  );
}

/** "Show recoveries", beside the Splits heading. The whole label is tappable. */
function RecoverySwitch({ on, onToggle }: { on: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={onToggle}
      style={{ ...TYPE.small, height: 44, display: "flex", alignItems: "center", gap: 8, padding: 0, border: 0, background: "transparent", color: GREY }}
    >
      Show recoveries
      <span aria-hidden="true" style={{ width: 44, height: 24, padding: 2, borderRadius: 12, background: on ? INK : "var(--switch-off)", transition: "background 0.2s" }}>
        <span className="seg-pill" style={{ display: "block", width: 20, height: 20, borderRadius: 10, background: "#FFFFFF", transform: `translateX(${on ? 20 : 0}px)` }} />
      </span>
    </button>
  );
}

/** When each rep started and ended (seconds from the start), from the laps. */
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

/** The parts of the run drawn in its colour on the graph: the reps, or for easy and long runs all but the rests between strides. */
function hrSpans(s: PlannedSession, laps: Lap[] | null): [number, number][] {
  const hard = workSpans(laps, hardLaps(rx(s), laps));
  if (isQuality(s)) return hard;
  return hard.length ? [[0, hard[0][0]], ...hard] : [[0, Infinity]];
}

const GRAPH_H = 112;
const BARS = 80;

/** Heart rate over the whole run, as thin bars. */
function HrGraph({ trace, look, on }: { trace: HrTrace; look: Look; on: [number, number][] }) {
  const end = trace.t[trace.t.length - 1] || 1;
  const lo = Math.floor((Math.min(...trace.hr) - 5) / 10) * 10;
  const hi = Math.ceil((Math.max(...trace.hr) + 5) / 10) * 10;
  const wide = end / BARS;
  let last = trace.hr[0];
  const bars = Array.from({ length: BARS }, (_, i) => {
    const from = i * wide;
    const to = from + wide;
    const inside = trace.hr.filter((_, j) => trace.t[j] >= from && (trace.t[j] < to || i === BARS - 1));
    // A gap in the trace carries on from the bar before.
    if (inside.length) last = inside.reduce((a, b) => a + b, 0) / inside.length;
    // In colour when most of it is a rep, or a rep too short to fill one (a stride) has its middle here.
    const lit = on.some(([a, b]) => Math.min(b, to) - Math.max(a, from) > wide / 2 || ((a + b) / 2 >= from && (a + b) / 2 < to));
    return { h: (last - lo) / (hi - lo), lit };
  });
  const color = look === LOOKS.race ? look.pale : look.color;
  const axis = { ...TYPE.tiny, color: GREY } as const;
  return (
    <div style={{ display: "grid", gridTemplateColumns: "24px minmax(0, 1fr)", columnGap: 8, marginTop: 24 }}>
      <div style={{ ...axis, display: "flex", flexDirection: "column", justifyContent: "space-between", height: GRAPH_H }}>
        <span>{hi}</span>
        <span>{lo}</span>
      </div>
      <div role="img" aria-label={`Heart rate over the run, from ${Math.min(...trace.hr)} to ${Math.max(...trace.hr)}bpm`} style={{ display: "flex", alignItems: "flex-end", gap: 1, height: GRAPH_H }}>
        {bars.map((b, i) => (
          <span key={i} style={{ flex: 1, minWidth: 0, height: `${(b.h * 100).toFixed(1)}%`, background: b.lit ? color : REST }} />
        ))}
      </div>
      <div style={{ ...axis, gridColumn: 2, display: "flex", justifyContent: "space-between", marginTop: 8 }}>
        <span>0min</span>
        <span>{Math.round(end / 120)}min</span>
        <span>{Math.round(end / 60)}min</span>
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
    <section aria-label="Garmin run found" style={{ marginBottom: 32, padding: 20, borderRadius: 16, background: INK, color: "#FFFFFF" }}>
      <span style={{ ...TYPE.small, color: "rgba(255, 255, 255, 0.75)" }}>Found on your Garmin · {run.start_time}</span>
      <p style={{ margin: "4px 0 16px", ...TYPE.h20 }}>
        {runKm(run.distance_km)}km at {pace(run.avg_pace_s_per_km)}/km{splitNote(session, laps)}.
      </p>
      <div style={{ display: "flex", gap: 8 }}>
        <button type="button" onClick={() => onUse(laps)} disabled={loading} style={{ ...TYPE.bodyMedium, height: 48, padding: "0 20px", border: 0, borderRadius: 999, background: "#FFFFFF", color: INK, opacity: loading ? 0.6 : 1 }}>
          Use Garmin run
        </button>
        <button type="button" onClick={onKeep} style={{ ...TYPE.bodyMedium, height: 48, padding: "0 20px", border: 0, background: "transparent", color: "#FFFFFF" }}>
          {hasOwn ? "Keep mine" : "Not this run"}
        </button>
      </div>
    </section>
  );
}
