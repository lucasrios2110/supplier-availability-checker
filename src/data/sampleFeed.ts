import { makeSlot } from './seed';

// A made up feed from "your booking system". Twelve slots:
// three are identical, four differ from what is on sale, four are new
// (one of them would overlap an existing boat tour), and one points to an
// activity that does not exist.
export const sampleFeed = {
  updatedAt: '2026-12-13T08:30:00+01:00',
  slots: [
    // identical to what is on sale
    makeSlot('walk', '2026-12-14', '10:00', 120, 12, 3, 24),
    makeSlot('boat', '2026-12-14', '11:00', 90, 40, 6, 32),
    makeSlot('food', '2026-12-15', '17:00', 180, 10, 7, 69),
    // differs: these three repair a problem
    makeSlot('boat', '2026-12-15', '16:00', 90, 40, 0, 32),
    makeSlot('boat', '2026-12-17', '11:00', 90, 40, 0, 32),
    makeSlot('walk', '2026-12-18', '14:00', 120, 12, 0, 24),
    // differs: same id, start moved by half an hour
    { ...makeSlot('walk', '2026-12-19', '10:00', 120, 12, 0, 24), start: '2026-12-19T10:30:00+01:00' },
    // new evening departures
    makeSlot('boat', '2026-12-18', '18:30', 90, 40, 0, 36),
    makeSlot('boat', '2026-12-19', '18:30', 90, 40, 0, 36),
    makeSlot('boat', '2026-12-20', '18:30', 90, 40, 0, 36),
    // new, and it would overlap the 13:30 departure
    makeSlot('boat', '2026-12-19', '13:00', 90, 40, 0, 32),
    // activity that does not exist
    makeSlot('bike', '2026-12-19', '10:00', 150, 8, 0, 39),
  ],
};

export const sampleFeedText = JSON.stringify(sampleFeed, null, 2);
