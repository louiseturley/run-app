"use client";
// The sheet after ticking a run (designs 10–14): find it on Garmin, confirm it, or type it in.
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Button, ConfirmSheet, Sheet, SheetBody, SheetButtons, SheetHead, Stat, TYPE, TextField } from "./ui";
import { addDays, formatDay } from "@/lib/dates";
import { clock, pace, runKm } from "@/lib/format";
import { candidates, parseKm, parsePace, repCheck } from "@/lib/garmin";
import { fetchLaps, GarminFetchError, type GarminError } from "@/lib/intervals";
import { GREY, GREY_2, INK, SUBTLE, headline, title } from "@/lib/session";
import { useStore } from "@/lib/store";
import type { GarminRun, Lap, PlannedSession } from "@/lib/types";

type View =
  | { kind: "finding" }
  | { kind: "found"; run: GarminRun; laps: Lap[] | null; rest: GarminRun[] }
  | { kind: "none" }
  | { kind: "problem"; error: GarminError }
  | { kind: "manual" };

/** What the sheet is about: "Intervals · 5×600m", and the day. */
function about(s: PlannedSession) {
  const h = headline(s);
  return { over: `${title(s)} · ${h.big}${h.unit}`, right: formatDay(s.date) };
}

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

  const top = about(session);

  return (
    <Sheet label="Log your run" onClose={onClose}>
      <SheetBody view={view.kind === "found" ? view.run.external_id : view.kind}>
      {view.kind === "finding" && (
        <>
          <SheetHead {...top} title="Finding your run…" note="Checking your Garmin via intervals.icu" />
          <div role="status" aria-label="Loading" style={{ display: "flex", justifyContent: "center", gap: 8, padding: "24px 0" }}>
            {[0, 0.18, 0.36].map((d) => (
              <span key={d} className="dot" style={{ width: 8, height: 8, borderRadius: 4, background: INK, animationDelay: `${d}s` }} />
            ))}
          </div>
          <Button kind="text" onClick={typeItIn}>
            Enter it myself instead
          </Button>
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
          <SheetHead {...top} title="Not on your Garmin yet" text="Open Garmin Connect so your watch syncs, then check again. It usually shows up within a few minutes." />
          <SheetButtons>
            <Button onClick={search}>Check again</Button>
            <Button kind="text" onClick={typeItIn}>
              Enter it myself
            </Button>
          </SheetButtons>
        </>
      )}

      {view.kind === "problem" && <Problem top={top} error={view.error} onRetry={search} onTypeIn={typeItIn} />}

      {view.kind === "manual" && (
        <Manual
          top={top}
          onSave={(distance_km, pace_s_per_km) => {
            saveManualRun(session.id, { distance_km, pace_s_per_km });
            onClose();
          }}
          onBack={() => setView(before)}
        />
      )}
      </SheetBody>
    </Sheet>
  );
}

type Top = ReturnType<typeof about>;

function Found({ session, run, laps, onYes, onNo }: { session: PlannedSession; run: GarminRun; laps: Lap[] | null; onYes: () => void; onNo: () => void }) {
  const check = repCheck(session, laps);
  return (
    <>
      <SheetHead {...about(session)} title="Is this your run?" note={`From your Garmin · ${run.start_time}`} />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))" }}>
        <Stat value={runKm(run.distance_km)} unit="km" smallUnit label="Distance" />
        <Stat value={pace(run.avg_pace_s_per_km)} unit="/km" smallUnit label="Avg pace" />
        <Stat value={clock(run.time_s)} label="Time" />
      </div>
      {check && (
        <div style={{ display: "flex", flexDirection: "column", gap: 4, padding: 16, borderRadius: 12, background: SUBTLE }}>
          <span style={{ ...TYPE.small, color: GREY }}>{check.label}</span>
          <span style={TYPE.bodyMedium}>{check.paces.map((p) => pace(p)).join(" · ")}/km</span>
        </div>
      )}
      <SheetButtons>
        <Button onClick={onYes}>Yes, save run</Button>
        <Button kind="text" onClick={onNo}>
          Not this run
        </Button>
      </SheetButtons>
    </>
  );
}

function Problem({ top, error, onRetry, onTypeIn }: { top: Top; error: GarminError; onRetry: () => void; onTypeIn: () => void }) {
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
      <SheetHead {...top} title={copy.title} text={copy.text} />
      <SheetButtons>
        {copy.retry && <Button onClick={onRetry}>Check again</Button>}
        <Button kind={copy.retry ? "text" : "primary"} onClick={onTypeIn}>
          Enter it myself
        </Button>
      </SheetButtons>
    </>
  );
}

function Manual({ top, onSave, onBack }: { top: Top; onSave: (distanceKm: number, paceS: number) => void; onBack: () => void }) {
  const [dist, setDist] = useState("");
  const [pc, setPc] = useState("");
  const d = parseKm(dist);
  const p = parsePace(pc);
  const ready = d !== null && p !== null;

  const typing = { inputMode: "decimal", autoComplete: "off" } as const;

  return (
    <>
      <SheetHead {...top} title="Enter your run" />
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <TextField label="Distance" unit="km" placeholder="6.9" autoFocus value={dist} onChange={(e) => setDist(e.target.value)} {...typing} />
        <TextField label="Average pace" unit="/km" placeholder="m:ss" value={pc} onChange={(e) => setPc(e.target.value)} onBlur={() => p !== null && setPc(pace(p))} {...typing} />
        <div style={{ ...TYPE.body, height: 56, padding: "0 16px", display: "flex", justifyContent: "space-between", alignItems: "center", color: GREY }}>
          <span>Time</span>
          <span style={{ fontWeight: 500, color: ready ? INK : GREY_2 }}>{ready ? clock(d * p) : "—"}</span>
        </div>
      </div>
      <SheetButtons>
        <Button disabled={!ready} onClick={() => ready && onSave(d, p)}>
          Save run
        </Button>
        <Button kind="text" onClick={onBack}>
          Back
        </Button>
      </SheetButtons>
    </>
  );
}

/** Ticking a run opens the sheet; unticking asks first if a run was logged against it. */
export function useRunTick(): { tick: (s: PlannedSession) => void; sheet: ReactNode } {
  const { activities, toggleSession } = useStore();
  const [open, setOpen] = useState<PlannedSession | null>(null);
  const [undo, setUndo] = useState<PlannedSession | null>(null);
  const tick = (s: PlannedSession) => {
    if (s.status !== "done") return setOpen(s);
    if (activities.some((a) => a.planned_session_id === s.id)) setUndo(s);
    else toggleSession(s.id);
  };
  const sheet = open ? (
    <LogRunSheet session={open} onClose={() => setOpen(null)} />
  ) : undo ? (
    <ConfirmSheet {...about(undo)} title="Undo complete?" text="The run you logged for it will be removed." action="Undo complete" onConfirm={() => toggleSession(undo.id)} onClose={() => setUndo(null)} />
  ) : null;
  return { tick, sheet };
}
