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
