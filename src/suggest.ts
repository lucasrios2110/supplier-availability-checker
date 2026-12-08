import type { Dataset } from './types';
import { median } from './checks';
import { dayOf, endMs, startMs, timeOf } from './time';

export interface FreeSlot {
  key: string;
  activityId: string;
  day: string;
  time: string;
  start: string;
  durationMin: number;
  capacity: number;
  priceAdult: number | null;
  /** True when the tour normally runs at this time but not on this day. */
  usual: boolean;
}

const EARLIEST = 9 * 60;
const LATEST = 20 * 60;
const GAP = 30;

const toMin = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
const toTime = (min: number) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

/**
 * Times where one more slot of an activity would fit without overlapping an
 * existing one. Candidates are the usual start times of that activity (used
 * on at least two days), plus one departure before the first and one after
 * the last, between 09:00 and 20:00.
 */
export function freeSlots(data: Dataset, activityId: string, days: string[]): FreeSlot[] {
  const own = data.slots.filter((s) => s.activityId === activityId);
  const daysByTime = new Map<string, Set<string>>();
  for (const s of own) {
    const set = daysByTime.get(timeOf(s.start)) ?? new Set<string>();
    set.add(dayOf(s.start));
    daysByTime.set(timeOf(s.start), set);
  }
  const usual = [...daysByTime].filter(([, d]) => d.size >= 2).map(([t]) => t).sort();
  if (usual.length === 0) return [];

  const durationMin = Math.round(median(own.map((s) => s.durationMin)));
  const sized = own.filter((s) => s.capacity > 0);
  const priced = own.filter((s) => s.priceAdult !== null && s.priceAdult > 0);
  const capacity = sized.length ? Math.round(median(sized.map((s) => s.capacity))) : 10;
  const priceAdult = priced.length ? median(priced.map((s) => s.priceAdult as number)) : null;

  const extra = [toMin(usual[0]) - durationMin - GAP, toMin(usual[usual.length - 1]) + durationMin + GAP]
    .map((m) => Math.round(m / 30) * 30)
    .filter((m) => m >= EARLIEST && m <= LATEST)
    .map(toTime);
  const candidates = [...new Set([...usual, ...extra])].sort();

  const result: FreeSlot[] = [];
  for (const day of days) {
    for (const time of candidates) {
      const start = `${day}T${time}:00+01:00`;
      const from = Date.parse(start);
      const to = from + durationMin * 60_000;
      if (own.some((s) => startMs(s.start) < to && endMs(s.start, s.durationMin) > from)) continue;
      result.push({ key: `${activityId}-${day}-${time}`, activityId, day, time, start, durationMin, capacity, priceAdult, usual: usual.includes(time) });
    }
  }
  return result;
}
