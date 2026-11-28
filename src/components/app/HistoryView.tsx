import { useEffect, useMemo, useState } from 'react';
import { downloadEntriesCsv } from '../../lib/export';
import {
  countLabel,
  dayKey,
  formatClock,
  formatLongDate,
  relativeDay,
} from '../../lib/format';
import { hasDelayedRise, latestStatus } from '../../lib/insights';
import { navigate, useLocation, useSearchParams } from '../../lib/router';
import {
  BOLUS_LABEL,
  CONTEXT_LABEL,
  type Entry,
  type MealContext,
  type TrafficLight,
} from '../../lib/types';
import { useApp } from '../../state/app';
import { EmptyState, Icon, TrafficChip } from '../ui';
import { QuickLabelBar } from './QuickLabelBar';

interface HistoryViewProps {
  onOpenEntry: (id: string) => void;
  onLog: () => void;
}

type RangeKey = 'all' | '7' | '30' | '90' | '365';
type StatusKey = 'all' | 'paired' | 'waiting' | 'delayed' | 'green';

const RANGE_OPTIONS: Array<{ key: RangeKey; label: string }> = [
  { key: '7', label: '7 days' },
  { key: '30', label: '30 days' },
  { key: '90', label: '90 days' },
  { key: '365', label: 'Last year' },
  { key: 'all', label: 'All time' },
];

const STATUS_OPTIONS: Array<{ key: StatusKey; label: string }> = [
  { key: 'all', label: 'All logs' },
  { key: 'waiting', label: 'Waiting for labels' },
  { key: 'paired', label: 'Paired labels' },
  { key: 'delayed', label: 'Delayed rises' },
  { key: 'green', label: 'In range' },
];

const CONTEXT_OPTIONS = Object.entries(CONTEXT_LABEL) as Array<[MealContext, string]>;
const PAGE_SIZE = 60;

function matchesStatus(entry: Entry, status: StatusKey): boolean {
  if (status === 'all') return true;
  if (status === 'waiting') return !entry.cgm2h || !entry.cgm4h;
  if (status === 'paired') return !!entry.cgm2h && !!entry.cgm4h;
  if (status === 'delayed') return hasDelayedRise(entry);
  return latestStatus(entry) === 'green';
}

function rowTone(entry: Entry): TrafficLight | null {
  return latestStatus(entry);
}

export function HistoryView({ onOpenEntry, onLog }: HistoryViewProps) {
  const { entries, meals } = useApp();
  const location = useLocation();
  const params = useSearchParams(location);
  const query = params.get('q') ?? '';
  const range = (RANGE_OPTIONS.some((item) => item.key === params.get('range'))
    ? params.get('range')
    : '30') as RangeKey;
  const status = (STATUS_OPTIONS.some((item) => item.key === params.get('status'))
    ? params.get('status')
    : 'all') as StatusKey;
  const rawContext = params.get('context');
  const context = (rawContext && rawContext in CONTEXT_LABEL ? rawContext : 'all') as MealContext | 'all';
  const activeMeals = useMemo(
    () => meals.filter((meal) => entries.some((entry) => entry.mealId === meal.id)),
    [meals, entries],
  );
  const requestedMeal = params.get('meal');
  const mealId = requestedMeal && activeMeals.some((meal) => meal.id === requestedMeal) ? requestedMeal : 'all';
  const oldestFirst = params.get('sort') === 'oldest';
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);

  useEffect(() => {
    setVisibleLimit(PAGE_SIZE);
  }, [query, range, status, mealId, context, oldestFirst]);

  const setFilter = (key: string, value: string | null) => {
    const next = new URLSearchParams(params);
    next.set('tab', 'history');
    const isDefault =
      !value ||
      (key === 'range' && value === '30') ||
      (key === 'status' && value === 'all') ||
      (key === 'meal' && value === 'all') ||
      (key === 'context' && value === 'all');
    if (isDefault) {
      next.delete(key);
    } else {
      next.set(key, value);
    }
    navigate(`/app/?${next.toString()}`, { replace: true });
  };

  const filtered = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase('en-US');
    const cutoff = range === 'all' ? 0 : Date.now() - Number(range) * 86_400_000;
    return [...entries]
      .filter((entry) => {
        if (cutoff && new Date(entry.eatenAt).getTime() < cutoff) return false;
        if (mealId !== 'all' && entry.mealId !== mealId) return false;
        if (context !== 'all' && !(entry.context ?? []).includes(context)) return false;
        if (!matchesStatus(entry, status)) return false;
        if (!needle) return true;
        const contextText = (entry.context ?? []).map((key) => CONTEXT_LABEL[key]).join(' ');
        return `${entry.mealName} ${entry.notes} ${contextText}`.toLocaleLowerCase('en-US').includes(needle);
      })
      .sort((a, b) =>
        oldestFirst ? a.eatenAt.localeCompare(b.eatenAt) : b.eatenAt.localeCompare(a.eatenAt),
      );
  }, [entries, query, range, status, mealId, context, oldestFirst]);

  const visible = useMemo(() => filtered.slice(0, visibleLimit), [filtered, visibleLimit]);

  const groups = useMemo(() => {
    const map = new Map<string, Entry[]>();
    for (const entry of visible) {
      const key = dayKey(entry.eatenAt);
      const list = map.get(key);
      if (list) list.push(entry);
      else map.set(key, [entry]);
    }
    return [...map.entries()];
  }, [visible]);

  const hasFilters =
    query || range !== '30' || status !== 'all' || mealId !== 'all' || context !== 'all' || oldestFirst;

  const reset = () => {
    navigate('/app/?tab=history', { replace: true });
  };

  return (
    <div className="history-page">
      <div className="page-head">
        <div>
          <span className="page-eyebrow">Every meal, one place</span>
          <h1 className="page-title">History</h1>
          <p className="page-sub">
            {countLabel(entries.length, 'log')} saved · {countLabel(filtered.length, 'result')} in this view.
            Open any row or use the one-tap labels below it.
          </p>
        </div>
        <div className="page-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => downloadEntriesCsv(filtered)}
            disabled={!filtered.length}
          >
            <Icon name="download" size={15} />
            Export CSV
          </button>
        </div>
      </div>

      <div className="history-toolbar panel">
        <div className="history-search">
          <Icon name="search" size={16} />
          <input
            className="input"
            type="search"
            placeholder="Search meals or notes…"
            value={query}
            onChange={(event) => setFilter('q', event.target.value || null)}
            aria-label="Search history"
          />
        </div>
        <select
          className="input"
          value={mealId}
          onChange={(event) => setFilter('meal', event.target.value)}
          aria-label="Filter by meal"
        >
          <option value="all">All meals</option>
          {activeMeals.map((meal) => (
            <option key={meal.id} value={meal.id}>
              {meal.emoji} {meal.name}
            </option>
          ))}
        </select>
        <select
          className="input"
          value={range}
          onChange={(event) => setFilter('range', event.target.value)}
          aria-label="Date range"
        >
          {RANGE_OPTIONS.map((item) => (
            <option key={item.key} value={item.key}>
              {item.label}
            </option>
          ))}
        </select>
        <select
          className="input"
          value={status}
          onChange={(event) => setFilter('status', event.target.value)}
          aria-label="Label status"
        >
          {STATUS_OPTIONS.map((item) => (
            <option key={item.key} value={item.key}>
              {item.label}
            </option>
          ))}
        </select>
        <select
          className="input"
          value={context}
          onChange={(event) => setFilter('context', event.target.value)}
          aria-label="Filter by context"
        >
          <option value="all">All contexts</option>
          {CONTEXT_OPTIONS.map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
        <button
          type="button"
          className={`btn btn-quiet btn-sm history-sort${oldestFirst ? ' is-active' : ''}`}
          onClick={() => setFilter('sort', oldestFirst ? null : 'oldest')}
        >
          <Icon name="clock" size={14} />
          {oldestFirst ? 'Oldest first' : 'Newest first'}
        </button>
        {hasFilters && (
          <button type="button" className="mini-link" onClick={reset}>
            Clear filters
          </button>
        )}
      </div>

      {entries.length === 0 ? (
        <EmptyState
          icon="clock"
          title="No history yet"
          text="Your first meal log will appear here. Every entry stays on this device."
          action={
            <button type="button" className="btn btn-primary btn-sm" onClick={onLog}>
              <Icon name="plus" size={15} />
              Log your first meal
            </button>
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon="search"
          title="No logs match"
          text="Try a wider date range or clear the filters."
          action={
            <button type="button" className="btn btn-secondary btn-sm" onClick={reset}>
              Clear filters
            </button>
          }
        />
      ) : (
        <div className="history-groups">
          {groups.map(([key, rows]) => {
            const date = new Date(`${key}T12:00:00`);
            return (
              <section className="history-group" key={key}>
                <div className="history-day-head">
                  <h2>{relativeDay(rows[0].eatenAt)}</h2>
                  <span>{formatLongDate(date)}</span>
                  <span className="history-day-count">{countLabel(rows.length, 'log')}</span>
                </div>
                <div className="panel history-day-panel">
                  {rows.map((entry) => {
                    const tone = rowTone(entry);
                    return (
                      <div className="history-entry-wrap" key={entry.id}>
                        <button
                          type="button"
                          className="history-entry-row"
                          onClick={() => onOpenEntry(entry.id)}
                        >
                          <span className="history-entry-time">
                            <b>{formatClock(entry.eatenAt)}</b>
                            <small>{entry.portion}×</small>
                          </span>
                          <span className="history-entry-main">
                            <b>{entry.mealName}</b>
                            <small>
                              {entry.carbsG} g carbs · {entry.bolusUnits} U · {BOLUS_LABEL[entry.bolusKind]}
                              {entry.preBolusMin ? ` · ${entry.preBolusMin} min pre-bolus` : ''}
                            </small>
                            {(entry.context?.length || entry.notes) && (
                              <span className="history-entry-context">
                                {(entry.context ?? []).map((key) => (
                                  <span key={key}>{CONTEXT_LABEL[key]}</span>
                                ))}
                                {entry.notes && <em>{entry.notes}</em>}
                              </span>
                            )}
                          </span>
                          <span className="history-entry-labels">
                            <span className="history-label-pair">
                              <span className="history-label-key">2h</span>
                              <TrafficChip value={entry.cgm2h} emptyLabel="Missing" />
                            </span>
                            <span className="history-label-pair">
                              <span className="history-label-key">4h</span>
                              <TrafficChip value={entry.cgm4h} emptyLabel="Missing" />
                            </span>
                          </span>
                          {tone && <i className={`history-tone history-tone-${tone}`} aria-hidden="true" />}
                          <Icon name="chevron" size={15} />
                        </button>
                        <QuickLabelBar entry={entry} />
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
          {visible.length < filtered.length && (
            <div className="history-more">
              <span>
                Showing {visible.length} of {filtered.length} matching logs.
              </span>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setVisibleLimit((value) => value + PAGE_SIZE)}
              >
                Load more logs
              </button>
            </div>
          )}
          <p className="history-footnote">
            <Icon name="shield" size={13} /> CSV export includes labels, portions, bolus strategy,
            pre-bolus timing, context and notes. Percentages describe this sample only; small samples can look
            stronger than they are. Nothing leaves this device unless you export it.
          </p>
        </div>
      )}
    </div>
  );
}
