import type { Issue, Slot } from '../types';
import { dayOf, formatDayLong } from '../time';
import { CheckIcon } from './icons';
import { tipHandlers, type TipApi } from './Tooltip';

interface Props {
  activityName: string;
  grid: string[];
  month: number;
  dataDays: string[];
  slots: Slot[];
  issues: Issue[];
  newIds: Set<string>;
  onOpenDay: (day: string) => void;
  tip: TipApi;
}

const HEAD = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function MonthView({ activityName, grid, month, dataDays, slots, issues, newIds, onOpenDay, tip }: Props) {
  return (
    <div className="month" aria-label={`Month for ${activityName}`}>
      <div className="month-head" aria-hidden="true">
        {HEAD.map((d) => (
          <span key={d}>{d}</span>
        ))}
      </div>
      <div className="month-grid">
        {grid.map((day) => {
          const number = Number(day.slice(8, 10));
          const inMonth = Number(day.slice(5, 7)) === month;
          if (!dataDays.includes(day)) {
            return (
              <div key={day} className={inMonth ? 'cell cell-off' : 'cell cell-off cell-other'}>
                <span className="cell-num">{number}</span>
              </div>
            );
          }
          const daySlots = slots.filter((s) => dayOf(s.start) === day);
          const ids = new Set(daySlots.map((s) => s.id));
          const dayIssues = issues.filter((i) => i.slotIds.some((id) => ids.has(id)) || (i.rule === 'empty-day' && i.id.endsWith(day)));
          const blockers = dayIssues.filter((i) => i.severity === 'blocker').length;
          const warnings = dayIssues.filter((i) => i.severity === 'warning').length;
          const fresh = daySlots.filter((s) => newIds.has(s.id)).length;
          const open = daySlots.filter((s) => s.status === 'open');
          const seats = open.reduce((n, s) => n + s.capacity, 0);
          const booked = open.reduce((n, s) => n + Math.min(s.booked, s.capacity), 0);
          return (
            <button
              key={day}
              className={blockers ? 'cell cell-blocker' : warnings ? 'cell cell-warning' : 'cell'}
              onClick={() => onOpenDay(day)}
              {...tipHandlers(
                tip,
                <>
                  <div className="tip-title">{formatDayLong(day)}</div>
                  <div className="tip-sub">
                    {daySlots.length} slot{daySlots.length === 1 ? '' : 's'}, {booked} of {seats} seats booked
                  </div>
                  {dayIssues.map((i) => (
                    <div className="tip-issue" key={i.id}>
                      <strong>{i.title}</strong>
                    </div>
                  ))}
                  <div className="tip-foot">Click to open this day</div>
                </>,
              )}
            >
              <span className="cell-num">{number}</span>
              <span className="cell-slots">
                {daySlots.length} slot{daySlots.length === 1 ? '' : 's'}
              </span>
              <span className="bar" aria-hidden="true">
                <span className="bar-fill" style={{ width: `${seats ? (booked / seats) * 100 : 0}%` }} />
              </span>
              <span className="cell-pills">
                {blockers > 0 && <span className="pill pill-blocker">{blockers}</span>}
                {warnings > 0 && <span className="pill pill-warning">{warnings}</span>}
                {fresh > 0 && <span className="pill pill-new">{fresh} new</span>}
                {blockers + warnings === 0 && (
                  <span className="badge badge-ok">
                    <CheckIcon />
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>
      <p className="month-note">The sample data covers 14 to 20 December. Click one of those days to open it.</p>
    </div>
  );
}
