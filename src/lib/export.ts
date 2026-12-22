// Export for Claude (stage 6): the plan as it now stands, results so far and the change log,
// as markdown with the same data as JSON at the end, for Louise's running chat.
import { formatDay } from "./dates";
import { band, clock, pace, runKm } from "./format";
import { fitLaps } from "./garmin";
import { musclesOf, placeOf } from "./gym";
import { howItWent } from "./howItWent";
import { EASY_BAND, PHASE_LABEL, phaseOf, plan, RACE_DATE_OPTIONS, TOTAL_WEEKS, weekEnd, weekOf, weekStart } from "./plan";
import { progressSummary } from "./progress";
import { rx, shoeOf, title } from "./session";
import type { Activity, GymSession, PlannedSession, Prescription } from "./types";
import { byDayOrder } from "./week";

/** A row of the adjustments table. */
export interface AdjustmentRow {
  rule_id: string;
  summary: string;
  change: unknown;
  created_at: string;
}

export interface ExportInput {
  sessions: PlannedSession[];
  gyms: GymSession[];
  activities: Activity[];
  adjustments: AdjustmentRow[];
  today: string;
}

/** "5×600m at 4:25–4:35/km, 400m easy jog". */
export function describe(p: Prescription): string {
  switch (p.type) {
    case "interval":
      return `${p.reps}×${p.rep_m}m at ${band(p.band_s_per_km!)}/km, ${p.recovery}${p.note === "sharpener" ? " (sharpener, not scored)" : ""}`;
    case "threshold":
      return `${p.blocks}×${p.block_min}min at ${band(p.band_s_per_km!)}/km, ${p.recovery}`;
    case "tempo":
      return `${p.block_min}min at ${band(p.band_s_per_km!)}/km`;
    case "goal_pace":
      return `${p.blocks}×${p.block_km}km at ${pace(p.goal_s_per_km!)}/km${p.recovery ? `, ${p.recovery}` : ""}`;
    case "time_trial":
      return `${p.distance_km}km time trial`;
    case "race":
      return `5K race, goal ${clock(p.goal_s ?? 0)}`;
    case "long":
      return `${p.minutes}min at ${band(p.band_s_per_km ?? EASY_BAND)}/km`;
    default:
      return `${p.minutes}min at ${band(EASY_BAND)}/km${p.strides ? `, then ${p.strides}×20secs strides` : ""}`;
  }
}

const STATUS = { planned: "", done: " · done", skipped: " · skipped" } as const;

function runLine(s: PlannedSession): string {
  const p = rx(s);
  const changed = s.adjusted && JSON.stringify(s.adjusted) !== JSON.stringify(s.prescription) ? ` (plan made this faster; was ${describe(s.prescription)})` : "";
  const tag = s.source === "manual" ? " · added by Louise" : "";
  return `- ${formatDay(s.date)} · ${title(s)}: ${describe(p)}${changed} · ${shoeOf(s).short}${tag}${STATUS[s.status]}`;
}

function gymLine(g: GymSession): string {
  const what = g.is_class ? [g.class_time, placeOf(g)].filter(Boolean).join(", ") : musclesOf(g).join(", ");
  return `- ${formatDay(g.date)} · Gym: ${g.name}${g.is_class ? " class" : ""}${what ? ` (${what})` : ""}${g.done ? " · done" : ""}`;
}

/** Rep paces from the laps, when the watch split them. */
function repPaces(s: PlannedSession, a: Activity): number[] {
  if (!a.laps?.length) return [];
  return fitLaps(rx(s), a.laps)
    .work.map((l) => l.avg_pace_s_per_km)
    .filter((x): x is number => x !== null);
}

export function buildExport({ sessions, gyms, activities, adjustments, today }: ExportInput): { markdown: string; json: string; filename: string } {
  const week = weekOf(today);
  const byId = new Map(sessions.map((s) => [s.id, s]));
  const results = activities
    .filter((a) => a.planned_session_id && byId.has(a.planned_session_id))
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((a) => {
      const s = byId.get(a.planned_session_id!)!;
      const reps = repPaces(s, a);
      const how = howItWent(s, a, null, sessions);
      return { s, a, reps, how };
    });

  const md: string[] = [];
  md.push(`# Run plan export · ${formatDay(today)} ${today.slice(0, 4)}`);
  md.push("");
  md.push(
    `Louise's 16-week 5K plan. Goal ${plan.goal_5k}. Current best ${(plan as unknown as { current_pb_5k: string }).current_pb_5k.replace(" (", ", ").replace(")", "")}. Race on ${RACE_DATE_OPTIONS.map(formatDay).join(" or ")} (not decided yet). ` +
      `Today is in week ${week} of ${TOTAL_WEEKS} (${PHASE_LABEL[phaseOf(week)]}). Paces are min/km. Quality runs have a ${plan.warmup_min}min warm up and ${plan.cooldown_min}min cool down.`,
  );

  const prog = progressSummary(sessions, activities, today, week);
  md.push("", "## How it's going", "", `${prog.word}. ${prog.why}`, "");
  for (const r of prog.rows) md.push(`- ${r.name} (${r.sub}): ${r.value}`);

  md.push("", "## Results so far", "");
  if (!results.length) md.push("No runs logged yet.");
  for (const { s, a, reps, how } of results) {
    const bits = [
      a.distance_km ? `${runKm(a.distance_km)}km` : null,
      a.time_s ? clock(a.time_s) : null,
      a.avg_pace_s_per_km ? `${pace(a.avg_pace_s_per_km)}/km avg` : null,
      a.avg_hr ? `HR ${a.avg_hr} avg${a.max_hr ? `, ${a.max_hr} max` : ""}` : null,
    ].filter(Boolean);
    md.push(`- ${formatDay(a.date)} · ${title(s)} (${describe(rx(s))}): ${bits.join(", ")}${a.source === "manual" ? " · typed in by hand" : " · from Garmin"}`);
    if (reps.length) md.push(`  - ${rx(s).type === "interval" ? "Reps" : "Blocks"}: ${reps.map(pace).join(", ")}`);
    if (how?.verdict) md.push(`  - How it went: ${how.headline} ${how.detail}`.trimEnd());
  }

  md.push("", "## Changes the plan has made", "");
  if (!adjustments.length) md.push("None yet.");
  for (const r of [...adjustments].sort((a, b) => a.created_at.localeCompare(b.created_at))) {
    md.push(`- ${formatDay(r.created_at.slice(0, 10))} · rule ${r.rule_id}: ${r.summary}`);
  }

  md.push("", "## The plan as it now stands", "");
  for (let w = 1; w <= TOTAL_WEEKS; w++) {
    const runs = sessions.filter((s) => s.week === w).sort(byDayOrder);
    const gym = gyms.filter((g) => g.date >= weekStart(w) && g.date <= weekEnd(w)).sort((a, b) => a.date.localeCompare(b.date));
    md.push(`### Week ${w} · ${formatDay(weekStart(w))} to ${formatDay(weekEnd(w))} · ${PHASE_LABEL[phaseOf(w)]}${w === week ? " · this week" : ""}`, "");
    const lines = [...runs.map((s) => ({ date: s.date, gym: 0, text: runLine(s) })), ...gym.map((g) => ({ date: g.date, gym: 1, text: gymLine(g) }))];
    lines.sort((a, b) => a.date.localeCompare(b.date) || a.gym - b.gym);
    for (const l of lines) md.push(l.text);
    md.push("");
  }

  const data = {
    exported: today,
    week,
    goal_5k: plan.goal_5k,
    race_date_options: RACE_DATE_OPTIONS,
    sessions: sessions
      .slice()
      .sort(byDayOrder)
      .map((s) => ({
        id: s.id,
        week: s.week,
        date: s.date,
        name: title(s),
        prescription: rx(s),
        ...(s.adjusted ? { original_prescription: s.prescription } : {}),
        source: s.source,
        status: s.status,
      })),
    gym: gyms
      .slice()
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((g) => ({ date: g.date, name: g.name, done: g.done, is_class: !!g.is_class, muscles: g.is_class ? [] : musclesOf(g), class_time: g.class_time ?? null, place: g.is_class ? placeOf(g) : null })),
    results: results.map(({ s, a, reps, how }) => ({
      date: a.date,
      session_id: s.id,
      source: a.source,
      distance_km: a.distance_km,
      time_s: a.time_s,
      avg_pace_s_per_km: a.avg_pace_s_per_km,
      avg_hr: a.avg_hr,
      max_hr: a.max_hr,
      work_paces_s_per_km: reps,
      verdict: how?.verdict ?? null,
    })),
    adjustments: adjustments.map((r) => ({ date: r.created_at, rule_id: r.rule_id, summary: r.summary, change: r.change })),
  };
  const json = JSON.stringify(data, null, 2);
  md.push("## Data (JSON)", "", "Paces in seconds per km.", "", "```json", json, "```", "");
  return { markdown: md.join("\n"), json, filename: `run-plan-${today}.md` };
}
