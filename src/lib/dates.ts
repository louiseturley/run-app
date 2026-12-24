// Dates are plain "YYYY-MM-DD" strings in Pacific/Auckland. Weeks run Monday to Sunday.

export const TIMEZONE = "Pacific/Auckland";

const DAY_MS = 86_400_000;
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Today in New Zealand. A "?date=2026-12-23" in the address overrides it, for previewing. */
export function todayNZ(): string {
  if (typeof window !== "undefined") {
    const override = new URLSearchParams(window.location.search).get("date");
    if (override && /^\d{4}-\d{2}-\d{2}$/.test(override)) {
      sessionStorage.setItem("date-override", override);
    }
    const saved = sessionStorage.getItem("date-override");
    if (saved) return saved;
  }
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIMEZONE }).format(new Date());
}

/** True while a "?date=" preview is on: nothing the rules decide is saved then. */
export function dateOverridden(): boolean {
  return typeof window !== "undefined" && !!sessionStorage.getItem("date-override");
}

/** The hour of the day in New Zealand, 0 to 23. */
export function hourNZ(): number {
  return Number(new Intl.DateTimeFormat("en-GB", { timeZone: TIMEZONE, hour: "2-digit", hour12: false }).format(new Date())) % 24;
}

function toUTC(d: string): number {
  const [y, m, day] = d.split("-").map(Number);
  return Date.UTC(y, m - 1, day);
}

function fromUTC(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

export function addDays(d: string, n: number): string {
  return fromUTC(toUTC(d) + n * DAY_MS);
}

export function daysBetween(a: string, b: string): number {
  return Math.round((toUTC(b) - toUTC(a)) / DAY_MS);
}

/** 0 = Monday … 6 = Sunday */
export function weekdayIndex(d: string): number {
  return (new Date(toUTC(d)).getUTCDay() + 6) % 7;
}

export function dayName(d: string): string {
  return DAYS[new Date(toUTC(d)).getUTCDay()];
}

export function dayOfMonth(d: string): number {
  return Number(d.slice(8, 10));
}

export function monthName(d: string): string {
  return MONTHS[Number(d.slice(5, 7)) - 1];
}

/** "Mon 21 Dec" */
export function formatDay(d: string): string {
  return `${dayName(d)} ${dayOfMonth(d)} ${monthName(d)}`;
}

/** The line above a finished workout's name on its own page: "Completed Wed 23 Dec", or "Completed today". */
export function completedDay(d: string): string {
  return `Completed ${d === todayNZ() ? "today" : formatDay(d)}`;
}

const LONG_DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** The day in "Up next: Tomorrow" on Home: "Tomorrow", then "Saturday", or "Sat 2 Jan" when it's a week or more away and the day alone could mean this week's. */
export function upNextDay(d: string, today: string): string {
  if (daysBetween(today, d) === 1) return "Tomorrow";
  return daysBetween(today, d) < 7 ? LONG_DAYS[new Date(toUTC(d)).getUTCDay()] : formatDay(d);
}

/** "21–27 Dec" or "28 Dec – 3 Jan" */
export function formatRange(start: string, end: string): string {
  if (monthName(start) === monthName(end)) {
    return `${dayOfMonth(start)}–${dayOfMonth(end)} ${monthName(end)}`;
  }
  return `${dayOfMonth(start)} ${monthName(start)} – ${dayOfMonth(end)} ${monthName(end)}`;
}

export function mondayOf(d: string): string {
  return addDays(d, -weekdayIndex(d));
}
