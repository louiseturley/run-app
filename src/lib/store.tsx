"use client";
// App data: planned runs and gym sessions. Changes show straight away, save to Supabase,
// and are copied to this device so the plan can still be viewed offline.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { seedGym, seedSessions, weekOf } from "./plan";
import { supabase, supabaseConfigured } from "./supabase";
import type { GymSession, PlannedSession } from "./types";

const CACHE_KEY = "run-app:v1";

type AuthState = "loading" | "signed-out" | "signed-in" | "local";

interface Store {
  auth: AuthState;
  ready: boolean;
  sessions: PlannedSession[];
  gyms: GymSession[];
  error: string | null;
  clearError: () => void;
  toggleSession: (id: string) => void;
  moveSession: (id: string, date: string) => void;
  addRun: (input: { date: string; minutes: number; name: string }) => void;
  deleteSession: (id: string) => void;
  toggleGym: (id: string) => void;
  moveGym: (id: string, date: string) => void;
  addGym: (input: { date: string; name: string }) => void;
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
}

const gymToRow = (g: GymSession): GymRow => ({ id: g.id, name: g.name, session_date: g.date, done: g.done, legs_heavy: g.legs_heavy });
const gymFromRow = (r: GymRow): GymSession => ({ id: r.id, name: r.name, date: r.session_date, done: r.done, legs_heavy: r.legs_heavy });

function readCache(): { sessions: PlannedSession[]; gyms: GymSession[] } | null {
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
  const [error, setError] = useState<string | null>(null);
  const remote = useRef(false);

  // Keep the offline copy up to date.
  useEffect(() => {
    if (ready) localStorage.setItem(CACHE_KEY, JSON.stringify({ sessions, gyms }));
  }, [ready, sessions, gyms]);

  const loadRemote = useCallback(async () => {
    const db = supabase();
    const [s, g] = await Promise.all([
      db.from("planned_sessions").select("*"),
      db.from("gym_sessions").select("*"),
    ]);
    if (s.error || g.error) {
      setError("Couldn’t load your plan. Showing the copy saved on this phone.");
      return;
    }
    let rows = (s.data as SessionRow[]).map(fromRow);
    let gymRows = (g.data as GymRow[]).map(gymFromRow);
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
  }, []);

  useEffect(() => {
    const cached = readCache();
    if (cached) {
      setSessions(cached.sessions);
      setGyms(cached.gyms);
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

  /** Run a database write; on failure keep the change on this phone and say so. */
  const save = useCallback((write: () => PromiseLike<{ error: unknown }>) => {
    if (!remote.current) return;
    write().then(
      ({ error }) => {
        if (error) setError("Couldn’t save that. Check your connection and try again.");
      },
      () => setError("Couldn’t save that. Check your connection and try again."),
    );
  }, []);

  const patchSession = useCallback(
    (id: string, change: Partial<PlannedSession>, row: Partial<SessionRow>) => {
      setSessions((all) => all.map((s) => (s.id === id ? { ...s, ...change } : s)));
      save(() => supabase().from("planned_sessions").update(row).eq("id", id));
    },
    [save],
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
      clearError: () => setError(null),
      toggleSession: (id) => {
        const s = sessions.find((x) => x.id === id);
        if (!s) return;
        const status = s.status === "done" ? "planned" : "done";
        patchSession(id, { status }, { status });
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
        save(() => supabase().from("planned_sessions").insert(toRow(s)));
      },
      deleteSession: (id) => {
        setSessions((all) => all.filter((s) => s.id !== id));
        save(() => supabase().from("planned_sessions").delete().eq("id", id));
      },
      toggleGym: (id) => {
        const g = gyms.find((x) => x.id === id);
        if (g) patchGym(id, { done: !g.done }, { done: !g.done });
      },
      moveGym: (id, date) => patchGym(id, { date }, { session_date: date }),
      addGym: ({ date, name }) => {
        const g: GymSession = { id: newId(), name: name.trim(), date, done: false, legs_heavy: false };
        setGyms((all) => [...all, g]);
        save(() => supabase().from("gym_sessions").insert(gymToRow(g)));
      },
      deleteGym: (id) => {
        setGyms((all) => all.filter((g) => g.id !== id));
        save(() => supabase().from("gym_sessions").delete().eq("id", id));
      },
      signOut: async () => {
        if (supabaseConfigured) await supabase().auth.signOut();
        localStorage.removeItem(CACHE_KEY);
      },
    }),
    [auth, ready, sessions, gyms, error, patchSession, patchGym, save],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore must be inside StoreProvider");
  return s;
}
