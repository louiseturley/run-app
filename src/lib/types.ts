// Shared data shapes. Paces are seconds per km. Dates are "YYYY-MM-DD" in Pacific/Auckland.

export type RunKind =
  | "interval"
  | "threshold"
  | "tempo"
  | "goal_pace"
  | "time_trial"
  | "easy"
  | "long"
  | "race";

export type Slot = "quality_a" | "quality_b" | "easy" | "long" | "race" | "manual";

export type Status = "planned" | "done" | "skipped";

/** What a run asks for. Mirrors the fields in data/plan.json. */
export interface Prescription {
  type: RunKind;
  reps?: number;
  rep_m?: number;
  blocks?: number;
  block_min?: number;
  block_km?: number;
  band_s_per_km?: [number, number];
  goal_s_per_km?: number;
  recovery?: string;
  distance_km?: number;
  minutes?: number;
  strides?: number;
  scored?: boolean;
  note?: string | null;
  goal_s?: number;
}

export interface PlannedSession {
  id: string;
  week: number;
  slot: Slot;
  /** The day it is on now (after any drags). */
  date: string;
  /** The day plan.json put it on. */
  planned_date: string;
  prescription: Prescription;
  /** Set by the adaptive rules in stage 5. */
  adjusted?: Prescription | null;
  /** Only for runs Louise adds herself. */
  name?: string | null;
  source: "plan" | "manual";
  status: Status;
}

export interface GymSession {
  id: string;
  name: string;
  date: string;
  done: boolean;
  legs_heavy: boolean;
  /** What it works. Missing or null means the defaults for its name (Pull: Back, Biceps, Abs). */
  muscles?: string[] | null;
  /** A class (BodyPump, Pilates) shows its time and place instead of muscles. */
  is_class?: boolean;
  /** "18:00". */
  class_time?: string | null;
  gym?: string | null;
  room?: string | null;
}

/** One lap of a run, from the watch (via intervals.icu). */
export interface Lap {
  distance_m: number;
  time_s: number;
  avg_pace_s_per_km: number | null;
  avg_hr: number | null;
  max_hr: number | null;
  /** Set when these are the watch's own figures, the ones Garmin Connect shows, not intervals.icu's version of them. */
  from_watch?: true;
}

/** A run as intervals.icu reports it. Laps are only filled in when asked for. */
export interface GarminRun {
  external_id: string;
  date: string;
  /** "6:42 pm", local time. */
  start_time: string;
  distance_km: number;
  time_s: number;
  avg_pace_s_per_km: number;
  avg_hr: number | null;
  max_hr: number | null;
  laps?: Lap[] | null;
}

/** A logged run: from Garmin, or typed in by hand. Mirrors the activities table. */
export interface Activity {
  id: string;
  date: string;
  distance_km: number | null;
  time_s: number | null;
  avg_pace_s_per_km: number | null;
  avg_hr: number | null;
  max_hr: number | null;
  laps: Lap[] | null;
  source: "garmin" | "manual";
  external_id: string | null;
  planned_session_id: string | null;
}

export const GYM_PRESETS = [
  "Pull",
  "Push",
  "Legs",
  "BodyPump",
  "Pilates",
] as const;

/** Gym names that were renamed on 21 Dec 2026. Sessions saved under the old names are renamed when the app loads. */
export const GYM_RENAMED: Record<string, string> = {
  "Back & biceps": "Pull",
  "Shoulders, chest, triceps": "Push",
};
