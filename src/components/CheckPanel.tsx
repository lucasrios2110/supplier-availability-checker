import { useCallback, useEffect, useRef, useState } from 'react';
import type { Issue, Severity } from '../types';
import type { Summary } from '../checks';
import { CheckIcon, ChevronDownIcon, ChevronIcon } from './icons';
import { tipHandlers, type TipApi } from './Tooltip';

export type Filter = Severity | 'all';

interface Props {
  summary: Summary;
  issues: Issue[];
  filter: Filter;
  openId: string | null;
  details: boolean;
  onToggleDetails: () => void;
  linkedIssueIds: Set<string>;
  onFilter: (f: Filter) => void;
  onSelect: (issue: Issue) => void;
  onHoverIssue: (issueId: string | null) => void;
  tip: TipApi;
}

const LABEL: Record<Severity, string> = { blocker: 'Blocker', warning: 'Warning', info: 'Info' };

const MEANING: Record<Filter, string> = {
  all: 'Every issue, most serious first.',
  blocker: 'Stops a sale or leads to a cancellation. Fix these first.',
  warning: 'Probably a mistake. Worth a look before you publish.',
  info: 'Good to know. Nothing is broken.',
};

export function CheckPanel(props: Props) {
  const { summary, issues, filter, openId, details, linkedIssueIds, onFilter, onSelect, onHoverIssue, tip } = props;
  const shown = filter === 'all' ? issues : issues.filter((i) => i.severity === filter);
  const share = summary.open > 0 ? (summary.ready / summary.open) * 100 : 100;

  // Tells the reader when the list continues below the visible part.
  const listRef = useRef<HTMLUListElement>(null);
  const [scroll, setScroll] = useState({ more: false, below: 0, scrolled: false });
  const measure = useCallback(() => {
    const list = listRef.current;
    if (!list) return setScroll((cur) => (cur.more || cur.scrolled ? { more: false, below: 0, scrolled: false } : cur));
    const edge = list.scrollTop + list.clientHeight;
    const below = Array.from(list.children).filter((li) => (li as HTMLElement).offsetTop + 24 > edge).length;
    const next = { more: edge < list.scrollHeight - 4, below, scrolled: list.scrollTop > 2 };
    setScroll((cur) => (cur.more === next.more && cur.below === next.below && cur.scrolled === next.scrolled ? cur : next));
  }, []);
  // The panel ends at the bottom of the window, so the end of the list and the scroll cue are always on screen.
  const panelRef = useRef<HTMLElement>(null);
  const [maxHeight, setMaxHeight] = useState<number | undefined>(undefined);
  const fit = useCallback(() => {
    const panel = panelRef.current;
    if (!panel) return;
    const top = panel.getBoundingClientRect().top + window.scrollY;
    const next = window.innerWidth > 1340 ? Math.max(320, window.innerHeight - Math.max(top, 16) - 24) : undefined;
    setMaxHeight((cur) => (cur === next ? cur : next));
  }, []);
  useEffect(() => {
    fit();
    measure();
  });
  useEffect(() => {
    const onResize = () => {
      fit();
      measure();
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [fit, measure]);

  const chips: { key: Filter; label: string; count: number }[] = [
    { key: 'all', label: 'All', count: issues.length },
    { key: 'blocker', label: 'Blockers', count: summary.blockers },
    { key: 'warning', label: 'Warnings', count: summary.warnings },
    { key: 'info', label: 'Info', count: summary.infos },
  ];

  return (
    <aside className={details && issues.length > 0 ? 'panel panel-open' : 'panel'} aria-label="Checks" ref={panelRef} style={maxHeight ? { maxHeight } : undefined}>
      <div className="panel-top">
        <h2 className="panel-title">Checks</h2>
        <p className="panel-summary">
          <strong>
            {summary.ready} of {summary.open}
          </strong>{' '}
          open slots are ready to sell
        </p>
        <div
          className="progress"
          role="progressbar"
          aria-valuenow={summary.ready}
          aria-valuemin={0}
          aria-valuemax={summary.open}
          aria-label="Slots ready to sell"
          {...tipHandlers(tip, <div className="tip-sub">A slot is ready when it is open and no blocker points at it.</div>)}
        >
          <span style={{ width: `${share}%` }} />
        </div>

        <div className="chips" role="group" aria-label="Filter by severity">
          {chips
            .filter((c) => c.key === 'all' || c.count > 0)
            .map((c) => (
              <button
                key={c.key}
                className={`chip chip-${c.key}${filter === c.key ? ' chip-on' : ''}`}
                aria-pressed={filter === c.key}
                onClick={() => onFilter(c.key)}
                {...tipHandlers(tip, <div className="tip-sub">{MEANING[c.key]}</div>)}
              >
                {c.label} <span className="chip-count">{c.count}</span>
              </button>
            ))}
          {issues.length > 0 && (
            <button
              className={details ? 'details-toggle details-on' : 'details-toggle'}
              aria-expanded={details}
              onClick={props.onToggleDetails}
              {...tipHandlers(tip, <div className="tip-sub">{details ? 'Hide the list of issues.' : 'List every issue with why it matters and how to fix it.'}</div>)}
            >
              {details ? 'Hide details' : 'Show details'}
              <ChevronDownIcon />
            </button>
          )}
        </div>
      </div>

      {issues.length === 0 ? (
        <div className="panel-clean">
          <CheckIcon />
          <span>Nothing to fix. Every open slot can be sold.</span>
        </div>
      ) : !details ? null : (
        <div className={scroll.scrolled ? 'issues-wrap issues-scrolled' : 'issues-wrap'}>
        <ul className="issues" ref={listRef} onScroll={measure} tabIndex={-1}>
          {shown.map((issue) => {
            const open = issue.id === openId;
            const linked = linkedIssueIds.has(issue.id);
            const canJump = issue.slotIds.length > 0 || issue.rule === 'empty-day';
            return (
              <li key={issue.id} id={`issue-${issue.id}`}>
                <button
                  className={['issue', open ? 'issue-open' : '', linked ? 'issue-linked' : ''].filter(Boolean).join(' ')}
                  aria-expanded={open}
                  onClick={() => onSelect(issue)}
                  onMouseEnter={() => onHoverIssue(issue.id)}
                  onMouseLeave={() => onHoverIssue(null)}
                  onFocus={() => onHoverIssue(issue.id)}
                  onBlur={() => onHoverIssue(null)}
                >
                  <span className="issue-head">
                    <span className={`pill pill-${issue.severity}`}>{LABEL[issue.severity]}</span>
                    <span className="issue-title">{issue.title}</span>
                    <span className="issue-chevron" aria-hidden="true">
                      <ChevronIcon />
                    </span>
                  </span>
                  <span className="issue-where">{issue.where}</span>
                  {open && (
                    <span className="issue-detail">
                      <span className="issue-text">
                        <span className="issue-label">Why it matters</span>
                        {issue.why}
                      </span>
                      <span className="issue-text">
                        <span className="issue-label">How to fix</span>
                        {issue.fix}
                      </span>
                    </span>
                  )}
                  {!open && <span className="issue-hint">{canJump ? 'Click to show the slot and how to fix it' : 'Click for details'}</span>}
                </button>
              </li>
            );
          })}
        </ul>
        {scroll.more && <div className="scroll-more" aria-hidden="true" />}
        </div>
      )}
    </aside>
  );
}
