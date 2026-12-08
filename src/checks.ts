import type { Activity, Dataset, Issue, Slot } from './types';
import { dayOf, endMs, formatDay, formatPrice, formatStamp, startMs, timeOf } from './time';

export interface CheckContext {
  /** The moment the checks run. Passed in so the result is repeatable. */
  now: string;
  /** The days on screen, as YYYY-MM-DD. */
  days: string[];
}

const OUTLIER_SHARE = 0.4;
const STALE_AFTER_HOURS = 24;

const isOpen = (s: Slot) => s.status === 'open';
const hasPrice = (s: Slot) => s.priceAdult !== null && s.priceAdult > 0;

function nameOf(activities: Activity[], id: string): string {
  return activities.find((a) => a.id === id)?.name ?? id;
}

function place(activities: Activity[], slot: Slot): string {
  return `${nameOf(activities, slot.activityId)}, ${formatDay(dayOf(slot.start))}, ${timeOf(slot.start)}`;
}

function byActivity(slots: Slot[]): Map<string, Slot[]> {
  const map = new Map<string, Slot[]>();
  for (const slot of slots) {
    const list = map.get(slot.activityId) ?? [];
    list.push(slot);
    map.set(slot.activityId, list);
  }
  return map;
}

export function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

/** Two open slots of the same activity whose time ranges intersect. */
export function checkOverlap(data: Dataset): Issue[] {
  const issues: Issue[] = [];
  for (const [activityId, slots] of byActivity(data.slots.filter(isOpen))) {
    const sorted = [...slots].sort((a, b) => startMs(a.start) - startMs(b.start));
    for (let i = 0; i < sorted.length; i++) {
      for (let j = i + 1; j < sorted.length; j++) {
        const a = sorted[i];
        const b = sorted[j];
        if (startMs(b.start) >= endMs(a.start, a.durationMin)) break;
        issues.push({
          id: `overlap:${a.id}:${b.id}`,
          rule: 'overlap',
          severity: 'blocker',
          activityId,
          slotIds: [a.id, b.id],
          title: 'Two slots overlap',
          where: `${nameOf(data.activities, activityId)}, ${formatDay(dayOf(a.start))}, ${timeOf(a.start)} and ${timeOf(b.start)}`,
          why: 'The same tour is on sale twice for the same time. Travellers can book both, and you may only be able to run one.',
          fix: 'Remove one of the two slots, or move it so the times no longer intersect.',
        });
      }
    }
  }
  return issues;
}

/** An open slot with no adult price, or a price of zero. */
export function checkNoPrice(data: Dataset): Issue[] {
  return data.slots
    .filter((s) => isOpen(s) && !hasPrice(s))
    .map((s) => ({
      id: `no-price:${s.id}`,
      rule: 'no-price' as const,
      severity: 'blocker' as const,
      activityId: s.activityId,
      slotIds: [s.id],
      title: 'Slot has no price',
      where: place(data.activities, s),
      why: 'A slot without a price cannot be sold, or it sells for nothing.',
      fix: 'Add the adult price, or close the slot until the price is set.',
    }));
}

/** An open slot with a capacity of zero. */
export function checkZeroCapacity(data: Dataset): Issue[] {
  return data.slots
    .filter((s) => isOpen(s) && s.capacity === 0)
    .map((s) => ({
      id: `zero-capacity:${s.id}`,
      rule: 'zero-capacity' as const,
      severity: 'blocker' as const,
      activityId: s.activityId,
      slotIds: [s.id],
      title: 'Open slot with zero capacity',
      where: place(data.activities, s),
      why: 'The slot looks available on your side, but nobody can book a seat. Often a sync that sent an empty value.',
      fix: 'Set the real capacity, or close the slot if the tour does not run.',
    }));
}

/** More seats booked than the slot holds. */
export function checkOverbooked(data: Dataset): Issue[] {
  return data.slots
    .filter((s) => s.booked > s.capacity)
    .map((s) => ({
      id: `overbooked:${s.id}`,
      rule: 'overbooked' as const,
      severity: 'blocker' as const,
      activityId: s.activityId,
      slotIds: [s.id],
      title: `Overbooked by ${s.booked - s.capacity}`,
      where: `${place(data.activities, s)}: ${s.booked} booked, capacity ${s.capacity}`,
      why: 'Someone with a confirmed booking will not get a seat. That means a cancellation, a refund and a bad review.',
      fix: 'Raise the capacity if you can take the guests, or contact the last bookings and move them.',
    }));
}

/** A price more than 40% away from the median price of that activity. */
export function checkPriceOutlier(data: Dataset): Issue[] {
  const issues: Issue[] = [];
  for (const [, slots] of byActivity(data.slots.filter((s) => isOpen(s) && hasPrice(s)))) {
    if (slots.length < 3) continue;
    const usual = median(slots.map((s) => s.priceAdult as number));
    for (const s of slots) {
      const price = s.priceAdult as number;
      if (Math.abs(price - usual) / usual <= OUTLIER_SHARE) continue;
      issues.push({
        id: `price-outlier:${s.id}`,
        rule: 'price-outlier',
        severity: 'warning',
        activityId: s.activityId,
        slotIds: [s.id],
        title: price < usual ? 'Price looks too low' : 'Price looks too high',
        where: `${place(data.activities, s)}: ${formatPrice(price, s.currency)}, usual price ${formatPrice(usual, s.currency)}`,
        why: 'A price this far from your usual one is often a typing error. Too low loses money on every seat, too high stops bookings.',
        fix: 'Check the price. If it is intended, for example a special event, you can ignore this.',
      });
    }
  }
  return issues;
}

/** An active activity with nothing to sell on one of the days shown. */
export function checkEmptyDay(data: Dataset, days: string[]): Issue[] {
  const issues: Issue[] = [];
  for (const activity of data.activities.filter((a) => a.active)) {
    const sellable = new Set(
      data.slots
        .filter((s) => s.activityId === activity.id && isOpen(s) && hasPrice(s) && s.capacity > 0)
        .map((s) => dayOf(s.start)),
    );
    for (const day of days) {
      if (sellable.has(day)) continue;
      issues.push({
        id: `empty-day:${activity.id}:${day}`,
        rule: 'empty-day',
        severity: 'warning',
        activityId: activity.id,
        slotIds: [],
        title: 'Nothing to sell on this day',
        where: `${activity.name}, ${formatDay(day)}`,
        why: 'The activity is active but has no slot a traveller could book. If that is a mistake, the whole day earns nothing.',
        fix: 'Add the missing slots, or ignore this if you do not run the tour that day.',
      });
    }
  }
  return issues;
}

/** The data was last updated more than 24 hours ago. */
export function checkStaleFeed(data: Dataset, now: string): Issue[] {
  const ageHours = (Date.parse(now) - Date.parse(data.updatedAt)) / 3_600_000;
  if (ageHours <= STALE_AFTER_HOURS) return [];
  return [
    {
      id: 'stale-feed',
      rule: 'stale-feed',
      severity: 'info',
      slotIds: [],
      title: 'Data has not been updated for a while',
      where: `Last update: ${formatStamp(data.updatedAt)}, ${Math.floor(ageHours)} hours ago`,
      why: 'Bookings and changes from your own system since then are not reflected here.',
      fix: 'Import a fresh feed from your booking system.',
    },
  ];
}

const ORDER = { blocker: 0, warning: 1, info: 2 } as const;

export function runChecks(data: Dataset, ctx: CheckContext): Issue[] {
  return [
    ...checkOverlap(data),
    ...checkNoPrice(data),
    ...checkZeroCapacity(data),
    ...checkOverbooked(data),
    ...checkPriceOutlier(data),
    ...checkEmptyDay(data, ctx.days),
    ...checkStaleFeed(data, ctx.now),
  ].sort((a, b) => ORDER[a.severity] - ORDER[b.severity]);
}

export interface Summary {
  open: number;
  ready: number;
  blockers: number;
  warnings: number;
  infos: number;
}

/** A slot is ready to sell when it is open and no blocker points at it. */
export function summarise(data: Dataset, issues: Issue[]): Summary {
  const blocked = new Set(issues.filter((i) => i.severity === 'blocker').flatMap((i) => i.slotIds));
  const open = data.slots.filter(isOpen);
  return {
    open: open.length,
    ready: open.filter((s) => !blocked.has(s.id)).length,
    blockers: issues.filter((i) => i.severity === 'blocker').length,
    warnings: issues.filter((i) => i.severity === 'warning').length,
    infos: issues.filter((i) => i.severity === 'info').length,
  };
}
