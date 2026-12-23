// Everything the screens show about a run: names, headline, minutes, steps, the tick scale and copy.
import { COOLDOWN_MIN, EASY_BAND, RACE_GOAL_S, WARMUP_MIN, type Phase } from "./plan";
import { band, clock, km, pace, round5, word } from "./format";
import type { PlannedSession, Prescription, RunKind } from "./types";

// The values live in globals.css. As CSS variables they only work in styles, not in SVG attributes like stroke="…".
export const INK = "var(--ink)";
export const GREY = "var(--grey)";
export const GREY_2 = "var(--grey-2)";
export const DIVIDER = "var(--line)";
export const CHIP_BG = "var(--chip-bg)";
export const FIELD_BG = "var(--field-bg)";
export const CARD_BG = "var(--card-bg)";
/** See-through ink, for borders, shadows and faint marks. */
export const inkAlpha = (alpha: number) => `rgba(var(--ink-rgb), ${alpha})`;
const LAVENDER = "#8F98FF";

/** Phase colours: the 16-week strip and the Progress distance bars. */
export const PHASE_COLOR: Record<Phase, string> = {
  foundation: "#8F98FF",
  build: "#00C9B7",
  specific: "#4B57E8",
  down: "#D5D9D3",
  taper: "#C2F95A",
  race: INK,
};

export interface Look {
  color: string; // session colour (ticks, pills, dots)
  tint: string; // ticket background
  pillText: string; // text on a pill in the session colour
  dot: string; // dot in Activities
}

export const LOOKS: Record<"interval" | "qualityB" | "easy" | "long" | "race" | "gym", Look> = {
  // The colours are CSS variables (globals.css) so phones can show them a touch stronger.
  interval: { color: "var(--interval)", tint: "var(--interval-tint)", pillText: INK, dot: "var(--interval)" },
  qualityB: { color: "var(--quality)", tint: "var(--quality-tint)", pillText: "#FFFFFF", dot: "var(--quality)" },
  easy: { color: "var(--easy)", tint: "var(--easy-tint)", pillText: INK, dot: "var(--easy)" },
  long: { color: "var(--long)", tint: "var(--long-tint)", pillText: INK, dot: "var(--long)" },
  race: { color: INK, tint: "var(--gym-tint)", pillText: "#FFFFFF", dot: INK },
  gym: { color: INK, tint: "var(--gym-tint)", pillText: "#FFFFFF", dot: "var(--gym-dot)" },
};

export const SHOES = {
  evo: {
    short: "Evo SL",
    full: "Adidas Adizero Evo SL",
    img: "/shoes/shoe-evo-sl.png",
    bg: "#F4F0E6",
    line: "Lighter and faster, for quality days",
  },
  superblast: {
    short: "Superblast",
    full: "ASICS Superblast",
    img: "/shoes/shoe-superblast.png",
    bg: "#ECEAF8",
    line: "Soft and bouncy, for easy and long runs",
  },
};

/** The prescription in force: the rules' adjusted version if there is one. */
export function rx(s: PlannedSession): Prescription {
  return s.adjusted ?? s.prescription;
}

function kind(s: PlannedSession): RunKind {
  return rx(s).type;
}

export function lookOf(s: PlannedSession): Look {
  switch (kind(s)) {
    case "interval":
      return LOOKS.interval;
    case "threshold":
    case "tempo":
    case "goal_pace":
    case "time_trial":
      return LOOKS.qualityB;
    case "long":
      return LOOKS.long;
    case "race":
      return LOOKS.race;
    default:
      return LOOKS.easy;
  }
}

export function isQuality(s: PlannedSession): boolean {
  return ["interval", "threshold", "tempo", "goal_pace", "time_trial"].includes(kind(s));
}

export function shoeOf(s: PlannedSession) {
  return isQuality(s) || kind(s) === "race" ? SHOES.evo : SHOES.superblast;
}

/** Full name: "Intervals", "Easy + strides", "Long run", or Louise's own name for a run she added. */
export function title(s: PlannedSession): string {
  if (s.source === "manual") return s.name || "Run";
  const p = rx(s);
  switch (p.type) {
    case "interval":
      return p.note === "sharpener" ? "Sharpener" : "Intervals";
    case "threshold":
      return "Threshold";
    case "tempo":
      return "Tempo";
    case "goal_pace":
      return "Goal pace";
    case "time_trial":
      return "Time trial";
    case "easy":
      return p.strides ? "Easy + strides" : "Easy";
    case "long":
      return "Long run";
    case "race":
      return "Race day";
  }
}

/** Short name for tickets in a week: easy runs are just "Easy". */
export function ticketTitle(s: PlannedSession): string {
  if (s.source === "plan" && kind(s) === "easy") return "Easy";
  return title(s);
}

/** "Quality A", "Quality B", "Easy run", "Manual"… for the details screen. */
export function slotLabel(s: PlannedSession): string {
  switch (s.slot) {
    case "quality_a":
      return "Quality A";
    case "quality_b":
      return "Quality B";
    case "easy":
      return "Easy run";
    case "long":
      return "Long run";
    case "race":
      return "Race";
    case "manual":
      return "Manual";
  }
}

/** Big headline, e.g. { big: "5×600", unit: "m" } */
export function headline(s: PlannedSession): { big: string; unit: string } {
  const p = rx(s);
  switch (p.type) {
    case "interval":
      return { big: `${p.reps}×${p.rep_m}`, unit: "m" };
    case "threshold":
      return { big: `${p.blocks}×${p.block_min}`, unit: "min" };
    case "tempo":
      return { big: `${p.block_min}`, unit: "min" };
    case "goal_pace":
      return { big: `${p.blocks}×${p.block_km}`, unit: "km" };
    case "time_trial":
      return { big: `${p.distance_km}`, unit: "km" };
    case "race":
      return { big: "5", unit: "K" };
    default:
      return { big: `${p.minutes}`, unit: "min" };
  }
}

// Louise's own easy paces, from the laps of her first two runs (21 and 23 Dec 2026). For estimates only, never targets:
// warm ups, jogs and cool downs have no pace to hit.
const WARMUP_PACE = 410; // 6:50/km, warm ups and cool downs
const JOG_PACE = 465; // 7:45/km, jogs between reps
const JOG_400M_MIN = (0.4 * JOG_PACE) / 60; // about 3:05
const STRIDE_MIN = (20 + 60) / 60; // 20 secs fast, 60 secs walk or jog
const EASY_PACE = 375; // easy and long runs, for distance estimates only
const TRIAL_PACE = 285;

function repMinutes(p: Prescription): number {
  if (p.type === "interval") return ((p.rep_m! / 1000) * mid(p.band_s_per_km!)) / 60;
  if (p.type === "goal_pace") return (p.block_km! * p.goal_s_per_km!) / 60;
  return p.block_min ?? 0;
}

export function recoveryMinutes(p: Prescription): number {
  if (p.type === "interval") return JOG_400M_MIN;
  const m = p.recovery?.match(/(\d+)\s*min/);
  return m ? Number(m[1]) : 0;
}

export function repCount(p: Prescription): number {
  return p.reps ?? p.blocks ?? 1;
}

function mid(b: [number, number]): number {
  return (b[0] + b[1]) / 2;
}

/** Planned minutes, start to finish, including warm-up, jogs and cool-down. */
export function minutes(s: PlannedSession): number {
  const p = rx(s);
  switch (p.type) {
    case "interval":
    case "threshold":
    case "goal_pace":
      return Math.round(WARMUP_MIN + repCount(p) * (repMinutes(p) + recoveryMinutes(p)) + COOLDOWN_MIN);
    case "tempo":
      return WARMUP_MIN + p.block_min! + COOLDOWN_MIN;
    case "time_trial":
      return Math.round(WARMUP_MIN + (p.distance_km! * TRIAL_PACE) / 60 + COOLDOWN_MIN);
    case "race":
      return Math.round((p.goal_s ?? RACE_GOAL_S) / 60);
    default:
      return Math.round((p.minutes ?? 0) + (p.strides ?? 0) * STRIDE_MIN);
  }
}

/** Rough distance in km, shown as "about 8.4km". */
export function estimateKm(s: PlannedSession): number {
  const p = rx(s);
  const easyKm = (min: number) => (min * 60) / EASY_PACE;
  const jogKm = (min: number) => (min * 60) / JOG_PACE;
  const wucd = ((WARMUP_MIN + COOLDOWN_MIN) * 60) / WARMUP_PACE;
  // A jog after every rep, the last one too, as in the watch workouts and in minutes().
  const n = repCount(p);
  switch (p.type) {
    case "interval":
      return wucd + (n * p.rep_m!) / 1000 + n * 0.4;
    case "threshold":
      return wucd + (n * p.block_min! * 60) / mid(p.band_s_per_km!) + jogKm(n * recoveryMinutes(p));
    case "tempo":
      return wucd + (p.block_min! * 60) / mid(p.band_s_per_km!);
    case "goal_pace":
      return wucd + n * p.block_km! + jogKm(n * recoveryMinutes(p));
    case "time_trial":
      return wucd + p.distance_km!;
    case "race":
      return 5;
    default:
      return easyKm(p.minutes ?? 0);
  }
}

/** A short line under the name in the 16-week list. */
export function summary(s: PlannedSession): string {
  const p = rx(s);
  switch (p.type) {
    case "interval":
      return `${p.reps}×${p.rep_m}m${p.note === "light" ? ", light" : ""}`;
    case "threshold":
      return `${p.blocks}×${p.block_min}min threshold`;
    case "tempo":
      return `${p.block_min}min tempo`;
    case "goal_pace":
      return `${p.blocks}×${p.block_km}km at ${pace(p.goal_s_per_km!)}/km`;
    case "time_trial":
      return `${p.distance_km}km time trial`;
    case "race":
      return `5K · goal ${clock(p.goal_s ?? RACE_GOAL_S)} · ${pace((p.goal_s ?? RACE_GOAL_S) / 5)}/km`;
    case "long":
      return "All easy";
    default:
      return p.strides ? `${p.minutes}min easy, ${p.strides}×20secs` : `${p.minutes}min easy`;
  }
}

export interface Cell {
  value: string;
  unit: string;
  label: string;
}

function recoveryShort(p: Prescription): string {
  return (p.recovery ?? "").replace(" easy", "");
}

/** The row of numbers under the tick scale on Home. */
export function cells(s: PlannedSession): { cells: Cell[]; columns: string } {
  const p = rx(s);
  const wu: Cell = { value: String(WARMUP_MIN), unit: "min", label: "Warm up" };
  const cd: Cell = { value: String(COOLDOWN_MIN), unit: "min", label: "Cool down" };
  const three = "12fr 18fr 10fr";
  switch (p.type) {
    case "interval":
      return {
        cells: [wu, { value: `${p.reps}×${p.rep_m}`, unit: "m", label: `${band(p.band_s_per_km!)}/km, ${recoveryShort(p)}` }, cd],
        columns: three,
      };
    case "threshold":
      return {
        cells: [wu, { value: `${p.blocks}×${p.block_min}`, unit: "min", label: `${band(p.band_s_per_km!)}/km, ${recoveryShort(p)}` }, cd],
        columns: three,
      };
    case "tempo":
      return { cells: [wu, { value: `${p.block_min}`, unit: "min", label: `${band(p.band_s_per_km!)}/km` }, cd], columns: three };
    case "goal_pace":
      return {
        cells: [wu, { value: `${p.blocks}×${p.block_km}`, unit: "km", label: `${pace(p.goal_s_per_km!)}/km, ${recoveryShort(p)}` }, cd],
        columns: three,
      };
    case "time_trial":
      return { cells: [wu, { value: `${p.distance_km}`, unit: "km", label: "Hard and even" }, cd], columns: three };
    case "race": {
      const g = p.goal_s ?? RACE_GOAL_S;
      return {
        cells: [
          { value: clock(g), unit: "", label: "Goal" },
          { value: pace(g / 5), unit: "/km", label: "Pace" },
        ],
        columns: "1fr 1fr",
      };
    }
    case "long":
      return { cells: [{ value: band(p.band_s_per_km!), unit: "/km", label: "All easy" }], columns: "1fr" };
    default: {
      const easy: Cell = { value: band(EASY_BAND), unit: "/km", label: "Easy" };
      if (!p.strides) return { cells: [easy], columns: "1fr" };
      return { cells: [easy, { value: `${p.strides}×20`, unit: "secs", label: "Strides" }], columns: "1fr 1fr" };
    }
  }
}

// ---------- Tick scale ----------

export interface Tick {
  y: number;
  w: number;
  h: number;
  fill: string;
}

/** Thin vertical ticks, one per half minute: warm-up and cool-down lavender, work reps tall in the session colour. */
export function ticks(s: PlannedSession): { ticks: Tick[]; height: number; label: string } {
  const p = rx(s);
  const color = lookOf(s).color;
  const easyTick: Tick = { y: 28, w: 2.6, h: 20, fill: LAVENDER };
  const jogTick: Tick = { y: 36, w: 2.6, h: 12, fill: LAVENDER };
  const n = (min: number) => Math.max(1, Math.round(min * 2));
  const rep = (t: Tick, count: number) => Array.from({ length: count }, () => t);

  if (p.type === "long" || (p.type === "easy" && !p.strides)) {
    const count = p.type === "long" ? 70 : 60;
    return {
      ticks: rep({ y: 0, w: 2.6, h: 20, fill: LAVENDER }, count),
      height: 20,
      label: "one steady easy run",
    };
  }
  if (p.type === "easy") {
    return {
      ticks: [...rep(easyTick, 60), ...rep({ y: 0, w: 1.6, h: 48, fill: LOOKS.interval.color }, p.strides!)],
      height: 48,
      label: `${p.minutes} minutes easy, then ${word(p.strides!).toLowerCase()} 20secs strides`,
    };
  }
  if (p.type === "race") {
    return { ticks: rep({ y: 0, w: 2.6, h: 48, fill: color }, 46), height: 48, label: "the 5K race" };
  }

  const out: Tick[] = [...rep(easyTick, n(WARMUP_MIN))];
  const count = repCount(p);
  const workW = p.type === "interval" ? 1.6 : 2.6;
  for (let i = 0; i < count; i++) {
    const workMin = p.type === "time_trial" ? (p.distance_km! * TRIAL_PACE) / 60 : p.type === "tempo" ? p.block_min! : repMinutes(p);
    out.push(...rep({ y: 0, w: workW, h: 48, fill: color }, n(workMin)));
    if (i < count - 1) out.push(...rep(jogTick, n(recoveryMinutes(p))));
  }
  out.push(...rep(easyTick, n(COOLDOWN_MIN)));
  return { ticks: out, height: 48, label: scaleLabel(p) };
}

function scaleLabel(p: Prescription): string {
  switch (p.type) {
    case "interval":
      return `warm up, ${word(p.reps!).toLowerCase()} ${p.rep_m} metre reps with a 400 metre jog between, cool down`;
    case "threshold":
      return `warm up, ${word(p.blocks!).toLowerCase()} ${p.block_min} minute threshold blocks with a ${recoveryMinutes(p)} minute jog, cool down`;
    case "tempo":
      return `warm up, one ${p.block_min} minute tempo block, cool down`;
    case "goal_pace":
      return `warm up, ${word(p.blocks!).toLowerCase()} ${p.block_km} kilometre blocks at goal pace, cool down`;
    case "time_trial":
      return `warm up, ${p.distance_km} kilometre time trial, cool down`;
    default:
      return "one run";
  }
}

// ---------- Step by step ----------

export interface Step {
  label: string;
  sub: string;
  right: string;
  color: string;
  work?: boolean;
}
export type StepItem = Step | { repeat: number; steps: Step[] };

export function steps(s: PlannedSession): StepItem[] {
  const p = rx(s);
  const color = lookOf(s).color;
  const easyBand = `${band(EASY_BAND)}/km, easy`;
  const wu: Step = { label: "Warm up", sub: "Easy, any pace", right: clock(WARMUP_MIN * 60), color: LAVENDER };
  const cd: Step = { label: "Cool down", sub: "Easy, any pace", right: clock(COOLDOWN_MIN * 60), color: LAVENDER };
  const strides = (count: number): StepItem => ({
    repeat: count,
    steps: [
      { label: "Stride", sub: "Fast but relaxed", right: "0:20", color: LOOKS.interval.color, work: true },
      { label: "Walk or jog", sub: "Let your breathing settle", right: "1:00", color: LAVENDER },
    ],
  });

  switch (p.type) {
    case "interval":
      // The distance is the target, so it goes on the right, like the 400m jog. The time per rep is in the tips.
      return [
        wu,
        {
          repeat: p.reps!,
          steps: [
            { label: "Fast run", sub: `${band(p.band_s_per_km!)}/km`, right: `${p.rep_m}m`, color, work: true },
            { label: "Easy jog", sub: "About 3min, any pace", right: "400m", color: LAVENDER },
          ],
        },
        cd,
      ];
    case "threshold":
      return [
        wu,
        {
          repeat: p.blocks!,
          steps: [
            { label: "Threshold", sub: `${band(p.band_s_per_km!)}/km`, right: clock(p.block_min! * 60), color, work: true },
            { label: "Easy jog", sub: "Slow right down", right: clock(recoveryMinutes(p) * 60), color: LAVENDER },
          ],
        },
        cd,
      ];
    case "tempo":
      return [wu, { label: "Tempo", sub: `${band(p.band_s_per_km!)}/km`, right: clock(p.block_min! * 60), color, work: true }, cd];
    case "goal_pace":
      return [
        wu,
        {
          repeat: p.blocks!,
          steps: [
            { label: "Goal pace", sub: `${pace(p.goal_s_per_km!)}/km`, right: `${p.block_km}km`, color, work: true },
            { label: "Easy jog", sub: "Slow right down", right: clock(recoveryMinutes(p) * 60), color: LAVENDER },
          ],
        },
        cd,
      ];
    case "time_trial":
      return [wu, { label: "Time trial", sub: "Hard and even, like a race", right: `${p.distance_km}km`, color, work: true }, cd];
    case "race": {
      const g = p.goal_s ?? RACE_GOAL_S;
      return [{ label: "Race", sub: `${pace(g / 5)}/km`, right: clock(g), color, work: true }];
    }
    case "long":
      return [{ label: "Long run", sub: `${band(p.band_s_per_km!)}/km, easy`, right: clock(p.minutes! * 60), color: LAVENDER }];
    default: {
      const run: Step = { label: "Easy run", sub: easyBand, right: clock((p.minutes ?? 0) * 60), color: LAVENDER };
      return p.strides ? [run, strides(p.strides)] : [run];
    }
  }
}

// ---------- Copy ----------

export function description(s: PlannedSession): string {
  if (s.source === "manual") return "A run you added. Keep it easy, all at a chatty pace.";
  const p = rx(s);
  switch (p.type) {
    case "interval":
      if (p.note === "sharpener") return `${word(p.reps!)} quick ${p.rep_m}s to stay sharp for race day. Fast but relaxed.`;
      return `${word(p.reps!)} fast ${p.rep_m}s, a touch quicker than 5K pace. Hard but controlled.`;
    case "threshold":
      return `${word(p.blocks!)} ${p.block_min} minute blocks at threshold. Comfortably hard, about 8 out of 10.`;
    case "tempo":
      return `One steady ${p.block_min} minute block at tempo. Comfortably hard, just under threshold.`;
    case "goal_pace":
      return `${word(p.blocks!)} ${p.block_km}km blocks at your goal race pace. Smooth and even.`;
    case "time_trial":
      return `Your ${p.distance_km}km time trial. Run it like a race: hard and even.`;
    case "race":
      return "Race day. Start controlled, settle into goal pace, and finish strong.";
    case "long":
      return "Your longest run of the week. All easy, all at a chatty pace.";
    default:
      return p.strides
        ? `Easy running, then ${word(p.strides).toLowerCase()} short strides at the end. Keep the run chatty.`
        : "Easy running, all at a chatty pace.";
  }
}

export function tips(s: PlannedSession): string[] {
  if (s.source === "manual") return [];
  const p = rx(s);
  const hr = "Use heart rate as a check, not a target. Recent hard efforts topped out around 186 to 189.";
  switch (p.type) {
    case "interval": {
      const [lo, hi] = p.band_s_per_km!;
      const t = (sp: number) => clock(round5((p.rep_m! / 1000) * sp));
      return [`Each ${p.rep_m}m should take about ${t(lo)} to ${t(hi)}. Finish feeling you could do two more.`, hr];
    }
    case "threshold":
    case "tempo":
      return [
        "Comfortably hard: you could say a few words, not a sentence.",
        "Hills, heat and wind move pace. Run by effort, then check pace afterwards.",
      ];
    case "goal_pace":
      return [
        `Lock into ${pace(p.goal_s_per_km!)}/km, so each ${p.block_km}km takes about ${clock(round5(p.block_km! * p.goal_s_per_km!))}. This is the pace that gets you to ${clock(RACE_GOAL_S)}.`,
        hr,
      ];
    case "time_trial":
      return ["Go out controlled. The second half should be as fast as the first.", "Pick a flat route and a cool time of day."];
    case "long":
    case "easy":
      return ["Easy means you could hold a conversation the whole way.", "Heart rate around 150 or under is about right."];
    default:
      return [];
  }
}

export { km as formatKm };
