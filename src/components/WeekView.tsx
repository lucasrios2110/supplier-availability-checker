import type { DragEvent, FocusEvent, MouseEvent } from 'react';
import type { Issue, Severity, Slot } from '../types';
import type { FreeSlot } from '../suggest';
import { dayOf, endTimeOf, formatDay, formatDuration, formatPrice, startMs, timeOf } from '../time';
import { tipHandlers, type TipApi } from './Tooltip';

interface Props {
  activityName: string;
  days: string[];
  slots: Slot[];
  issues: Issue[];
  free: FreeSlot[];
  newIds: Set<string>;
  movingId: string | null;
  flashSlotIds: string[];
  flashIssueId: string | null;
  linkedSlotIds: string[];
  onSelectIssue: (issue: Issue) => void;
  onHoverSlot: (slotId: string | null) => void;
  onPickNew: (slotId: string) => void;
  onDragNew: (slotId: string) => void;
  onDragEnd: () => void;
  onFree: (free: FreeSlot, droppedSlotId?: string) => void;
  tip: TipApi;
}

const LABEL: Record<Severity, string> = { blocker: 'Blocker', warning: 'Warning', info: 'Info' };
const RANK: Record<Severity, number> = { blocker: 0, warning: 1, info: 2 };

function seatsText(slot: Slot): string {
  if (slot.capacity === 0) return 'No seats';
  const left = slot.capacity - slot.booked;
  if (left < 0) return `${-left} over capacity`;
  if (left === 0) return 'Sold out';
  return `${left} of ${slot.capacity} left`;
}

export function WeekView(props: Props) {
  const { activityName, days, slots, issues, free, newIds, movingId, flashSlotIds, flashIssueId, linkedSlotIds, onSelectIssue, onHoverSlot, tip } = props;

  const issuesFor = (slotId: string) =>
    issues.filter((i) => i.slotIds.includes(slotId)).sort((a, b) => RANK[a.severity] - RANK[b.severity]);

  function slotTip(slot: Slot, slotIssues: Issue[], isNew: boolean) {
    const closed = slot.status === 'closed';
    return (
      <>
        <div className="tip-title">{activityName}</div>
        <div className="tip-sub">
          {formatDay(dayOf(slot.start))}, {timeOf(slot.start)} to {endTimeOf(slot.start, slot.durationMin)}
        </div>
        <dl className="tip-grid">
          <dt>Adult price</dt>
          <dd>{formatPrice(slot.priceAdult, slot.currency)}</dd>
          <dt>Booked</dt>
          <dd>
            {slot.booked} of {slot.capacity}
          </dd>
          <dt>Status</dt>
          <dd>{closed ? 'Closed, not on sale' : isNew ? 'Open, new in this session' : 'Open'}</dd>
        </dl>
        {slotIssues.map((i) => (
          <div className="tip-issue" key={i.id}>
            <span className={`pill pill-${i.severity}`}>{LABEL[i.severity]}</span>
            <strong>{i.title}</strong>
            <span>{i.fix}</span>
          </div>
        ))}
        <div className="tip-foot">
          {isNew
            ? 'Click to move or remove it, or drag it onto a free time'
            : slotIssues.length > 0
              ? 'Click to open it in the checks'
              : closed
                ? 'Nothing to check while closed'
                : 'Ready to sell'}
        </div>
      </>
    );
  }

  function renderSlot(slot: Slot) {
    const slotIssues = issuesFor(slot.id);
    const worst = slotIssues[0];
    const isNew = newIds.has(slot.id);
    const closed = slot.status === 'closed';
    const fill = slot.capacity > 0 ? Math.min(100, (slot.booked / slot.capacity) * 100) : 0;
    const over = slot.booked > slot.capacity;
    const soldOut = !closed && !over && slot.capacity > 0 && slot.booked === slot.capacity;
    const classes = [
      'slot',
      worst ? `slot-${worst.severity}` : '',
      closed ? 'slot-closed' : '',
      isNew ? 'slot-new' : '',
      worst || isNew ? 'slot-clickable' : '',
      slot.id === movingId ? 'slot-moving' : '',
      flashSlotIds.includes(slot.id) ? 'slot-flash' : '',
      linkedSlotIds.includes(slot.id) ? 'slot-linked' : '',
    ]
      .filter(Boolean)
      .join(' ');

    const body = (
      <>
        <span className="slot-top">
          <span className="slot-time">{timeOf(slot.start)}</span>
          <span className="slot-duration">{formatDuration(slot.durationMin)}</span>
        </span>
        <span className={slot.priceAdult === null || slot.priceAdult === 0 ? 'slot-price slot-missing' : 'slot-price'}>{formatPrice(slot.priceAdult, slot.currency)}</span>
        <span className="bar" aria-hidden="true">
          <span className={over ? 'bar-fill bar-over' : soldOut ? 'bar-fill bar-full' : 'bar-fill'} style={{ width: `${over ? 100 : fill}%` }} />
        </span>
        <span className={over || slot.capacity === 0 ? 'slot-seats slot-missing' : 'slot-seats'}>{closed ? 'Closed' : seatsText(slot)}</span>
        {(isNew || worst) && (
          <span className="slot-pills">
            {isNew && <span className="pill pill-new">New</span>}
            {worst && <span className={`pill pill-${worst.severity}`}>{slotIssues.length > 1 ? `${slotIssues.length} issues` : LABEL[worst.severity]}</span>}
          </span>
        )}
      </>
    );

    const show = (e: MouseEvent<HTMLElement> | FocusEvent<HTMLElement>) => {
      tip.show(e, slotTip(slot, slotIssues, isNew));
      onHoverSlot(slot.id);
    };
    const hide = () => {
      tip.hide();
      onHoverSlot(null);
    };
    const hover = { onMouseEnter: show, onMouseLeave: hide, onFocus: show, onBlur: hide };

    if (isNew) {
      return (
        <button
          key={slot.id}
          id={`slot-${slot.id}`}
          className={classes}
          draggable
          aria-pressed={slot.id === movingId}
          aria-label={`New slot at ${timeOf(slot.start)}. Select to move or remove`}
          onClick={() => {
            hide();
            props.onPickNew(slot.id);
          }}
          onDragStart={(e: DragEvent<HTMLElement>) => {
            e.dataTransfer.setData('text/plain', slot.id);
            e.dataTransfer.effectAllowed = 'move';
            hide();
            props.onDragNew(slot.id);
          }}
          onDragEnd={props.onDragEnd}
          {...hover}
        >
          {body}
        </button>
      );
    }
    return worst ? (
      <button key={slot.id} id={`slot-${slot.id}`} className={classes} aria-label={`${timeOf(slot.start)}, ${worst.title}. Open in checks`} onClick={() => onSelectIssue(worst)} {...hover}>
        {body}
      </button>
    ) : (
      <div key={slot.id} id={`slot-${slot.id}`} className={classes} tabIndex={0} {...hover}>
        {body}
      </div>
    );
  }

  function renderFree(f: FreeSlot) {
    const moving = movingId !== null;
    return (
      <button
        key={f.key}
        className={moving ? 'free free-target' : 'free'}
        aria-label={`${moving ? 'Move here' : 'Add a slot'}: ${formatDay(f.day)}, ${f.time}`}
        onClick={() => {
          tip.hide();
          props.onFree(f);
        }}
        onDragOver={(e) => {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'move';
        }}
        onDrop={(e) => {
          e.preventDefault();
          props.onFree(f, e.dataTransfer.getData('text/plain') || undefined);
        }}
        {...tipHandlers(
          tip,
          <>
            <div className="tip-title">
              Free time, {formatDay(f.day)}, {f.time} to {endTimeOf(f.start, f.durationMin)}
            </div>
            <div className="tip-sub">
              {f.usual ? 'You usually run this tour at this time, but not on this day.' : 'No other slot of this tour overlaps this time.'}{' '}
              {moving
                ? 'Click or drop to move the selected slot here.'
                : `Click to add a slot with your usual capacity (${f.capacity}) and price (${formatPrice(f.priceAdult, 'EUR')}).`}
            </div>
          </>,
        )}
      >
        <span className="slot-top">
          <span className="slot-time">{f.time}</span>
          <span className="slot-duration">{formatDuration(f.durationMin)}</span>
        </span>
        <span className="free-label">{moving ? 'Move here' : f.usual ? 'Usual time, free' : 'Free time'}</span>
        <span className="free-action">{moving ? '' : '+ Add slot'}</span>
      </button>
    );
  }

  return (
    <div className={days.length === 1 ? 'week week-single' : 'week'} role="list" aria-label={`Slots for ${activityName}`}>
      {days.map((day) => {
        const daySlots = slots.filter((s) => dayOf(s.start) === day);
        const dayFree = free.filter((f) => f.day === day);
        const items = [
          ...daySlots.map((slot) => ({ at: startMs(slot.start), node: renderSlot(slot) })),
          ...dayFree.map((f) => ({ at: Date.parse(f.start), node: renderFree(f) })),
        ].sort((a, b) => a.at - b.at);
        const empty = issues.find((i) => i.rule === 'empty-day' && i.id.endsWith(day));
        const [weekday, ...rest] = formatDay(day).split(' ');
        return (
          <section className="day" key={day} role="listitem" aria-label={formatDay(day)}>
            <header className="day-head">
              <span className="day-name">{weekday}</span>
              <span className="day-date">{rest.join(' ')}</span>
            </header>

            {daySlots.length === 0 &&
              (empty ? (
                <button
                  id={`empty-${empty.id}`}
                  className={['day-empty', 'day-empty-warning', 'slot-clickable', empty.id === flashIssueId ? 'slot-flash' : ''].filter(Boolean).join(' ')}
                  onClick={() => onSelectIssue(empty)}
                  {...tipHandlers(
                    tip,
                    <>
                      <div className="tip-title">Nothing to sell on {formatDay(day)}</div>
                      <div className="tip-sub">{empty.fix}</div>
                    </>,
                  )}
                >
                  <span className="pill pill-warning">Warning</span>
                  <span>No slots this day</span>
                </button>
              ) : (
                <div className="day-empty">No slots</div>
              ))}

            {items.map((item) => item.node)}
          </section>
        );
      })}
    </div>
  );
}
