import { describe, expect, it } from 'vitest';
import { freeSlots } from './suggest';
import { WEEK, seed } from './data/seed';
import { endMs, startMs } from './time';

describe('free slots', () => {
  it('offers the usual time on the day the food tour is missing', () => {
    const free = freeSlots(seed, 'food', WEEK);
    const usual = free.filter((f) => f.usual);
    expect(usual).toHaveLength(1);
    expect(usual[0]).toMatchObject({ day: '2026-12-17', time: '17:00', durationMin: 180, capacity: 10, priceAdult: 69 });
  });

  it('offers one later departure a day for the walk', () => {
    const free = freeSlots(seed, 'walk', WEEK);
    expect(free).toHaveLength(7);
    expect(new Set(free.map((f) => f.time))).toEqual(new Set(['16:30']));
  });

  it('never overlaps an existing slot of the same activity', () => {
    for (const id of ['walk', 'boat', 'food']) {
      const own = seed.slots.filter((s) => s.activityId === id);
      for (const f of freeSlots(seed, id, WEEK)) {
        const from = Date.parse(f.start);
        const to = from + f.durationMin * 60_000;
        expect(own.some((s) => startMs(s.start) < to && endMs(s.start, s.durationMin) > from)).toBe(false);
      }
    }
  });

  it('returns nothing for an activity without slots', () => {
    expect(freeSlots(seed, 'bike', WEEK)).toEqual([]);
  });
});
