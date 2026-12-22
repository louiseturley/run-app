"use client";
// The sheet after ticking a run (designs 10–14): find it on Garmin, confirm it, or type it in.
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Sheet } from "./ui";
import { addDays, formatDay } from "@/lib/dates";
import { clock, pace, runKm } from "@/lib/format";
import { candidates, parseKm, parsePace, repCheck } from "@/lib/garmin";
import { fetchLaps, GarminFetchError, type GarminError } from "@/lib/intervals";
import { GREY, INK, LOOKS, headline, title } from "@/lib/session";
import { useStore } from "@/lib/store";
import type { GarminRun, Lap, PlannedSession } from "@/lib/types";

type View =
  | { kind: "finding" }
  | { kind: "found"; run: GarminRun; laps: Lap[] | null; rest: GarminRun[] }
  | { kind: "none" }
  | { kind: "problem"; error: GarminError }
  | { kind: "manual" };

const primary = { marginTop: 24, height: 54, border: 0, borderRadius: 999, background: INK, color: "#FFFFFF", fontSize: 16, fontWeight: 600 } as const;
const quiet = { marginTop: 6, height: 44, border: 0, background: "transparent", color: GREY, fontSize: 15, fontWeight: 500 } as const;
const h2 = { margin: "6px 0 0", fontSize: 30, lineHeight: 1.05, fontWeight: "var(--display-weight)", letterSpacing: "-0.04em" } as const;
const box = { borderRadius: 18, background: "#F2F3F0" } as const;

export function LogRunSheet({ session, onClose }: { session: PlannedSession; onClose: () => void }) {
  const { activities, refreshGarmin, saveGarminRun, saveManualRun } = useStore();
  const [view, setView] = useState<View>({ kind: "finding" });
  const [before, setBefore] = useState<View>({ kind: "none" });
  const attempt = useRef(0);
  const logged = useRef(activities);
  logged.current = activities;

  /** Show the first candidate (with its laps), or "Not on your Garmin yet". */
  const show = useCallback(async (list: GarminRun[], token: number) => {
    if (!list.length) {
      if (attempt.current === token) setView({ kind: "none" });
      return;
    }
    const [run, ...rest] = list;
    const laps = run.laps ?? (await fetchLaps(run.external_id).catch(() => null));
    if (attempt.current === token) setView({ kind: "found", run, laps, rest });
  }, []);

  const search = useCallback(async () => {
    const token = ++attempt.current;
    setView({ kind: "finding" });
    try {
      // A day either side, in case the watch and the phone disagree about midnight.
      const runs = await refreshGarmin(addDays(session.date, -1), addDays(session.date, 1));
      await show(candidates(session, runs, logged.current), token);
    } catch (e) {
      if (attempt.current === token) setView({ kind: "problem", error: e instanceof GarminFetchError ? e.code : "unreachable" });
    }
  }, [session, refreshGarmin, show]);

  useEffect(() => {
    search();
  }, [search]);

  const typeItIn = () => {
    attempt.current++; // ignore a search still running
    setBefore(view.kind === "finding" ? { kind: "none" } : view);
    setView({ kind: "manual" });
  };

  const h = headline(session);

  return (
    <Sheet label="Log your run" onClose={onClose}>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, fontWeight: 500, color: GREY, marginTop: 20 }}>
        <span>
          <span style={{ color: INK, fontWeight: 600 }}>{title(session)}</span> · {h.big}
          {h.unit}
        </span>
        <span>{formatDay(session.date)}</span>
      </div>

      {view.kind === "finding" && (
        <>
          <h2 style={h2}>Finding your run…</h2>
          <Source color={LOOKS.easy.color}>Checking your Garmin via intervals.icu</Source>
          <div role="status" aria-label="Loading" style={{ display: "flex", justifyContent: "center", gap: 8, padding: "44px 0 40px" }}>
            {[0, 0.18, 0.36].map((d) => (
              <span key={d} className="dot" style={{ width: 8, height: 8, borderRadius: 4, background: "#4B57E8", animationDelay: `${d}s` }} />
            ))}
          </div>
          <button type="button" onClick={typeItIn} style={{ ...quiet, marginTop: 0 }}>
            Enter it myself instead
          </button>
        </>
      )}

      {view.kind === "found" && (
        <Found
          session={session}
          run={view.run}
          laps={view.laps}
          onYes={() => {
            saveGarminRun(session.id, view.run, view.laps);
            onClose();
          }}
          onNo={() => show(view.rest, ++attempt.current)}
        />
      )}

      {view.kind === "none" && (
        <>
          <h2 style={h2}>Not on your Garmin yet</h2>
          <p style={{ margin: "10px 0 0", fontSize: 15, lineHeight: 1.4, color: GREY }}>
            Open Garmin Connect so your watch syncs, then check again. It usually shows up within a few minutes.
          </p>
          <button type="button" onClick={search} style={primary}>
            Check again
          </button>
          <button type="button" onClick={typeItIn} style={quiet}>
            Enter it myself
          </button>
        </>
      )}

      {view.kind === "problem" && <Problem error={view.error} onRetry={search} onTypeIn={typeItIn} />}

      {view.kind === "manual" && (
        <Manual
          onSave={(distance_km, pace_s_per_km) => {
            saveManualRun(session.id, { distance_km, pace_s_per_km });
            onClose();
          }}
          onBack={() => setView(before)}
        />
      )}
    </Sheet>
  );
}

function Source({ color, children }: { color: string; children: ReactNode }) {
  return (
    <span style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, color: GREY, marginTop: 8 }}>
      <span style={{ width: 7, height: 7, borderRadius: 4, background: color }} />
      {children}
    </span>
  );
}

function Stat({ value, unit, label }: { value: string; unit: string; label: string }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6, minWidth: 0 }}>
      <span style={{ fontSize: 30, lineHeight: 1, fontWeight: "var(--display-weight)", letterSpacing: "-0.05em", whiteSpace: "nowrap" }}>
        {value}
        {unit && <span style={{ fontSize: 13, letterSpacing: 0, marginLeft: 2 }}>{unit}</span>}
      </span>
      <span style={{ fontSize: 13, color: GREY }}>{label}</span>
    </div>
  );
}

function Found({ session, run, laps, onYes, onNo }: { session: PlannedSession; run: GarminRun; laps: Lap[] | null; onYes: () => void; onNo: () => void }) {
  const check = repCheck(session, laps);
  return (
    <>
      <h2 style={h2}>Is this your run?</h2>
      <Source color={LOOKS.interval.color}>From your Garmin · {run.start_time}</Source>
      <div style={{ ...box, display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8, marginTop: 22, padding: "18px 16px" }}>
        <Stat value={runKm(run.distance_km)} unit="km" label="Distance" />
        <Stat value={pace(run.avg_pace_s_per_km)} unit="/km" label="Avg pace" />
        <Stat value={clock(run.time_s)} unit="" label="Time" />
      </div>
      {check && (
        <div style={{ ...box, display: "flex", flexDirection: "column", gap: 6, marginTop: 10, padding: "14px 16px" }}>
          <span style={{ fontSize: 13, color: GREY }}>{check.label}</span>
          <span style={{ fontSize: 20, lineHeight: 1.2, letterSpacing: "-0.03em" }}>
            {check.paces.map((p, i) => (
              <span key={i}>
                {i > 0 && <span style={{ color: GREY }}> · </span>}
                {pace(p)}
              </span>
            ))}
            <span style={{ fontSize: 12, marginLeft: 2 }}>/km</span>
          </span>
        </div>
      )}
      <button type="button" onClick={onYes} style={primary}>
        Yes, save run
      </button>
      <button type="button" onClick={onNo} style={quiet}>
        Not this run
      </button>
    </>
  );
}

function Problem({ error, onRetry, onTypeIn }: { error: GarminError; onRetry: () => void; onTypeIn: () => void }) {
  const copy =
    error === "not_configured"
      ? { title: "Garmin isn’t connected yet", text: "Add your intervals.icu details in Vercel to bring runs in. For now, enter it yourself.", retry: false }
      : error === "offline"
        ? { title: "You’re offline", text: "Check again once you have signal, or enter it yourself.", retry: true }
        : error === "bad_key"
          ? { title: "Garmin key not accepted", text: "intervals.icu turned down the API key. Check it in Vercel. For now, enter it yourself.", retry: false }
          : { title: "Couldn’t reach your Garmin", text: "intervals.icu didn’t answer. Check again, or enter it yourself.", retry: true };
  return (
    <>
      <h2 style={h2}>{copy.title}</h2>
      <p style={{ margin: "10px 0 0", fontSize: 15, lineHeight: 1.4, color: GREY }}>{copy.text}</p>
      {copy.retry ? (
        <>
          <button type="button" onClick={onRetry} style={primary}>
            Check again
          </button>
          <button type="button" onClick={onTypeIn} style={quiet}>
            Enter it myself
          </button>
        </>
      ) : (
        <button type="button" onClick={onTypeIn} style={primary}>
          Enter it myself
        </button>
      )}
    </>
  );
}

function Manual({ onSave, onBack }: { onSave: (distanceKm: number, paceS: number) => void; onBack: () => void }) {
  const [dist, setDist] = useState("");
  const [pc, setPc] = useState("");
  const d = parseKm(dist);
  const p = parsePace(pc);
  const ready = d !== null && p !== null;

  const field = (
    id: string,
    label: string,
    value: string,
    set: (v: string) => void,
    placeholder: string,
    unit: string,
    opts: { autoFocus?: boolean; tidy?: () => void } = {},
  ) => (
    <label htmlFor={id} style={{ ...box, display: "flex", flexDirection: "column", gap: 8, minWidth: 0, padding: "14px 16px 12px" }}>
      <span style={{ fontSize: 13, color: GREY }}>{label}</span>
      <span style={{ display: "flex", alignItems: "baseline", gap: 4 }}>
        <input
          id={id}
          inputMode="decimal"
          autoComplete="off"
          autoFocus={opts.autoFocus}
          value={value}
          placeholder={placeholder}
          onChange={(e) => set(e.target.value)}
          onBlur={opts.tidy}
          style={{
            width: "100%",
            minWidth: 0,
            border: 0,
            padding: 0,
            background: "transparent",
            fontSize: 40,
            lineHeight: 1,
            fontWeight: "var(--display-weight)",
            letterSpacing: "-0.05em",
            color: INK,
            outline: "none",
          }}
        />
        <span style={{ fontSize: 14, color: GREY, flexShrink: 0 }}>{unit}</span>
      </span>
    </label>
  );

  return (
    <>
      <h2 style={h2}>Enter your run</h2>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 10, marginTop: 22 }}>
        {field("dist", "Distance", dist, setDist, "6.9", "km", { autoFocus: true })}
        {field("pace", "Average pace", pc, setPc, "m:ss", "/km", { tidy: () => p !== null && setPc(pace(p)) })}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, color: GREY, marginTop: 14, padding: "0 4px" }}>
        <span>Time</span>
        <span style={ready ? { color: INK, fontWeight: 500 } : undefined}>{ready ? clock(d * p) : "—"}</span>
      </div>
      <button
        type="button"
        disabled={!ready}
        onClick={() => ready && onSave(d, p)}
        style={ready ? primary : { ...primary, background: "rgba(14, 42, 44, 0.12)", color: "rgba(14, 42, 44, 0.45)" }}
      >
        Save run
      </button>
      <button type="button" onClick={onBack} style={quiet}>
        Back
      </button>
    </>
  );
}

/** Ticking a run opens the sheet; unticking asks first if a run was logged against it. */
export function useRunTick(): { tick: (s: PlannedSession) => void; sheet: ReactNode } {
  const { activities, toggleSession } = useStore();
  const [open, setOpen] = useState<PlannedSession | null>(null);
  const tick = (s: PlannedSession) => {
    if (s.status === "done") {
      const logged = activities.some((a) => a.planned_session_id === s.id);
      if (!logged || confirm("Untick this run? The run you logged for it will be removed.")) toggleSession(s.id);
      return;
    }
    setOpen(s);
  };
  return { tick, sheet: open ? <LogRunSheet session={open} onClose={() => setOpen(null)} /> : null };
}
