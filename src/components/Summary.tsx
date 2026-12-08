import type { Slot } from '../types';
import { dayOf, formatDay } from '../time';
import { tipHandlers, type TipApi } from './Tooltip';

interface Props {
  title: string;
  days: string[];
  slots: Slot[];
  blocked: Set<string>;
  onOpenDay: (day: string) => void;
  tip: TipApi;
}

const euro = (n: number) => new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(n);

/** The numbers behind the calendar: how full it is, what it has earned and which days need attention. */
export function Summary({ title, days, slots, blocked, onOpenDay, tip }: Props) {
  const open = slots.filter((s) => s.status === 'open' && days.includes(dayOf(s.start)));
  const ready = open.filter((s) => !blocked.has(s.id)).length;
  const stuck = open.length - ready;
  const seats = open.reduce((n, s) => n + s.capacity, 0);
  const booked = open.reduce((n, s) => n + Math.min(s.booked, s.capacity), 0);
  const revenue = open.reduce((n, s) => n + Math.min(s.booked, s.capacity) * (s.priceAdult ?? 0), 0);
  const possible = open.reduce((n, s) => n + s.capacity * (s.priceAdult ?? 0), 0);
  const share = seats ? Math.round((booked / seats) * 100) : 0;

  const perDay = days.map((day) => {
    const daySlots = open.filter((s) => dayOf(s.start) === day);
    const s = daySlots.reduce((n, x) => n + x.capacity, 0);
    const b = daySlots.reduce((n, x) => n + Math.min(x.booked, x.capacity), 0);
    return { day, seats: s, booked: b, share: s ? Math.round((b / s) * 100) : 0 };
  });
  const selling = perDay.filter((d) => d.seats > 0);
  const busiest = selling.length > 1 ? selling.reduce((a, b) => (b.share > a.share ? b : a)) : null;
  const quietest = selling.length > 1 ? selling.reduce((a, b) => (b.share < a.share ? b : a)) : null;

  return (
    <section className="sum" aria-label={title}>
      <header className="sum-head">
        <h2 className="summary-title">{title}</h2>
        <span className="sum-note">Open slots only</span>
      </header>

      <div className="sum-grid">
        <div className="sum-card sum-main" tabIndex={0} {...tipHandlers(tip, <div className="tip-sub">Booked seats as a share of all seats in open slots.</div>)}>
          <span className="stat-label">Seats booked</span>
          <span className="sum-row">
            <span className="sum-big">{share}%</span>
            <span className="sum-side">
              <strong>{booked}</strong> of {seats} seats
            </span>
          </span>
          <span className="sum-meter" aria-hidden="true">
            <span style={{ width: `${share}%` }} />
          </span>
          <span className="stat-sub">
            <strong>{seats - booked}</strong> seats left to sell
          </span>
        </div>

        <div
          className="sum-card"
          tabIndex={0}
          {...tipHandlers(tip, <div className="tip-sub">Booked seats times the adult price of each slot. Slots without a price count as zero. "If sold out" uses every seat.</div>)}
        >
          <span className="stat-label">Booked revenue</span>
          <span className="sum-big">{euro(revenue)}</span>
          <span className="stat-sub">of {euro(possible)} if sold out</span>
        </div>

        <div className="sum-card" tabIndex={0} {...tipHandlers(tip, <div className="tip-sub">Slots on sale in this range. A slot is held back when a blocker points at it.</div>)}>
          <span className="stat-label">Open slots</span>
          <span className="sum-big">{open.length}</span>
          <span className="sum-split">
            <span className="pill pill-ok">{ready} ready</span>
            {stuck > 0 && <span className="pill pill-blocker">{stuck} held back</span>}
          </span>
        </div>
      </div>

      {days.length > 1 && (
        <div className="sum-card sum-chart">
          <div className="sum-chart-head">
            <span className="stat-label">Seats booked per day</span>
            <span className="sum-insights">
              {busiest && (
                <button className="insight" onClick={() => onOpenDay(busiest.day)}>
                  Busiest <strong>{formatDay(busiest.day).split(' ')[0]}</strong> {busiest.share}%
                </button>
              )}
              {quietest && quietest.day !== busiest?.day && (
                <button className="insight" onClick={() => onOpenDay(quietest.day)}>
                  Quietest <strong>{formatDay(quietest.day).split(' ')[0]}</strong> {quietest.share}%
                </button>
              )}
            </span>
          </div>
          <div className="sum-bars">
            {perDay.map((d) => {
              const none = d.seats === 0;
              const kind = none ? 'none' : d.day === busiest?.day ? 'top' : d.day === quietest?.day ? 'low' : '';
              return (
                <button
                  key={d.day}
                  className={`sbar ${kind ? `sbar-${kind}` : ''}`}
                  onClick={() => onOpenDay(d.day)}
                  aria-label={`${formatDay(d.day)}: ${none ? 'nothing on sale' : `${d.share}% booked`}. Open this day`}
                  {...tipHandlers(
                    tip,
                    <>
                      <div className="tip-title">{formatDay(d.day)}</div>
                      <div className="tip-sub">{none ? 'Nothing on sale this day' : `${d.booked} of ${d.seats} seats booked, ${d.seats - d.booked} left`}</div>
                      <div className="tip-foot">Click to open this day</div>
                    </>,
                  )}
                >
                  <span className="sbar-num">{none ? 'No slots' : `${d.share}%`}</span>
                  <span className="sbar-track">
                    <span className="sbar-fill" style={{ height: `${none ? 0 : Math.max(d.share, 3)}%` }} />
                  </span>
                  <span className="sbar-day">{formatDay(d.day).split(' ')[0]}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
