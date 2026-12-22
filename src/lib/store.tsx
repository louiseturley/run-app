"use client";
// App data: planned runs, gym sessions and logged runs. Changes show straight away, save to Supabase,
// and are copied to this device so the plan can still be viewed offline.
// Garmin runs (from intervals.icu) are fetched when the app opens and when a run is ticked; they aren't saved until Louise says so.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { addDays, dateOverridden, hourNZ, todayNZ } from "./dates";
import { newChanges, newTrialChange, sessionsToAdjust, summaryOf, trialSummary } from "./adapt";
import type { SpeedChange, TrialChange } from "@/rules/adaptation";
import { fetchRuns, GarminFetchError, sendPlanToWatch, type GarminError } from "./intervals";
import { seedGym, seedSessions, weekOf } from "./plan";
import { supabase, supabaseConfigured } from "./supabase";
import { GYM_RENAMED, type Activity, type GarminRun, type GymSession, type Lap, type PlannedSession } from "./types";

const CACHE_KEY = "run-app:v1";

type AuthState = "loading" | "signed-out" | "signed-in" | "local";

interface Store {
  auth: AuthState;
  ready: boolean;
  sessions: PlannedSession[];
  gyms: GymSession[];
  activities: Activity[];
  /** Garmin runs seen this visit, newest fetch wins. */
  garminRuns: GarminRun[];
  /** Why the last Garmin check failed, if it did. */
  garminError: GarminError | null;
  /** Sending planned runs to the watch: null until the first try this visit. */
  watchSync: "sent" | "failed" | null;
  error: string | null;
  clearError: () => void;
  /** Ticks or unticks a run. Unticking removes the run logged against it. */
  toggleSession: (id: string) => void;
  /** Asks intervals.icu for runs between two dates. Throws a GarminFetchError if it can't. */
  refreshGarmin: (oldest: string, newest: string) => Promise<GarminRun[]>;
  saveGarminRun: (sessionId: string, run: GarminRun, laps: Lap[] | null) => void;
  saveManualRun: (sessionId: string, input: { distance_km: number; pace_s_per_km: number }) => void;
  /** "Keep mine": remember a Garmin run without using it, so it isn't offered again. */
  setAsideGarminRun: (run: GarminRun) => void;
  moveSession: (id: string, date: string) => void;
  addRun: (input: { date: string; minutes: number; name: string }) => void;
  deleteSession: (id: string) => void;
  toggleGym: (id: string) => void;
  moveGym: (id: string, date: string) => void;
  addGym: (input: { date: string; name: string; is_class?: boolean; class_time?: string | null; gym?: string | null; room?: string | null }) => void;
  updateGym: (id: string, change: Partial<GymSession>) => void;
  deleteGym: (id: string) => void;
  signOut: () => Promise<void>;
}

const Ctx = createContext<Store | null>(null);

// ---- Mapping between the app and the database rows ----

interface SessionRow {
  id: string;
  week: number;
  slot: PlannedSession["slot"];
  session_date: string;
  planned_date: string;
  prescription: PlannedSession["prescription"];
  adjusted: PlannedSession["adjusted"];
  name: string | null;
  source: PlannedSession["source"];
  status: PlannedSession["status"];
}

const toRow = (s: PlannedSession): SessionRow => ({
  id: s.id,
  week: s.week,
  slot: s.slot,
  session_date: s.date,
  planned_date: s.planned_date,
  prescription: s.prescription,
  adjusted: s.adjusted ?? null,
  name: s.name ?? null,
  source: s.source,
  status: s.status,
});

const fromRow = (r: SessionRow): PlannedSession => ({
  id: r.id,
  week: r.week,
  slot: r.slot,
  date: r.session_date,
  planned_date: r.planned_date,
  prescription: r.prescription,
  adjusted: r.adjusted,
  name: r.name,
  source: r.source,
  status: r.status,
});

interface GymRow {
  id: string;
  name: string;
  session_date: string;
  done: boolean;
  legs_heavy: boolean;
  muscles?: string[] | null;
  is_class?: boolean;
  class_time?: string | null;
  gym?: string | null;
  room?: string | null;
}

const gymToRow = (g: GymSession): GymRow => ({
  id: g.id,
  name: g.name,
  session_date: g.date,
  done: g.done,
  legs_heavy: g.legs_heavy,
  muscles: g.muscles ?? null,
  is_class: g.is_class ?? false,
  class_time: g.class_time ?? null,
  gym: g.gym ?? null,
  room: g.room ?? null,
});
const gymFromRow = (r: GymRow): GymSession => ({
  id: r.id,
  name: r.name,
  date: r.session_date,
  done: r.done,
  legs_heavy: r.legs_heavy,
  muscles: r.muscles ?? null,
  is_class: r.is_class ?? false,
  class_time: r.class_time ?? null,
  gym: r.gym ?? null,
  room: r.room ?? null,
});

/** The database columns for a change to a gym session. */
function gymChangeToRow(change: Partial<GymSession>): Partial<GymRow> {
  const row: Partial<GymRow> = {};
  if (change.name !== undefined) row.name = change.name;
  if (change.date !== undefined) row.session_date = change.date;
  if (change.done !== undefined) row.done = change.done;
  if (change.muscles !== undefined) row.muscles = change.muscles;
  if (change.is_class !== undefined) row.is_class = change.is_class;
  if (change.class_time !== undefined) row.class_time = change.class_time;
  if (change.gym !== undefined) row.gym = change.gym;
  if (change.room !== undefined) row.room = change.room;
  return row;
}

/** Gives a gym session its new name if it was saved under an old one ("Back & biceps" is now "Pull"). */
const renameGym = (g: GymSession): GymSession => (GYM_RENAMED[g.name] ? { ...g, name: GYM_RENAMED[g.name] } : g);

interface ActivityRow {
  id: string;
  activity_date: string;
  distance_km: number | string | null;
  time_s: number | null;
  avg_pace_s_per_km: number | null;
  avg_hr: number | null;
  max_hr: number | null;
  laps: Lap[] | null;
  source: Activity["source"];
  external_id: string | null;
  planned_session_id: string | null;
}

const activityToRow = (a: Activity): ActivityRow => ({
  id: a.id,
  activity_date: a.date,
  distance_km: a.distance_km,
  time_s: a.time_s,
  avg_pace_s_per_km: a.avg_pace_s_per_km,
  avg_hr: a.avg_hr,
  max_hr: a.max_hr,
  laps: a.laps,
  source: a.source,
  external_id: a.external_id,
  planned_session_id: a.planned_session_id,
});

const activityFromRow = (r: ActivityRow): Activity => ({
  id: r.id,
  date: r.activity_date,
  distance_km: r.distance_km === null ? null : Number(r.distance_km), // Postgres numeric arrives as text
  time_s: r.time_s,
  avg_pace_s_per_km: r.avg_pace_s_per_km,
  avg_hr: r.avg_hr,
  max_hr: r.max_hr,
  laps: r.laps,
  source: r.source,
  external_id: r.external_id,
  planned_session_id: r.planned_session_id,
});

/** A Garmin run as a logged activity. Its id comes from intervals.icu, so saving it twice can't make two. */
function garminActivity(run: GarminRun, laps: Lap[] | null, sessionId: string | null): Activity {
  return {
    id: `garmin-${run.external_id}`,
    date: run.date,
    distance_km: run.distance_km,
    time_s: run.time_s,
    avg_pace_s_per_km: run.avg_pace_s_per_km,
    avg_hr: run.avg_hr,
    max_hr: run.max_hr,
    laps,
    source: "garmin",
    external_id: run.external_id,
    planned_session_id: sessionId,
  };
}

function readCache(): { sessions: PlannedSession[]; gyms: GymSession[]; activities?: Activity[] } | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function newId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [auth, setAuth] = useState<AuthState>("loading");
  const [ready, setReady] = useState(false);
  const [sessions, setSessions] = useState<PlannedSession[]>([]);
  const [gyms, setGyms] = useState<GymSession[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [garminRuns, setGarminRuns] = useState<GarminRun[]>([]);
  const [garminError, setGarminError] = useState<GarminError | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [watchSync, setWatchSync] = useState<"sent" | "failed" | null>(null);
  const remote = useRef(false);
  const watch = useRef<{ timer?: ReturnType<typeof setTimeout>; busy: boolean; again: boolean; at: number }>({ busy: false, again: false, at: 0 });
  /** Rule 1.8 changes from the adjustments log; null until loaded from Supabase (or if it can't be read). */
  const [speedChanges, setSpeedChanges] = useState<SpeedChange[] | null>(null);
  /** Rule 1.23's week 6 trial result, once decided. */
  const [trial, setTrial] = useState<TrialChange | null>(null);

  // Keep the offline copy up to date.
  useEffect(() => {
    if (ready) localStorage.setItem(CACHE_KEY, JSON.stringify({ sessions, gyms, activities }));
  }, [ready, sessions, gyms, activities]);

  // Send the coming runs to the watch (through intervals.icu) shortly after the plan loads or changes. One at a time;
  // a change made while one is running sends again afterwards. Skipped in a "?date=" preview.
  const queueWatch = useCallback(() => {
    if (!remote.current || dateOverridden()) return;
    const w = watch.current;
    clearTimeout(w.timer);
    w.timer = setTimeout(async function run() {
      if (w.busy) {
        w.again = true;
        return;
      }
      w.busy = true;
      w.at = Date.now();
      try {
        await sendPlanToWatch();
        setWatchSync("sent");
      } catch {
        setWatchSync("failed");
      }
      w.busy = false;
      if (w.again) {
        w.again = false;
        run();
      }
    }, 2000);
  }, []);

  const loadRemote = useCallback(async () => {
    const db = supabase();
    const [s, g, a] = await Promise.all([
      db.from("planned_sessions").select("*"),
      db.from("gym_sessions").select("*"),
      db.from("activities").select("*"),
    ]);
    if (s.error || g.error || a.error) {
      setError("Couldn’t load your plan. Showing the copy saved on this phone.");
      return;
    }
    let rows = (s.data as SessionRow[]).map(fromRow);
    let gymRows = (g.data as GymRow[]).map(gymFromRow);
    // Save the new names for gym sessions stored under the old ones.
    const renamed = gymRows.filter((x) => GYM_RENAMED[x.name]);
    if (renamed.length) {
      gymRows = gymRows.map(renameGym);
      await Promise.all(renamed.map((x) => db.from("gym_sessions").update({ name: GYM_RENAMED[x.name] }).eq("id", x.id)));
    }
    if (rows.length === 0) {
      // First sign-in: copy the 16 weeks from plan.json into the database.
      rows = seedSessions();
      gymRows = gymRows.length ? gymRows : seedGym();
      const ins = await db.from("planned_sessions").insert(rows.map(toRow));
      if (ins.error) setError("Couldn’t save the plan to the database.");
      if (!g.data?.length) await db.from("gym_sessions").insert(gymRows.map(gymToRow));
    }
    setSessions(rows);
    setGyms(gymRows);
    setActivities((a.data as ActivityRow[]).map(activityFromRow));
    queueWatch();
    const adj = await db.from("adjustments").select("rule_id, change").in("rule_id", ["1.8", "1.23"]);
    if (!adj.error) {
      const rows = adj.data as { rule_id: string; change: SpeedChange | TrialChange }[];
      setTrial((rows.find((r) => r.rule_id === "1.23")?.change as TrialChange) ?? null);
      setSpeedChanges(rows.filter((r) => r.rule_id === "1.8").map((r) => r.change as SpeedChange));
    }
  }, [queueWatch]);

  useEffect(() => {
    const cached = readCache();
    if (cached) {
      setSessions(cached.sessions);
      setGyms(cached.gyms.map(renameGym));
      setActivities(cached.activities ?? []);
    }

    if (!supabaseConfigured) {
      if (!cached) {
        setSessions(seedSessions());
        setGyms(seedGym());
      }
      setAuth("local");
      setReady(true);
      return;
    }

    remote.current = true;
    const db = supabase();
    const onSession = async (session: Session | null) => {
      if (!session) {
        setAuth("signed-out");
        setReady(true);
        return;
      }
      setAuth("signed-in");
      setReady(true);
      await loadRemote();
    };
    db.auth.getSession().then(({ data }) => onSession(data.session));
    const { data: sub } = db.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT") onSession(session);
    });
    return () => sub.subscription.unsubscribe();
  }, [loadRemote]);

  const refreshGarmin = useCallback(async (oldest: string, newest: string) => {
    try {
      const runs = await fetchRuns(oldest, newest);
      setGarminError(null);
      setGarminRuns((all) => {
        const outside = all.filter((r) => r.date < oldest || r.date > newest);
        return [...outside, ...runs];
      });
      return runs;
    } catch (e) {
      setGarminError(e instanceof GarminFetchError ? e.code : "unreachable");
      throw e;
    }
  }, []);

  // Check intervals.icu once the app opens: the last two weeks, for the "Found on your Garmin" banner.
  useEffect(() => {
    if (auth !== "signed-in" && auth !== "local") return;
    const today = todayNZ();
    refreshGarmin(addDays(today, -14), today).catch(() => {});
  }, [auth, refreshGarmin]);

  // The app can stay open for days on a phone, so send again when it's brought back after an hour or more.
  useEffect(() => {
    if (auth !== "signed-in") return;
    const back = () => {
      if (document.visibilityState === "visible" && Date.now() - watch.current.at > 3_600_000) queueWatch();
    };
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, [auth, queueWatch]);

  // Rules 1.8 and 1.23: once the plan and runs are loaded, decide the week 6 trial once it's logged, run any
  // Sunday review that's due, log new changes and give sessions from next week on their new prescriptions.
  // Nothing is shown. Skipped in a "?date=" preview.
  useEffect(() => {
    if (!speedChanges || auth !== "signed-in" || dateOverridden()) return;
    const today = todayNZ();
    const newTrial = newTrialChange(sessions, activities, trial);
    const t = newTrial ?? trial;
    const fresh = newChanges(sessions, activities, speedChanges, today, hourNZ(), t);
    const all = [...speedChanges, ...fresh];
    const updates = sessionsToAdjust(sessions, all, today, t);
    if (!newTrial && !fresh.length && !updates.length) return;
    if (newTrial) setTrial(newTrial);
    if (fresh.length) setSpeedChanges(all);
    if (updates.length) {
      const byId = new Map(updates.map((u) => [u.id, u.adjusted]));
      setSessions((xs) => xs.map((x) => (byId.has(x.id) ? { ...x, adjusted: byId.get(x.id) ?? null } : x)));
    }
    const db = supabase();
    (async () => {
      const rows = [
        ...(newTrial ? [{ rule_id: "1.23", change: newTrial, summary: trialSummary(newTrial) }] : []),
        ...fresh.map((c) => ({ rule_id: "1.8", change: c, summary: summaryOf(c) })),
      ];
      if (rows.length) {
        const ins = await db.from("adjustments").insert(rows);
        if (ins.error) return;
      }
      await Promise.all(updates.map((u) => db.from("planned_sessions").update({ adjusted: u.adjusted }).eq("id", u.id)));
      if (updates.length) queueWatch();
    })().catch(() => {});
  }, [speedChanges, trial, auth, sessions, activities, queueWatch]);

  /** Run a database write; on failure keep the change on this phone and say so. */
  const save = useCallback((write: () => PromiseLike<{ error: unknown }>, after?: () => void) => {
    if (!remote.current) return;
    write().then(
      ({ error }) => {
        if (error) setError("Couldn’t save that. Check your connection and try again.");
        else after?.();
      },
      () => setError("Couldn’t save that. Check your connection and try again."),
    );
  }, []);

  const patchSession = useCallback(
    (id: string, change: Partial<PlannedSession>, row: Partial<SessionRow>) => {
      setSessions((all) => all.map((s) => (s.id === id ? { ...s, ...change } : s)));
      save(() => supabase().from("planned_sessions").update(row).eq("id", id), queueWatch);
    },
    [save, queueWatch],
  );

  const patchGym = useCallback(
    (id: string, change: Partial<GymSession>, row: Partial<GymRow>) => {
      setGyms((all) => all.map((g) => (g.id === id ? { ...g, ...change } : g)));
      save(() => supabase().from("gym_sessions").update(row).eq("id", id));
    },
    [save],
  );

  const value = useMemo<Store>(
    () => ({
      auth,
      ready,
      sessions,
      gyms,
      error,
      activities,
      garminRuns,
      garminError,
      watchSync,
      clearError: () => setError(null),
      toggleSession: (id) => {
        const s = sessions.find((x) => x.id === id);
        if (!s) return;
        const status = s.status === "done" ? "planned" : "done";
        if (status === "planned" && activities.some((a) => a.planned_session_id === id)) {
          setActivities((all) => all.filter((a) => a.planned_session_id !== id));
          save(() => supabase().from("activities").delete().eq("planned_session_id", id));
        }
        patchSession(id, { status }, { status });
      },
      refreshGarmin,
      saveGarminRun: (sessionId, run, laps) => {
        const old = activities.filter((a) => a.planned_session_id === sessionId && a.external_id !== run.external_id);
        const act = garminActivity(run, laps, sessionId);
        setActivities((all) => [...all.filter((a) => a.planned_session_id !== sessionId && a.id !== act.id), act]);
        save(async () => {
          // Replace whatever was logged before (a run typed in by hand), then save the Garmin run.
          if (old.length) {
            const del = await supabase().from("activities").delete().in("id", old.map((a) => a.id));
            if (del.error) return del;
          }
          return supabase().from("activities").upsert(activityToRow(act));
        });
        patchSession(sessionId, { status: "done" }, { status: "done" });
      },
      saveManualRun: (sessionId, { distance_km, pace_s_per_km }) => {
        const s = sessions.find((x) => x.id === sessionId);
        if (!s) return;
        const act: Activity = {
          id: newId(),
          date: s.date,
          distance_km,
          time_s: Math.round(distance_km * pace_s_per_km),
          avg_pace_s_per_km: pace_s_per_km,
          avg_hr: null,
          max_hr: null,
          laps: null,
          source: "manual",
          external_id: null,
          planned_session_id: sessionId,
        };
        const old = activities.filter((a) => a.planned_session_id === sessionId);
        setActivities((all) => [...all.filter((a) => a.planned_session_id !== sessionId), act]);
        save(async () => {
          if (old.length) {
            const del = await supabase().from("activities").delete().in("id", old.map((a) => a.id));
            if (del.error) return del;
          }
          return supabase().from("activities").insert(activityToRow(act));
        });
        patchSession(sessionId, { status: "done" }, { status: "done" });
      },
      setAsideGarminRun: (run) => {
        const act = garminActivity(run, null, null);
        setActivities((all) => [...all.filter((a) => a.id !== act.id), act]);
        save(() => supabase().from("activities").upsert(activityToRow(act)));
      },
      moveSession: (id, date) => patchSession(id, { date }, { session_date: date }),
      addRun: ({ date, minutes, name }) => {
        const s: PlannedSession = {
          id: newId(),
          week: weekOf(date),
          slot: "manual",
          date,
          planned_date: date,
          prescription: { type: "easy", minutes },
          name: name.trim() || "Easy run",
          source: "manual",
          status: "planned",
        };
        setSessions((all) => [...all, s]);
        save(() => supabase().from("planned_sessions").insert(toRow(s)), queueWatch);
      },
      deleteSession: (id) => {
        setSessions((all) => all.filter((s) => s.id !== id));
        setActivities((all) => all.filter((a) => a.planned_session_id !== id));
        save(async () => {
          const del = await supabase().from("activities").delete().eq("planned_session_id", id);
          if (del.error) return del;
          return supabase().from("planned_sessions").delete().eq("id", id);
        }, queueWatch);
      },
      toggleGym: (id) => {
        const g = gyms.find((x) => x.id === id);
        if (g) patchGym(id, { done: !g.done }, { done: !g.done });
      },
      moveGym: (id, date) => patchGym(id, { date }, { session_date: date }),
      addGym: ({ date, name, is_class = false, class_time = null, gym = null, room = null }) => {
        const g: GymSession = is_class
          ? { id: newId(), name: name.trim(), date, done: false, legs_heavy: false, is_class, class_time, gym, room }
          : { id: newId(), name: name.trim(), date, done: false, legs_heavy: false };
        setGyms((all) => [...all, g]);
        save(() => supabase().from("gym_sessions").insert(gymToRow(g)));
      },
      updateGym: (id, change) => patchGym(id, change, gymChangeToRow(change)),
      deleteGym: (id) => {
        setGyms((all) => all.filter((g) => g.id !== id));
        save(() => supabase().from("gym_sessions").delete().eq("id", id));
      },
      signOut: async () => {
        if (supabaseConfigured) await supabase().auth.signOut();
        localStorage.removeItem(CACHE_KEY);
      },
    }),
    [auth, ready, sessions, gyms, activities, garminRuns, garminError, watchSync, error, patchSession, patchGym, save, refreshGarmin, queueWatch],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore must be inside StoreProvider");
  return s;
}
