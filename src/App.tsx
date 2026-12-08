import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Dataset, Issue, Slot } from './types';
import { runChecks, summarise } from './checks';
import { compareFeed, parseFeed, type ImportResult } from './importFeed';
import { DEMO_NOW, WEEK, seed } from './data/seed';
import { sampleFeedText } from './data/sampleFeed';
import { dayOf, formatDay, formatDayLong, formatStamp, monthGrid, timeOf } from './time';
import { freeSlots, type FreeSlot } from './suggest';
import { MonthView } from './components/MonthView';
import { Summary } from './components/Summary';
import { WeekView } from './components/WeekView';
import { CheckPanel, type Filter } from './components/CheckPanel';
import { ImportView } from './components/ImportView';
import { Tooltip, tipHandlers, type TipApi, type TipState } from './components/Tooltip';
import { CalendarIcon, CheckIcon, ChevronIcon, ChevronLeftIcon, CloseIcon, CollapseIcon, ExpandIcon, ImportIcon, PlusIcon, ResetIcon, TrashIcon } from './components/icons';

type View = 'week' | 'import';
type Range = 'day' | 'week' | 'month';
const MONTH_GRID = monthGrid(2026, 12);
const CTX = { now: DEMO_NOW, days: WEEK };

export function App() {
  const [data, setData] = useState<Dataset>(seed);
  const [view, setView] = useState<View>('week');
  const [activityId, setActivityId] = useState(seed.activities[0].id);

  const [flash, setFlash] = useState<{ issue: Issue; nonce: number } | null>(null);
  const [openIssueId, setOpenIssueId] = useState<string | null>(null);
  const [hoverIssueId, setHoverIssueId] = useState<string | null>(null);
  const [hoverSlotId, setHoverSlotId] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const [showIntro, setShowIntro] = useState(true);
  const [tipState, setTipState] = useState<TipState | null>(null);

  const [range, setRange] = useState<Range>('week');
  const [day, setDay] = useState(WEEK[0]);
  const [expanded, setExpanded] = useState(false);
  const [newIds, setNewIds] = useState<Set<string>>(new Set());
  const [movingId, setMovingId] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [details, setDetails] = useState(false);
  const hideTimer = useRef<number | undefined>(undefined);
  const added = useRef(0);

  const [feedText, setFeedText] = useState('');
  const [feedError, setFeedError] = useState<string | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [before, setBefore] = useState<Dataset | null>(null);

  const issues = useMemo(() => runChecks(data, CTX), [data]);
  const summary = useMemo(() => summarise(data, issues), [data, issues]);
  const projected = useMemo(() => (result ? summarise(result.merged, runChecks(result.merged, CTX)) : null), [result]);
  const beforeSummary = useMemo(() => (before ? summarise(before, runChecks(before, CTX)) : null), [before]);

  const tip: TipApi = useMemo(
    () => ({
      show: (e, content: ReactNode) => {
        window.clearTimeout(hideTimer.current);
        setTipState({ rect: e.currentTarget.getBoundingClientRect(), content });
      },
      // A short delay gives the pointer time to travel onto the card, which then stays open.
      hide: () => {
        window.clearTimeout(hideTimer.current);
        hideTimer.current = window.setTimeout(() => setTipState(null), 220);
      },
    }),
    [],
  );

  // A tooltip would float away from its element on scroll, so it closes instead.
  useEffect(() => {
    const close = () => setTipState(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      close();
      setMovingId(null);
    };
    window.addEventListener('scroll', close, true);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  // Bring the slot behind the selected issue into view and let it pulse once.
  useEffect(() => {
    if (!flash || view !== 'week') return;
    const firstSlot = flash.issue.slotIds[0];
    document
      .getElementById(firstSlot ? `slot-${firstSlot}` : `empty-${flash.issue.id}`)
      ?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
    const timer = window.setTimeout(() => setFlash(null), 2400);
    return () => window.clearTimeout(timer);
  }, [flash, view]);

  // Keep the open issue visible inside the panel's own scroll area.
  useEffect(() => {
    if (!openIssueId) return;
    const item = document.getElementById(`issue-${openIssueId}`);
    const list = item?.closest('.issues') as HTMLElement | null;
    if (!item || !list) return;
    const top = item.offsetTop;
    if (top < list.scrollTop || top + item.offsetHeight > list.scrollTop + list.clientHeight) {
      list.scrollTo({ top: Math.max(0, top - 8), behavior: 'smooth' });
    }
  }, [openIssueId, filter]);

  const go = useCallback((next: View) => {
    setTipState(null);
    setMovingId(null);
    if (next !== 'week') setFlash(null);
    setView(next);
  }, []);

  function selectIssue(issue: Issue, fromPanel: boolean) {
    setTipState(null);
    const closing = fromPanel && openIssueId === issue.id;
    setDetails(true);
    setOpenIssueId(closing ? null : issue.id);
    if (!fromPanel && filter !== 'all' && filter !== issue.severity) setFilter('all');
    if (closing) return;
    if (issue.slotIds.length > 0 || issue.rule === 'empty-day') {
      if (issue.activityId) setActivityId(issue.activityId);
      // Make sure both the slot and its explanation are on screen.
      const slot = data.slots.find((s) => s.id === issue.slotIds[0]);
      const issueDay = slot ? dayOf(slot.start) : issue.id.slice(-10);
      if (range === 'month') setRange('week');
      if (range === 'day' && WEEK.includes(issueDay)) setDay(issueDay);
      setExpanded(false);
      setMovingId(null);
      setView('week');
      setFlash({ issue, nonce: Date.now() });
    }
  }

  function compare() {
    const parsed = parseFeed(feedText);
    if (!parsed.ok) {
      setFeedError(parsed.error);
      setResult(null);
      return;
    }
    setFeedError(null);
    setBefore(null);
    setResult(compareFeed(data, parsed.feed));
  }

  function apply() {
    if (!result) return;
    setTipState(null);
    setBefore(data);
    setData(result.merged);
    setNewIds((prev) => new Set([...prev, ...result.added.map((s) => s.id)]));
    setOpenIssueId(null);
  }

  // A free time either receives the slot that is being moved, or gets a new slot.
  function useFree(free: FreeSlot, droppedSlotId?: string) {
    setTipState(null);
    const target = droppedSlotId && newIds.has(droppedSlotId) ? droppedSlotId : movingId;
    setDragging(false);
    if (target) {
      setData((d) => ({ ...d, slots: d.slots.map((s) => (s.id === target ? { ...s, start: free.start } : s)) }));
      setMovingId(null);
      return;
    }
    added.current += 1;
    const slot: Slot = {
      id: `${free.key.replace(':', '')}-added-${added.current}`,
      activityId: free.activityId,
      start: free.start,
      durationMin: free.durationMin,
      capacity: free.capacity,
      booked: 0,
      priceAdult: free.priceAdult,
      currency: 'EUR',
      status: 'open',
    };
    setData((d) => ({ ...d, slots: [...d.slots, slot] }));
    setNewIds((prev) => new Set([...prev, slot.id]));
  }

  function removeMoving() {
    if (!movingId) return;
    const id = movingId;
    setData((d) => ({ ...d, slots: d.slots.filter((s) => s.id !== id) }));
    setNewIds((prev) => new Set([...prev].filter((x) => x !== id)));
    setMovingId(null);
  }

  function clearImport() {
    setResult(null);
    setBefore(null);
    setFeedError(null);
  }

  function reset() {
    setData(seed);
    setFeedText('');
    clearImport();
    setFlash(null);
    setOpenIssueId(null);
    setFilter('all');
    setActivityId(seed.activities[0].id);
    setRange('week');
    setDay(WEEK[0]);
    setExpanded(false);
    setDetails(false);
    setNewIds(new Set());
    setMovingId(null);
    setShowIntro(true);
    go('week');
  }

  const applied = before !== null;
  const activity = data.activities.find((a) => a.id === activityId) ?? data.activities[0];
  const hoveredIssue = issues.find((i) => i.id === hoverIssueId);
  const shownDays = range === 'day' ? [day] : WEEK;
  const movingSlot = data.slots.find((s) => s.id === movingId);
  const free = useMemo(
    () => (range !== 'month' && (expanded || movingId) ? freeSlots(data, activity.id, shownDays) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data, activity.id, range, day, expanded, movingId],
  );
  const blocked = useMemo(() => new Set(issues.filter((i) => i.severity === 'blocker').flatMap((i) => i.slotIds)), [issues]);
  const dayIndex = WEEK.indexOf(day);
  const title = range === 'day' ? formatDayLong(day) : range === 'week' ? 'Week of 14 December' : 'December 2026';
  const linkedIssueIds = useMemo(
    () => new Set(hoverSlotId ? issues.filter((i) => i.slotIds.includes(hoverSlotId)).map((i) => i.id) : []),
    [issues, hoverSlotId],
  );

  function tabStats(id: string) {
    const own = issues.filter((i) => i.activityId === id);
    return { blockers: own.filter((i) => i.severity === 'blocker').length, warnings: own.filter((i) => i.severity === 'warning').length };
  }

  return (
    <div className="app">
      <aside className="side">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true" />
          <div>
            <div className="brand-name">Supplier Availability Checker</div>
            <div className="brand-sub">Prototype</div>
          </div>
        </div>

        <nav className="nav" aria-label="Views">
          <button className={view === 'week' ? 'nav-item nav-on' : 'nav-item'} onClick={() => go('week')} aria-current={view === 'week' ? 'page' : undefined}>
            <CalendarIcon />
            Week
            {summary.blockers > 0 && <span className="nav-badge">{summary.blockers}</span>}
          </button>
          <button className={view === 'import' ? 'nav-item nav-on' : 'nav-item'} onClick={() => go('import')} aria-current={view === 'import' ? 'page' : undefined}>
            <ImportIcon />
            Import feed
          </button>
        </nav>

        <div className="side-foot">
          <div className="operator">
            <div className="operator-mark" aria-hidden="true">
              K
            </div>
            <div>
              <div className="operator-name">Kiez &amp; Canal Tours</div>
              <div className="operator-sub">Fictional operator, Berlin</div>
            </div>
          </div>
          <button className="nav-item" onClick={reset} {...tipHandlers(tip, <div className="tip-sub">Puts back the original sample data with all its problems.</div>)}>
            <ResetIcon />
            Reset demo data
          </button>
        </div>
      </aside>

      <main className="main">
        <header className="head">
          <div>
            <div className="title-block">
              <h1 className="title">{view === 'week' ? title : 'Import feed'}</h1>
              {view === 'week' && (
                <div className="seg" role="group" aria-label="Calendar range">
                  {(['day', 'week', 'month'] as const).map((r) => (
                    <button
                      key={r}
                      className={range === r ? 'seg-item seg-on' : 'seg-item'}
                      aria-pressed={range === r}
                      onClick={() => {
                        setTipState(null);
                        setFlash(null);
                        if (r === 'month') setMovingId(null);
                        setRange(r);
                      }}
                      {...tipHandlers(
                        tip,
                        <div className="tip-sub">
                          {r === 'day' ? 'One day, with larger cards.' : r === 'week' ? 'Seven days side by side.' : 'The whole month at a glance. Click a day to open it.'}
                        </div>,
                      )}
                    >
                      {r === 'day' ? 'Day' : r === 'week' ? 'Week' : 'Month'}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <p className="subtitle">
              Demo date {formatDay(DEMO_NOW.slice(0, 10))} 2026. Data last updated {formatStamp(data.updatedAt)}.
            </p>
          </div>
          {view === 'week' && (
            <button className="btn btn-primary" onClick={() => go('import')} {...tipHandlers(tip, <div className="tip-sub">Compare a feed from your booking system before anything changes.</div>)}>
              <PlusIcon />
              Import feed
            </button>
          )}
        </header>

        {view === 'week' ? (
          <>
            {showIntro && (
              <div className="intro">
                <ol className="intro-steps">
                  <li>
                    <span className="intro-num">1</span>
                    <span>
                      <strong>Find the marked slots.</strong> Start with blockers.
                    </span>
                  </li>
                  <li>
                    <span className="intro-num">2</span>
                    <span>
                      <strong>Hover</strong> for details, <strong>click</strong> for the fix.
                    </span>
                  </li>
                  <li>
                    <span className="intro-num">3</span>
                    <span>
                      <strong>Import a feed</strong> to fix several at once.
                    </span>
                  </li>
                </ol>
                <button className="icon-btn" aria-label="Hide these tips" onClick={() => setShowIntro(false)} {...tipHandlers(tip, <div className="tip-sub">Hide tips</div>)}>
                  <CloseIcon />
                </button>
              </div>
            )}

            <div className="tabs" role="tablist" aria-label="Activities">
              {data.activities.map((a) => {
                const s = tabStats(a.id);
                const kind = s.blockers > 0 ? 'blocker' : s.warnings > 0 ? 'warning' : 'ok';
                const text = kind === 'ok' ? 'No issues' : [s.blockers && `${s.blockers} blocker${s.blockers > 1 ? 's' : ''}`, s.warnings && `${s.warnings} warning${s.warnings > 1 ? 's' : ''}`].filter(Boolean).join(', ');
                return (
                  <button
                    key={a.id}
                    role="tab"
                    aria-selected={a.id === activity.id}
                    className={a.id === activity.id ? 'tab tab-on' : 'tab'}
                    onClick={() => {
                      setFlash(null);
                      setMovingId(null);
                      setActivityId(a.id);
                    }}
                    {...tipHandlers(tip, <div className="tip-sub">{text}</div>)}
                  >
                    {a.name}
                    <span className={`badge badge-${kind}`} aria-label={text}>
                      {kind === 'ok' ? <CheckIcon /> : s.blockers + s.warnings}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="content">
              <div className="week-wrap">
                <div className="cal-bar">
                  {range === 'day' && (
                    <div className="daynav">
                      <button className="icon-btn icon-btn-line" aria-label="Previous day" disabled={dayIndex <= 0} onClick={() => setDay(WEEK[dayIndex - 1])}>
                        <ChevronLeftIcon />
                      </button>
                      <button className="icon-btn icon-btn-line" aria-label="Next day" disabled={dayIndex >= WEEK.length - 1} onClick={() => setDay(WEEK[dayIndex + 1])}>
                        <ChevronIcon />
                      </button>
                    </div>
                  )}
                  {expanded && range !== 'month' && <span className="cal-hint">Dashed cards are free times for this tour. Click one to add a slot.</span>}
                  <span className="cal-spacer" />
                  {expanded && (
                    <button className="cal-status" onClick={() => setExpanded(false)} {...tipHandlers(tip, <div className="tip-sub">Show the checks again</div>)}>
                      <span className="pill pill-blocker">{summary.blockers} blockers</span>
                      <span className="pill pill-warning">{summary.warnings} warnings</span>
                    </button>
                  )}
                  <button
                    className="btn btn-small"
                    aria-pressed={expanded}
                    onClick={() => {
                      setTipState(null);
                      setExpanded(!expanded);
                    }}
                    {...tipHandlers(
                      tip,
                      <div className="tip-sub">{expanded ? 'Bring the checks back next to the calendar.' : 'More room for the calendar, plus free times where you could add a slot.'}</div>,
                    )}
                  >
                    {expanded ? <CollapseIcon /> : <ExpandIcon />}
                    {expanded ? 'Show checks' : 'Expand calendar'}
                  </button>
                </div>

                {movingSlot && !dragging && (
                  <div className="move-bar" role="status">
                    <span>
                      <strong>
                        Moving the {timeOf(movingSlot.start)} slot on {formatDay(dayOf(movingSlot.start))}.
                      </strong>{' '}
                      Click a dashed free time, or drag the slot onto one.
                    </span>
                    <button className="btn btn-small" onClick={removeMoving}>
                      <TrashIcon />
                      Remove slot
                    </button>
                    <button className="btn btn-small" onClick={() => setMovingId(null)}>
                      Cancel
                    </button>
                  </div>
                )}

                {range === 'month' ? (
                  <MonthView
                    activityName={activity.name}
                    grid={MONTH_GRID}
                    month={12}
                    dataDays={WEEK}
                    slots={data.slots.filter((s) => s.activityId === activity.id)}
                    issues={issues.filter((i) => i.activityId === activity.id)}
                    newIds={newIds}
                    onOpenDay={(d) => {
                      setTipState(null);
                      setDay(d);
                      setRange('day');
                    }}
                    tip={tip}
                  />
                ) : (
                  <WeekView
                    activityName={activity.name}
                    days={shownDays}
                    slots={data.slots.filter((s) => s.activityId === activity.id)}
                    issues={issues.filter((i) => i.activityId === activity.id)}
                    free={free}
                    newIds={newIds}
                    movingId={movingId}
                    flashSlotIds={flash?.issue.slotIds ?? []}
                    flashIssueId={flash?.issue.id ?? null}
                    linkedSlotIds={hoveredIssue?.slotIds ?? []}
                    onSelectIssue={(issue) => selectIssue(issue, false)}
                    onHoverSlot={setHoverSlotId}
                    onPickNew={(id) => {
                      setDragging(false);
                      setMovingId((cur) => (cur === id ? null : id));
                    }}
                    onDragNew={(id) =>
                      window.setTimeout(() => {
                        setDragging(true);
                        setMovingId(id);
                      }, 0)
                    }
                    onDragEnd={() => {
                      setDragging(false);
                      setMovingId(null);
                    }}
                    onFree={useFree}
                    tip={tip}
                  />
                )}

                <div className="legend" aria-label="Legend">
                  <span className="pill pill-blocker">Blocker</span>
                  <span className="pill pill-warning">Warning</span>
                  <span className="pill pill-new">New</span>
                  <span className="legend-item">
                    <span className="bar legend-bar">
                      <span className="bar-fill" style={{ width: '60%' }} />
                    </span>
                    Seats booked
                  </span>
                  <span className="legend-item">
                    <span className="legend-free" />
                    Free time
                  </span>
                  <span className="legend-item legend-muted">Grey card: closed</span>
                </div>

                <Summary
                  title={`${activity.short}: ${range === 'day' ? formatDay(day) : 'this week'} in numbers`}
                  days={shownDays}
                  slots={data.slots.filter((s) => s.activityId === activity.id)}
                  blocked={blocked}
                  onOpenDay={(d) => {
                    setTipState(null);
                    setDay(d);
                    setRange('day');
                  }}
                  tip={tip}
                />
              </div>
              {!expanded && (
              <CheckPanel
                summary={summary}
                issues={issues}
                filter={filter}
                openId={openIssueId}
                details={details}
                onToggleDetails={() => setDetails((d) => !d)}
                linkedIssueIds={linkedIssueIds}
                onFilter={(f) => {
                  setFilter(f);
                  setDetails(true);
                }}
                onSelect={(issue) => selectIssue(issue, true)}
                onHoverIssue={setHoverIssueId}
                tip={tip}
              />
              )}
            </div>
          </>
        ) : (
          <ImportView
            text={feedText}
            error={feedError}
            result={result}
            now={beforeSummary ?? summary}
            after={applied ? summary : projected}
            applied={applied}
            activities={data.activities}
            tip={tip}
            onText={(text) => {
              setFeedText(text);
              setFeedError(null);
              if (!applied) setResult(null);
            }}
            onLoadSample={() => {
              setFeedText(sampleFeedText);
              clearImport();
            }}
            onCompare={compare}
            onApply={apply}
            onDiscard={clearImport}
            onBack={() => {
              clearImport();
              setFeedText('');
              go('week');
            }}
          />
        )}

        <footer className="foot">Independent prototype with invented sample data. Not affiliated with any company.</footer>
      </main>

      <Tooltip tip={tipState} onEnter={() => window.clearTimeout(hideTimer.current)} onLeave={() => setTipState(null)} />
    </div>
  );
}
