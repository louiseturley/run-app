// Reads the laps out of a FIT file, the file the watch records. They hold the watch's own time, distance and heart
// rate for each lap, which is what Garmin Connect shows. intervals.icu works its laps out again from the
// second-by-second track, starting them a few seconds late, which put 20secs strides up to 14secs/km out.
// Format: https://developer.garmin.com/fit/protocol/
import type { Lap } from "../types";

const LAP_MESSAGE = 19;
// Field numbers in a lap message.
const TIMER_TIME = 8; // ms, without pauses
const DISTANCE = 9; // cm
const AVG_HR = 15;
const MAX_HR = 16;

interface Definition {
  message: number;
  littleEndian: boolean;
  fields: { num: number; size: number }[];
  /** Bytes of extra fields from watch apps, skipped. */
  extra: number;
}

const tenth = (n: number) => Math.round(n * 10) / 10;

/** The laps, in order. Empty when it isn't a FIT file, is cut short, or has no laps. */
export function lapsFromFit(bytes: Uint8Array): Lap[] {
  try {
    return readLaps(bytes);
  } catch {
    return [];
  }
}

function readLaps(bytes: Uint8Array): Lap[] {
  if (String.fromCharCode(...bytes.slice(8, 12)) !== ".FIT") return [];
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let at = bytes[0];
  const end = at + view.getUint32(4, true);
  const definitions = new Map<number, Definition>();
  const laps: Lap[] = [];

  while (at < end) {
    const header = view.getUint8(at++);
    const compressed = (header & 0x80) !== 0;
    if (!compressed && header & 0x40) {
      // A definition: which fields the messages after it have, and how long each one is.
      const littleEndian = view.getUint8(at + 1) === 0;
      const message = view.getUint16(at + 2, littleEndian);
      const count = view.getUint8(at + 4);
      at += 5;
      const fields: Definition["fields"] = [];
      for (let i = 0; i < count; i++, at += 3) fields.push({ num: view.getUint8(at), size: view.getUint8(at + 1) });
      let extra = 0;
      if (header & 0x20) {
        const extras = view.getUint8(at++);
        for (let i = 0; i < extras; i++, at += 3) extra += view.getUint8(at + 1);
      }
      definitions.set(header & 0x0f, { message, littleEndian, fields, extra });
      continue;
    }

    const def = definitions.get(compressed ? (header >> 5) & 0x03 : header & 0x0f);
    if (!def) return [];
    const values = new Map<number, number>();
    for (const { num, size } of def.fields) {
      if (def.message === LAP_MESSAGE) {
        // All ones means "no value".
        if (size === 1 && view.getUint8(at) !== 0xff) values.set(num, view.getUint8(at));
        if (size === 4 && view.getUint32(at, def.littleEndian) !== 0xffffffff) values.set(num, view.getUint32(at, def.littleEndian));
      }
      at += size;
    }
    at += def.extra;

    const time = (values.get(TIMER_TIME) ?? 0) / 1000;
    if (def.message !== LAP_MESSAGE || !time) continue;
    const metres = (values.get(DISTANCE) ?? 0) / 100;
    laps.push({
      distance_m: tenth(metres),
      time_s: tenth(time),
      // From the full figures, so a 20secs stride doesn't lose a second to rounding.
      avg_pace_s_per_km: metres > 0 ? Math.round(time / (metres / 1000)) : null,
      avg_hr: values.get(AVG_HR) ?? null,
      max_hr: values.get(MAX_HR) ?? null,
      from_watch: true,
    });
  }
  return laps;
}
