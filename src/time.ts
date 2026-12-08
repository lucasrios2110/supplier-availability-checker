// Slots carry their local wall time in the ISO string, so the day and the
// clock time are read from the text. That keeps the display identical for
// every viewer, whatever time zone their browser is in.

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const dayOf = (iso: string): string => iso.slice(0, 10);
export const timeOf = (iso: string): string => iso.slice(11, 16);
export const startMs = (iso: string): number => Date.parse(iso);
export const endMs = (iso: string, durationMin: number): number => Date.parse(iso) + durationMin * 60_000;

export function formatDay(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  const weekday = WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return `${weekday} ${d} ${MONTHS[m - 1]}`;
}

export function formatDuration(min: number): string {
  if (min < 60) return `${min} min`;
  if (min % 30 === 0) return `${min / 60} h`;
  return `${Math.floor(min / 60)} h ${min % 60} min`;
}

export function formatPrice(amount: number | null, currency: string): string {
  if (amount === null) return 'No price';
  return new Intl.NumberFormat('en-IE', { style: 'currency', currency }).format(amount);
}

export function formatStamp(iso: string): string {
  return `${formatDay(dayOf(iso))}, ${timeOf(iso)}`;
}

export function endTimeOf(iso: string, durationMin: number): string {
  const [h, m] = timeOf(iso).split(':').map(Number);
  const total = h * 60 + m + durationMin;
  return `${String(Math.floor(total / 60) % 24).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

const WEEKDAYS_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export function formatDayLong(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  return `${WEEKDAYS_LONG[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]} ${d} ${MONTHS_LONG[m - 1]}`;
}

/** The days of a month as full weeks, Monday first, as YYYY-MM-DD. */
export function monthGrid(year: number, month: number): string[] {
  const first = new Date(Date.UTC(year, month - 1, 1));
  const lead = (first.getUTCDay() + 6) % 7;
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const cells = Math.ceil((lead + daysInMonth) / 7) * 7;
  return Array.from({ length: cells }, (_, i) => new Date(Date.UTC(year, month - 1, 1 - lead + i)).toISOString().slice(0, 10));
}
