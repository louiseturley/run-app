// Section 1 of docs/rules.md: the weekly speed-up (rule 1.8), capped by limits 4.11 and 4.12.
// Pure functions; every number is in rules.config.ts. Paces are seconds per km.
import { ADAPTATION as A } from "./rules.config";
import { fadeOf } from "./judging";

/** Threshold covers tempo: they speed up together. */
export type SpeedType = "interval" | "threshold";

/** A completed quality run, read from its laps. */
export interface QualityRun {
  date: string;
  type: SpeedType;
  /** The work rep paces, in order (a tempo is one block). */
  paces: number[];
  /** The fast end of the band it was run against. */
  lo: number;
  /** Reps done divided by reps planned (tempo: minutes). */
  share: number;
  /** True for a tempo, which is one block and needs 90% of its minutes. */
  tempo?: boolean;
}

/** One speed-up, as kept in the adjustments log. */
export interface SpeedChange {
  type: SpeedType;
  /** The Sunday it was decided. */
  review_date: string;
  /** Applies to sessions in this plan week and later. */
  from_week: number;
  shift_s_per_km: number;
  runs: { date: string; mean_s_per_km: number; band_lo: number }[];
}

export const mean = (paces: number[]) => Math.round(paces.reduce((a, b) => a + b, 0) / paces.length);

/** Did this run beat its band by a lot, with enough of it done and no fade? */
export function beatByALot(r: QualityRun): boolean {
  if (!r.paces.length) return false;
  if (r.share < (r.tempo ? A.speedupMinTempoMinutes : A.speedupMinReps)) return false;
  const fade = fadeOf(r.paces);
  if (fade !== null && fade > A.speedupMaxFade) return false;
  return mean(r.paces) <= r.lo - A.speedupBeatBy;
}

const daysApart = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);

/**
 * Rule 1.8 for one type at one Sunday review. Returns the change to make, or null.
 * `past` is every earlier change (any type); `fromWeek` is where a change would start.
 */
export function speedup(type: SpeedType, runs: QualityRun[], reviewDate: string, past: SpeedChange[], fromWeek: number): SpeedChange | null {
  const mine = past.filter((c) => c.type === type && c.review_date < reviewDate).sort((a, b) => a.review_date.localeCompare(b.review_date));
  const last = mine[mine.length - 1];
  if (last && daysApart(last.review_date, reviewDate) < A.speedupEveryDays) return null;
  const total = mine.reduce((t, c) => t + c.shift_s_per_km, 0);
  const shift = Math.min(A.speedupShift, A.maxTotal[type] - total);
  if (shift <= 0) return null;
  const recent = runs
    .filter((r) => r.type === type && r.date <= reviewDate && (!last || r.date > last.review_date))
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-2);
  if (recent.length < 2 || !recent.every(beatByALot)) return null;
  return {
    type,
    review_date: reviewDate,
    from_week: fromWeek,
    shift_s_per_km: shift,
    runs: recent.map((r) => ({ date: r.date, mean_s_per_km: mean(r.paces), band_lo: r.lo })),
  };
}

/** How much faster a type's band is in a given week, from every change so far (limit 4.12). */
export function offsetFor(type: SpeedType, week: number, changes: SpeedChange[]): number {
  const total = changes.filter((c) => c.type === type && c.from_week <= week).reduce((t, c) => t + c.shift_s_per_km, 0);
  return Math.min(total, A.maxTotal[type]);
}

/** A band moved faster by `offset`, both ends, but never past the pace cap (limit 4.11). */
export function shiftBand(band: [number, number], type: SpeedType, offset: number): [number, number] {
  const move = Math.max(0, Math.min(offset, band[0] - A.paceCap[type]));
  return [band[0] - move, band[1] - move];
}
