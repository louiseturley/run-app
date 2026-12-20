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
}

export const GYM_PRESETS = [
  "Back & biceps",
  "Shoulders, chest, triceps",
  "Legs",
  "BodyPump",
  "Pilates",
] as const;
