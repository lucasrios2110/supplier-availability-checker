import type { Activity, Dataset, Slot } from '../types';

// Everything here is invented sample data for a fictional operator.

/** The moment the demo pretends it is. Fixed so the page looks the same every day. */
export const DEMO_NOW = '2026-12-13T09:00:00+01:00';

export const WEEK = ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20'];

export const activities: Activity[] = [
  { id: 'walk', name: 'Kreuzberg Street Art Walk', short: 'Street Art Walk', active: true },
  { id: 'boat', name: 'Spree Canal Boat Tour', short: 'Canal Boat Tour', active: true },
  { id: 'food', name: 'Neukölln Food Tour', short: 'Food Tour', active: true },
];

export function makeSlot(
  activityId: string,
  day: string,
  time: string,
  durationMin: number,
  capacity: number,
  booked: number,
  priceAdult: number | null,
): Slot {
  return {
    id: `${activityId}-${day}-${time.replace(':', '')}`,
    activityId,
    start: `${day}T${time}:00+01:00`,
    durationMin,
    capacity,
    booked,
    priceAdult,
    currency: 'EUR',
    status: 'open',
  };
}

function build(): Slot[] {
  const slots: Slot[] = [];
  WEEK.forEach((day, d) => {
    ['10:00', '14:00'].forEach((time, t) => slots.push(makeSlot('walk', day, time, 120, 12, (d * 5 + t * 4 + 3) % 12, 24)));
    ['11:00', '13:30', '16:00'].forEach((time, t) => slots.push(makeSlot('boat', day, time, 90, 40, (d * 11 + t * 9 + 6) % 38, 32)));
    // The food tour does not run on Thursday in this data set. See problem 7.
    if (day !== '2026-12-17') slots.push(makeSlot('food', day, '17:00', 180, 10, (d * 3 + 4) % 10, 69));
  });

  const patch = (id: string, change: Partial<Slot>) => {
    const slot = slots.find((s) => s.id === id);
    if (!slot) throw new Error(`Seed slot ${id} not found`);
    Object.assign(slot, change);
  };

  // A closed slot, which is fine and raises nothing.
  patch('walk-2026-12-14-1400', { status: 'closed', booked: 0 });

  // The deliberate problems, one per check.
  slots.push(makeSlot('walk', '2026-12-16', '11:00', 120, 12, 2, 24)); // 1. overlaps the 10:00 walk
  patch('walk-2026-12-18-1400', { priceAdult: null }); //                   2. no price
  patch('boat-2026-12-15-1600', { capacity: 0, booked: 0 }); //             3. zero capacity
  patch('boat-2026-12-19-1330', { booked: 44 }); //                         4. overbooked
  patch('boat-2026-12-17-1100', { priceAdult: 3.2 }); //                    5. price far too low
  patch('food-2026-12-19-1700', { priceAdult: 129 }); //                    6. price far too high
  //                                                                        7. food tour: nothing on Thursday
  //                                                                        8. the data is two days old, see updatedAt
  return slots;
}

export const seed: Dataset = {
  updatedAt: '2026-12-11T18:00:00+01:00',
  activities,
  slots: build(),
};
