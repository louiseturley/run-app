// Gym sessions: what each one works, and for classes (BodyPump, Pilates) when and where.
import type { GymSession } from "./types";

/** What a session works when Louise hasn't changed it. Her own sessions start empty. */
export const MUSCLE_DEFAULTS: Record<string, string[]> = {
  Pull: ["Back", "Biceps", "Abs"],
  Push: ["Shoulders", "Triceps", "Chest"],
  Legs: ["Quads", "Hamstrings", "Glutes"],
};

/** Offered in the "Add to working" sheet, along with any she has used before. */
export const MUSCLE_OPTIONS = ["Back", "Biceps", "Abs", "Chest", "Shoulders", "Triceps", "Quads", "Hamstrings", "Glutes", "Calves", "Full body"];

/** Sessions that are classes unless she says otherwise. */
export const CLASS_NAMES = ["BodyPump", "Pilates"];

export const GYMS = ["Howick", "Auckland City", "Newmarket"];
export const DEFAULT_GYM = "Howick";
export const ROOMS = ["Studio 1", "Studio 2", "Mind Body Studio"];
export const DEFAULT_CLASS_TIME = "18:00";

export const isClassName = (name: string) => CLASS_NAMES.includes(name);

/** Pilates is in the Mind Body Studio; everything else starts in Studio 1. */
export const defaultRoom = (name: string) => (name === "Pilates" ? "Mind Body Studio" : "Studio 1");

export const musclesOf = (g: Pick<GymSession, "name" | "muscles">): string[] => g.muscles ?? MUSCLE_DEFAULTS[g.name] ?? [];

/** "18:00" → "6:00 pm". */
export function formatClassTime(t: string | null | undefined): { time: string; ampm: string } | null {
  const m = /^(\d{1,2}):(\d{2})/.exec(t ?? "");
  if (!m) return null;
  const h = Number(m[1]);
  return { time: `${h % 12 === 0 ? 12 : h % 12}:${m[2]}`, ampm: h < 12 ? "am" : "pm" };
}

/** "Howick · Studio 1". */
export const placeOf = (g: Pick<GymSession, "gym" | "room">) => [g.gym, g.room].filter(Boolean).join(" · ");

/** One line about a gym session: "Back · Biceps · Abs", or for a class "6:30 pm · Howick · Studio 1". Empty when there's nothing to say. */
export function gymLine(g: GymSession): string {
  if (!g.is_class) return musclesOf(g).join(" · ");
  const t = formatClassTime(g.class_time);
  return [t ? `${t.time} ${t.ampm}` : "", placeOf(g)].filter(Boolean).join(" · ");
}

/** The listed options, then any others she has used before (rooms she added, muscles of her own). */
export function withUsed(base: string[], used: (string | null | undefined)[]): string[] {
  const out = [...base];
  for (const u of used) if (u && !out.includes(u)) out.push(u);
  return out;
}
