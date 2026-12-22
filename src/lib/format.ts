/** 276 -> "4:36" */
export function pace(sPerKm: number): string {
  const s = Math.round(sPerKm);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** [265, 275] -> "4:25–4:35" */
export function band(b: [number, number]): string {
  return `${pace(b[0])}–${pace(b[1])}`;
}

/** Seconds -> "2:40" or "1:10:05" */
export function clock(totalSeconds: number): string {
  const s = Math.round(totalSeconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
}

/** Round to the nearest 5 secs, for "about" times. */
export function round5(seconds: number): number {
  return Math.round(seconds / 5) * 5;
}

/** 8.43 -> "8.4" */
export function km(n: number): string {
  return (Math.round(n * 10) / 10).toFixed(1).replace(/\.0$/, "");
}

/** 6.968 -> "6.97": a finished run's distance, always to 2 decimal places like Garmin. Estimates and weekly totals use km(). */
export function runKm(n: number): string {
  return n.toFixed(2);
}

const WORDS = ["Zero", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];
export function word(n: number): string {
  return WORDS[n] ?? String(n);
}
