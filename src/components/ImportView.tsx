import { useState } from 'react';
import type { Activity, Slot } from '../types';
import type { ImportResult } from '../importFeed';
import type { Summary } from '../checks';
import { dayOf, formatDay, formatPrice, timeOf } from '../time';
import { ArrowIcon, CheckIcon } from './icons';
import { tipHandlers, type TipApi } from './Tooltip';

interface Props {
  text: string;
  error: string | null;
  result: ImportResult | null;
  now: Summary;
  after: Summary | null;
  applied: boolean;
  activities: Activity[];
  onText: (text: string) => void;
  onLoadSample: () => void;
  onCompare: () => void;
  onApply: () => void;
  onDiscard: () => void;
  onBack: () => void;
  tip: TipApi;
}

const TILE_HELP = {
  New: 'Slots in the feed that do not exist here yet. They will be added.',
  Changed: 'The same slot with a different time, capacity, price or status. The value from the feed wins.',
  Unchanged: 'Identical to what is on sale. Nothing happens.',
  Rejected: 'Cannot be imported, for example because the activity does not exist here.',
};

export function ImportView(props: Props) {
  const { text, error, result, now, after, applied, activities, tip } = props;
  const nameOf = (id: string) => activities.find((a) => a.id === id)?.short ?? id;
  const label = (s: Slot) => `${nameOf(s.activityId)}, ${formatDay(dayOf(s.start))}, ${timeOf(s.start)}`;
  const step = applied ? 3 : result ? 3 : text.trim() ? 2 : 1;
  // The text box opens for the sample feed, or when the user chooses to paste their own.
  const [pasting, setPasting] = useState(false);
  const hasText = text.trim() !== '';
  const showBox = hasText || pasting;

  const tiles = result
    ? ([
        ['New', result.added.length],
        ['Changed', result.changed.length],
        ['Unchanged', result.unchanged],
        ['Rejected', result.rejected.length],
      ] as const)
    : [];

  return (
    <>
      <ol className="steps" aria-label="Import steps">
        {['Add a feed', 'Compare', 'Review and apply'].map((s, i) => (
          <li key={s} className={i + 1 < step || applied ? 'step step-done' : i + 1 === step ? 'step step-on' : 'step'}>
            <span className="step-num">{i + 1 < step || applied ? <CheckIcon /> : i + 1}</span>
            {s}
          </li>
        ))}
      </ol>

      <div className="import">
        <section className="import-input">
          <h2 className="section-title">Feed from your booking system</h2>
          <p className="section-hint">Paste the slots as JSON, or use the sample feed to try it. Nothing changes until you press Apply.</p>

          {showBox ? (
            <textarea className="feed" aria-label="Feed as JSON" spellCheck={false} autoFocus={pasting && !hasText} placeholder="Paste your feed here" value={text} onChange={(e) => props.onText(e.target.value)} />
          ) : (
            <div className="feed-empty">
              <p>No feed yet.</p>
              <button className="btn btn-primary" onClick={props.onLoadSample}>
                Load sample feed
              </button>
              <button className="link" onClick={() => setPasting(true)}>
                or paste your own
              </button>
            </div>
          )}

          {error && (
            <p className="feed-error" role="alert">
              {error}
            </p>
          )}

          {showBox && (
            <div className="import-actions">
              <button className={result ? 'btn' : 'btn btn-primary'} onClick={props.onCompare} disabled={applied}>
                Compare with what is on sale
              </button>
              <button className="btn" onClick={props.onLoadSample} {...tipHandlers(tip, <div className="tip-sub">Replaces the text with a prepared feed of 12 slots.</div>)}>
                Load sample feed
              </button>
            </div>
          )}
        </section>

        <section className="import-result" aria-live="polite">
          <h2 className="section-title">What would change</h2>
          {!result && (
            <div className="result-empty">
              <p>{hasText ? 'Press Compare to see what this feed would change.' : 'Add a feed to see what would change.'}</p>
            </div>
          )}

          {result && after && (
            <>
              <div className="tiles">
                {tiles.map(([name, n]) => (
                  <div className="tile" key={name} tabIndex={0} {...tipHandlers(tip, <div className="tip-sub">{TILE_HELP[name]}</div>)}>
                    <span className="tile-num">{n}</span>
                    <span className="tile-label">{name}</span>
                  </div>
                ))}
              </div>

              <p className="projection">
                <span>
                  Blockers <strong>{now.blockers}</strong>
                  <ArrowIcon />
                  <strong className={after.blockers < now.blockers ? 'better' : ''}>{after.blockers}</strong>
                </span>
                <span className="projection-sep" />
                <span>
                  Warnings <strong>{now.warnings}</strong>
                  <ArrowIcon />
                  <strong className={after.warnings < now.warnings ? 'better' : ''}>{after.warnings}</strong>
                </span>
                <span className="projection-note">{applied ? 'before and after' : 'now and after import'}</span>
              </p>

              {result.rejected.length > 0 && (
                <div className="group">
                  <h3 className="group-title">
                    <span className="pill pill-blocker">Blocker</span> Will not be imported
                  </h3>
                  <ul className="rows">
                    {result.rejected.map((s) => (
                      <li key={s.id}>
                        <span className="row-main">{s.id}</span>
                        <span className="row-sub">Activity "{s.activityId}" does not exist here. Create it first or correct the id.</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {result.changed.length > 0 && (
                <div className="group">
                  <h3 className="group-title">
                    <span className="pill pill-warning">Warning</span> Differs from what is on sale
                  </h3>
                  <ul className="rows">
                    {result.changed.map((c) => (
                      <li key={c.after.id}>
                        <span className="row-main">{label(c.before)}</span>
                        <span className="row-sub">{c.fields.join(', ')}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {result.added.length > 0 && (
                <div className="group">
                  <h3 className="group-title">
                    <span className="pill pill-ok">New</span> Will be added
                  </h3>
                  <ul className="rows">
                    {result.added.map((s) => (
                      <li key={s.id}>
                        <span className="row-main">{label(s)}</span>
                        <span className="row-sub">
                          capacity {s.capacity}, {formatPrice(s.priceAdult, s.currency)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {applied ? (
                <div className="applied">
                  <CheckIcon />
                  <span>Applied. New slots are marked blue in the calendar, and you can move them there.</span>
                  <button className="btn btn-primary" onClick={props.onBack}>
                    See the calendar
                  </button>
                </div>
              ) : (
                <div className="sticky-actions">
                  {after.blockers > 0 && <p className="section-hint">{after.blockers} blockers remain after this import. You will see them in the week.</p>}
                  <div className="import-actions">
                    <button
                      className="btn btn-primary"
                      onClick={props.onApply}
                      {...tipHandlers(
                        tip,
                        <div className="tip-sub">
                          Adds {result.added.length} slots and updates {result.changed.length}. Bookings are kept. Rejected slots are skipped.
                        </div>,
                      )}
                    >
                      Apply {result.added.length + result.changed.length} changes
                    </button>
                    <button className="btn" onClick={props.onDiscard}>
                      Discard
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </>
  );
}
