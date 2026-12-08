import type { Dataset, Issue, Slot } from './types';
import { dayOf, formatDay, formatDuration, formatPrice, timeOf } from './time';

export interface Change {
  before: Slot;
  after: Slot;
  /** Readable list of what differs, for example "price €3.20 → €32.00" */
  fields: string[];
}

export interface ImportResult {
  added: Slot[];
  changed: Change[];
  unchanged: number;
  rejected: Slot[];
  issues: Issue[];
  /** The data as it would look after applying the feed. */
  merged: Dataset;
}

export type ParseResult = { ok: true; feed: { updatedAt?: string; slots: Slot[] } } | { ok: false; error: string };

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Reads pasted text and checks that it has the shape of a slot feed. */
export function parseFeed(text: string): ParseResult {
  if (text.trim() === '') return { ok: false, error: 'The box is empty. Paste a feed or load the sample.' };
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: 'This is not valid JSON. Check for a missing comma or bracket.' };
  }
  if (!isRecord(raw) || !Array.isArray(raw.slots)) {
    return { ok: false, error: 'The feed needs a "slots" list at the top level.' };
  }
  const slots: Slot[] = [];
  for (const [index, item] of raw.slots.entries()) {
    const label = `Slot ${index + 1}`;
    if (!isRecord(item)) return { ok: false, error: `${label} is not an object.` };
    if (typeof item.id !== 'string' || item.id === '') return { ok: false, error: `${label} has no id.` };
    if (typeof item.activityId !== 'string') return { ok: false, error: `${label} (${item.id}) has no activityId.` };
    if (typeof item.start !== 'string' || Number.isNaN(Date.parse(item.start))) {
      return { ok: false, error: `${label} (${item.id}) has no readable start time.` };
    }
    if (typeof item.durationMin !== 'number' || item.durationMin <= 0) {
      return { ok: false, error: `${label} (${item.id}) needs a durationMin above 0.` };
    }
    if (typeof item.capacity !== 'number' || item.capacity < 0) {
      return { ok: false, error: `${label} (${item.id}) needs a capacity of 0 or more.` };
    }
    if (item.priceAdult !== null && typeof item.priceAdult !== 'number') {
      return { ok: false, error: `${label} (${item.id}) needs a priceAdult that is a number or null.` };
    }
    slots.push({
      id: item.id,
      activityId: item.activityId,
      start: item.start,
      durationMin: item.durationMin,
      capacity: item.capacity,
      booked: typeof item.booked === 'number' ? item.booked : 0,
      priceAdult: item.priceAdult as number | null,
      currency: typeof item.currency === 'string' ? item.currency : 'EUR',
      status: item.status === 'closed' ? 'closed' : 'open',
    });
  }
  return { ok: true, feed: { updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : undefined, slots } };
}

function diff(before: Slot, after: Slot): string[] {
  const fields: string[] = [];
  if (before.start !== after.start) {
    fields.push(`time ${formatDay(dayOf(before.start))} ${timeOf(before.start)} → ${formatDay(dayOf(after.start))} ${timeOf(after.start)}`);
  }
  if (before.durationMin !== after.durationMin) {
    fields.push(`duration ${formatDuration(before.durationMin)} → ${formatDuration(after.durationMin)}`);
  }
  if (before.capacity !== after.capacity) fields.push(`capacity ${before.capacity} → ${after.capacity}`);
  if (before.priceAdult !== after.priceAdult) {
    fields.push(`price ${formatPrice(before.priceAdult, before.currency)} → ${formatPrice(after.priceAdult, after.currency)}`);
  }
  if (before.status !== after.status) fields.push(`status ${before.status} → ${after.status}`);
  return fields;
}

/**
 * Compares an incoming feed with the current data. Nothing is changed here:
 * the result holds a merged copy that the caller can choose to apply.
 * Bookings stay as they are, the feed only updates time, capacity, price and status.
 */
export function compareFeed(current: Dataset, feed: { updatedAt?: string; slots: Slot[] }): ImportResult {
  const known = new Set(current.activities.map((a) => a.id));
  const existing = new Map(current.slots.map((s) => [s.id, s]));
  const nameOf = (id: string) => current.activities.find((a) => a.id === id)?.name ?? id;

  const added: Slot[] = [];
  const changed: Change[] = [];
  const rejected: Slot[] = [];
  const issues: Issue[] = [];
  let unchanged = 0;

  for (const incoming of feed.slots) {
    if (!known.has(incoming.activityId)) {
      rejected.push(incoming);
      issues.push({
        id: `unknown-activity:${incoming.id}`,
        rule: 'unknown-activity',
        severity: 'blocker',
        slotIds: [incoming.id],
        title: 'Unknown activity',
        where: `${incoming.id} points to activity "${incoming.activityId}"`,
        why: 'This slot belongs to an activity that does not exist here, so it cannot be put on sale.',
        fix: 'Create the activity first, or correct the activity id in your booking system.',
      });
      continue;
    }
    const before = existing.get(incoming.id);
    if (!before) {
      added.push(incoming);
      continue;
    }
    const after: Slot = { ...incoming, booked: before.booked };
    const fields = diff(before, after);
    if (fields.length === 0) {
      unchanged++;
      continue;
    }
    changed.push({ before, after, fields });
    issues.push({
      id: `import-conflict:${incoming.id}`,
      rule: 'import-conflict',
      severity: 'warning',
      activityId: incoming.activityId,
      slotIds: [incoming.id],
      title: 'Feed differs from what is on sale',
      where: `${nameOf(before.activityId)}, ${formatDay(dayOf(before.start))}, ${timeOf(before.start)}: ${fields.join(', ')}`,
      why: 'Your booking system and this tool disagree. One of them is wrong, and the feed will overwrite what is here.',
      fix: 'Check that the incoming value is the right one before you apply.',
    });
  }

  const replaced = new Map(changed.map((c) => [c.after.id, c.after]));
  const merged: Dataset = {
    updatedAt: feed.updatedAt ?? current.updatedAt,
    activities: current.activities,
    slots: [...current.slots.map((s) => replaced.get(s.id) ?? s), ...added],
  };

  return { added, changed, unchanged, rejected, issues, merged };
}
