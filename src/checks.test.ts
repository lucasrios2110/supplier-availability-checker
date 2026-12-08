import { describe, expect, it } from 'vitest';
import {
  checkEmptyDay,
  checkNoPrice,
  checkOverbooked,
  checkOverlap,
  checkPriceOutlier,
  checkStaleFeed,
  checkZeroCapacity,
  runChecks,
  summarise,
} from './checks';
import { compareFeed, parseFeed } from './importFeed';
import { DEMO_NOW, WEEK, activities, makeSlot, seed } from './data/seed';
import { sampleFeed, sampleFeedText } from './data/sampleFeed';
import type { Dataset, Rule, Slot } from './types';

const DAY = '2026-12-14';
const ctx = { now: DEMO_NOW, days: [DAY] };

function dataset(slots: Slot[], updatedAt = '2026-12-13T08:00:00+01:00'): Dataset {
  return { updatedAt, activities: [activities[0]], slots };
}

const clean = () => [
  makeSlot('walk', DAY, '10:00', 120, 12, 4, 24),
  makeSlot('walk', DAY, '14:00', 120, 12, 6, 24),
  makeSlot('walk', DAY, '17:00', 120, 12, 0, 26),
];

describe('a clean data set', () => {
  it('raises nothing', () => {
    expect(runChecks(dataset(clean()), ctx)).toEqual([]);
  });
});

describe('overlap', () => {
  it('flags two open slots of one activity that intersect', () => {
    const issues = checkOverlap(dataset([...clean(), makeSlot('walk', DAY, '11:00', 120, 12, 0, 24)]));
    expect(issues).toHaveLength(1);
    expect(issues[0].slotIds).toEqual(['walk-2026-12-14-1000', 'walk-2026-12-14-1100']);
    expect(issues[0].severity).toBe('blocker');
  });

  it('accepts slots that touch but do not intersect', () => {
    expect(checkOverlap(dataset([...clean(), makeSlot('walk', DAY, '12:00', 120, 12, 0, 24)]))).toEqual([]);
  });

  it('ignores a closed slot', () => {
    const closed: Slot = { ...makeSlot('walk', DAY, '11:00', 120, 12, 0, 24), status: 'closed' };
    expect(checkOverlap(dataset([...clean(), closed]))).toEqual([]);
  });
});

describe('no price', () => {
  it('flags an open slot with no price and one with a price of zero', () => {
    const issues = checkNoPrice(
      dataset([...clean(), makeSlot('walk', DAY, '19:30', 60, 12, 0, null), makeSlot('walk', DAY, '21:00', 60, 12, 0, 0)]),
    );
    expect(issues.map((i) => i.slotIds[0])).toEqual(['walk-2026-12-14-1930', 'walk-2026-12-14-2100']);
  });
});

describe('zero capacity', () => {
  it('flags an open slot nobody can book', () => {
    const issues = checkZeroCapacity(dataset([...clean(), makeSlot('walk', DAY, '19:30', 60, 0, 0, 24)]));
    expect(issues).toHaveLength(1);
    expect(issues[0].severity).toBe('blocker');
  });
});

describe('overbooked', () => {
  it('flags more bookings than seats', () => {
    const issues = checkOverbooked(dataset([...clean(), makeSlot('walk', DAY, '19:30', 60, 12, 15, 24)]));
    expect(issues).toHaveLength(1);
    expect(issues[0].title).toBe('Overbooked by 3');
  });

  it('accepts a slot that is exactly full', () => {
    expect(checkOverbooked(dataset([makeSlot('walk', DAY, '10:00', 120, 12, 12, 24)]))).toEqual([]);
  });
});

describe('price outlier', () => {
  it('flags a price more than 40% from the usual one', () => {
    const issues = checkPriceOutlier(dataset([...clean(), makeSlot('walk', DAY, '19:30', 60, 12, 0, 2.4)]));
    expect(issues).toHaveLength(1);
    expect(issues[0].title).toBe('Price looks too low');
    expect(issues[0].severity).toBe('warning');
  });

  it('accepts a normal spread of prices', () => {
    expect(checkPriceOutlier(dataset(clean()))).toEqual([]);
  });
});

describe('empty day', () => {
  it('flags a day with nothing to sell for an active activity', () => {
    const issues = checkEmptyDay(dataset(clean()), [DAY, '2026-12-15']);
    expect(issues).toHaveLength(1);
    expect(issues[0].where).toContain('Tue 15 Dec');
  });
});

describe('stale feed', () => {
  it('flags data older than 24 hours', () => {
    expect(checkStaleFeed(dataset(clean(), '2026-12-11T18:00:00+01:00'), DEMO_NOW)).toHaveLength(1);
  });

  it('accepts data from this morning', () => {
    expect(checkStaleFeed(dataset(clean(), '2026-12-13T07:00:00+01:00'), DEMO_NOW)).toEqual([]);
  });
});

describe('the seed data', () => {
  const issues = runChecks(seed, { now: DEMO_NOW, days: WEEK });

  it('fires every check at least once', () => {
    const fired = new Set(issues.map((i) => i.rule));
    const expected: Rule[] = ['overlap', 'no-price', 'zero-capacity', 'overbooked', 'price-outlier', 'empty-day', 'stale-feed'];
    for (const rule of expected) expect(fired.has(rule), rule).toBe(true);
  });

  it('has four blockers, three warnings and one info', () => {
    expect(summarise(seed, issues)).toMatchObject({ blockers: 4, warnings: 3, infos: 1 });
  });
});

describe('import', () => {
  it('rejects text that is not a feed', () => {
    expect(parseFeed('not json').ok).toBe(false);
    expect(parseFeed('{"items": []}').ok).toBe(false);
    expect(parseFeed('').ok).toBe(false);
  });

  it('reads the sample feed', () => {
    const parsed = parseFeed(sampleFeedText);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) expect(parsed.feed.slots).toHaveLength(12);
  });

  const result = compareFeed(seed, sampleFeed);

  it('sorts the sample feed into new, changed, unchanged and rejected', () => {
    expect(result.added).toHaveLength(4);
    expect(result.changed).toHaveLength(4);
    expect(result.unchanged).toBe(3);
    expect(result.rejected).toHaveLength(1);
  });

  it('raises a conflict for each changed slot and a blocker for the unknown activity', () => {
    expect(result.issues.filter((i) => i.rule === 'import-conflict')).toHaveLength(4);
    expect(result.issues.filter((i) => i.rule === 'unknown-activity')).toHaveLength(1);
  });

  it('does not touch the current data', () => {
    expect(seed.slots.find((s) => s.id === 'boat-2026-12-15-1600')?.capacity).toBe(0);
  });

  it('keeps bookings when a slot is updated', () => {
    const before = seed.slots.find((s) => s.id === 'boat-2026-12-17-1100');
    const after = result.merged.slots.find((s) => s.id === 'boat-2026-12-17-1100');
    expect(after?.priceAdult).toBe(32);
    expect(after?.booked).toBe(before?.booked);
  });

  it('changes the summary once applied', () => {
    const before = summarise(seed, runChecks(seed, { now: DEMO_NOW, days: WEEK }));
    const after = summarise(result.merged, runChecks(result.merged, { now: DEMO_NOW, days: WEEK }));
    expect(after.blockers).toBe(3);
    expect(after.blockers).toBeLessThan(before.blockers);
    expect(after.infos).toBe(0);
  });
});
