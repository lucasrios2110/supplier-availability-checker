export type Severity = 'blocker' | 'warning' | 'info';

export interface Activity {
  id: string;
  name: string;
  short: string;
  active: boolean;
}

export interface Slot {
  id: string;
  activityId: string;
  /** ISO time with offset, for example 2026-12-14T10:00:00+01:00 */
  start: string;
  durationMin: number;
  capacity: number;
  booked: number;
  priceAdult: number | null;
  currency: string;
  status: 'open' | 'closed';
}

export interface Dataset {
  updatedAt: string;
  activities: Activity[];
  slots: Slot[];
}

export type Rule =
  | 'overlap'
  | 'no-price'
  | 'zero-capacity'
  | 'overbooked'
  | 'price-outlier'
  | 'empty-day'
  | 'stale-feed'
  | 'import-conflict'
  | 'unknown-activity';

export interface Issue {
  id: string;
  rule: Rule;
  severity: Severity;
  activityId?: string;
  slotIds: string[];
  /** What is wrong, in a few words */
  title: string;
  /** Which activity, day and time */
  where: string;
  /** Why it matters to the operator */
  why: string;
  /** What to do about it */
  fix: string;
}
