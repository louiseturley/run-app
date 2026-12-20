"use client";
// Workout details once a run is done (designs 22–25): what was run, plan against actual,
// and the "Found on your Garmin" banner when a run typed in by hand turns up on Garmin later.
// Verdicts and "How it went" for Garmin runs come in stage 3.
import { useEffect, useState } from "react";
import { TickButton } from "./ui";
import { addDays } from "@/lib/dates";
import { clock, km, pace } from "@/lib/format";
import { actualRows, laterFinds, needsSplitsTip, splitNote, type ActualRow } from "@/lib/garmin";
import { fetchLaps } from "@/lib/intervals";
import { DIVIDER, GREY, INK, LOOKS, headline, isQuality, lookOf, rx, shoeOf, title } from "@/lib/session";
import { useStore } from "@/lib/store";
import type { GarminRun, Lap, PlannedSession } from "@/lib/types";

type FindState = "idle" | "checking" | "nothing" | "failed";

export function CompleteDetails({ session: s, onTick }: { session: PlannedSession; onTick: () => void }) {
  const { activities, garminRuns, refreshGarmin, saveGarminRun, setAsideGarminRun } = useStore();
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
  if (activity?.distance_km) stats.push({ value: km(activity.distance_km), unit: "km", label: "Distance" });
  if (activity?.avg_pace_s_per_km) stats.push({ value: pace(activity.avg_pace_s_per_km), unit: "/km", label: "Avg pace" });
  if (activity?.time_s) stats.push({ value: clock(activity.time_s), unit: "", label: "Time" });
  if (activity?.avg_hr) stats.push({ value: String(activity.avg_hr), unit: "bpm", label: "Avg HR" });

  const rows = actualRows(s, activity);
  const what = rx(s).type === "interval" ? "rep" : "block";

  return (
    <>
      {find && <FoundLater session={s} run={find} hasOwn={Boolean(activity)} onUse={(laps) => saveGarminRun(s.id, find, laps)} onKeep={() => setAsideGarminRun(find)} />}

      <section aria-label="Session" style={{ display: "flex", flexDirection: "column", marginTop: find ? 28 : 30 }}>
        <span style={{ fontSize: 13, fontWeight: 600, color: look.color === LOOKS.easy.color ? "#5A63D0" : look.color, marginBottom: 10 }}>Complete</span>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, fontWeight: 500, color: GREY }}>
          <span>
            <span style={{ color: INK, fontWeight: 600 }}>{title(s)}</span> · ran in {shoeOf(s).short}
          </span>
          {activity?.time_s ? <span>{clock(activity.time_s)}</span> : null}
        </div>
        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", marginTop: 8 }}>
          <h1 style={{ margin: 0, fontSize: h.big.length >= 6 ? 70 : 84, lineHeight: 0.95, fontWeight: 400, letterSpacing: "-0.065em" }}>
            {h.big}
            <span style={{ fontSize: 24, letterSpacing: "-0.02em", marginLeft: 4 }}>{h.unit}</span>
          </h1>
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
                <span style={{ fontSize: 26, lineHeight: 1, fontWeight: 400, letterSpacing: "-0.05em", whiteSpace: "nowrap" }}>
                  {c.value}
                  {c.unit && <span style={{ fontSize: 12, letterSpacing: 0, marginLeft: 2 }}>{c.unit}</span>}
                </span>
                <span style={{ fontSize: 12, color: GREY }}>{c.label}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      {activity?.source !== "garmin" && (
        <section aria-label="How it went" style={{ marginTop: 24, padding: 18, borderRadius: 22, background: "#E3E5F8", display: "flex", flexDirection: "column", gap: 6 }}>
          <span style={{ fontSize: 13, color: GREY }}>How it went</span>
          <span style={{ fontSize: 24, lineHeight: 1.15, letterSpacing: "-0.03em" }}>{activity ? "Entered by you." : "Ticked off."}</span>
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
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, fontWeight: 600, marginBottom: 6 }}>
          <span>Step by step</span>
          <span style={{ color: GREY, fontWeight: 500 }}>Plan · Actual</span>
        </div>
        <ol style={{ listStyle: "none", margin: 0, padding: 0 }}>
          {rows.map((r, i) => (
            <ActualStep key={i} row={r} />
          ))}
        </ol>
        <div style={{ borderTop: `1px solid ${DIVIDER}` }} />
      </section>

      {needsSplitsTip(s, activity) && (
        <section aria-label="Next time" style={{ marginTop: 28, display: "flex", flexDirection: "column", gap: 8 }}>
          <span style={{ fontSize: 13, fontWeight: 600 }}>For splits next time</span>
          <p style={{ margin: 0, paddingLeft: 14, borderLeft: "2px solid #E2E5DF", fontSize: 14, lineHeight: 1.45, color: GREY }}>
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
          <span style={{ fontSize: 13, color: GREY }}>From your Garmin</span>
        </section>
      )}
    </>
  );
}

function ActualStep({ row }: { row: ActualRow }) {
  return (
    <li style={{ display: "flex", gap: 14, padding: "13px 0", borderTop: `1px solid ${DIVIDER}` }}>
      <span aria-hidden="true" style={{ width: row.work ? 6 : 4, borderRadius: 2, background: row.color, flexShrink: 0 }} />
      <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 4 }}>
        <span style={{ fontSize: 17, letterSpacing: "-0.02em" }}>{row.label}</span>
        <span style={{ fontSize: 13, color: GREY }}>{row.plan}</span>
      </span>
      <span style={{ flexShrink: 0, display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 5 }}>
        <span style={{ fontSize: 17, letterSpacing: "-0.02em" }}>{row.actual ? row.actual.main : <span style={{ color: "rgba(14, 42, 44, 0.35)" }}>—</span>}</span>
        {row.actual?.sub && <span style={{ fontSize: 13, color: GREY }}>{row.actual.sub}</span>}
      </span>
    </li>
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
        {km(run.distance_km)}km at {pace(run.avg_pace_s_per_km)}/km{splitNote(session, laps)}.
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
