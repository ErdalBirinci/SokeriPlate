import { useMemo } from 'react';
import {
  countLabel,
  formatClock,
  formatLongDate,
  formatPercent,
  greeting,
  hoursSince,
  isSameDay,
  relativeDay,
} from '../../lib/format';
import {
  buildInsights,
  pendingLabels,
  overallStats,
  type MealInsight,
} from '../../lib/insights';
import { BOLUS_LABEL } from '../../lib/types';
import { lastBackupAgeDays } from '../../lib/backup';
import { downloadReminder } from '../../lib/calendar';
import { lateText, untilText, upcomingChecks } from '../../lib/reminders';
import { navigate } from '../../lib/router';
import { useApp } from '../../state/app';
import {
  EmptyState,
  Icon,
  Ring,
  StatBlock,
  TrafficChip,
  toast,
} from '../ui';
import { WeeklyReviewCard } from './WeeklyReviewCard';
import { QuickLabelBar } from './QuickLabelBar';

interface DashboardProps {
  onLog: (mealId?: string) => void;
  onOpenEntry: (id: string) => void;
  onOpenMeal: (id: string) => void;
  onAddMeal: () => void;
  onOpenCoach: () => void;
}

export function Dashboard({ onLog, onOpenEntry, onOpenMeal, onAddMeal, onOpenCoach }: DashboardProps) {
  const { meals, entries, settings, loadDemo, clearDemo } = useApp();
  const now = new Date();

  const insights = useMemo(() => buildInsights(meals, entries), [meals, entries]);
  const insightByMeal = useMemo(
    () => new Map<string, MealInsight>(insights.map((insight) => [insight.mealId, insight])),
    [insights],
  );
  const stats = useMemo(() => overallStats(entries, 30), [entries]);
  const pending = useMemo(() => pendingLabels(entries), [entries]);
  const upcoming = useMemo(() => upcomingChecks(entries), [entries]);
  const todayEntries = useMemo(
    () => entries.filter((entry) => isSameDay(new Date(entry.eatenAt), now)),
    [entries, now],
  );

  const riskEntry = useMemo(() => {
    const candidates = entries.filter((entry) => {
      const age = hoursSince(entry.eatenAt);
      return !entry.cgm4h && age >= 2 && age <= 12;
    });
    for (const entry of candidates) {
      const insight = insightByMeal.get(entry.mealId);
      if (insight && insight.riskScore >= 65) return { entry, insight };
    }
    return null;
  }, [entries, insightByMeal]);

  const topMemory = useMemo(
    () => insights.filter((insight) => insight.logs > 0).slice(0, 3),
    [insights],
  );

  const favouriteMeals = useMemo(() => {
    const counts = new Map<string, number>();
    entries.forEach((entry) => counts.set(entry.mealId, (counts.get(entry.mealId) ?? 0) + 1));
    return [...meals]
      .sort((a, b) => (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0) || a.name.localeCompare(b.name, 'en'))
      .slice(0, 4);
  }, [meals, entries]);

  const pendingToday = pending.filter((item) => isSameDay(new Date(item.entry.eatenAt), now)).length;
  const summary =
    todayEntries.length > 0
      ? `Today: ${countLabel(todayEntries.length, 'meal log')} · ${pendingToday > 0 ? `${countLabel(pendingToday, 'label')} waiting` : 'no labels waiting'}`
      : entries.length > 0
        ? 'No logs today yet. Your saved history is safe; add a meal when you eat.'
        : 'No logs today yet. Your memory starts growing with the first meal.';

  const backupAge = lastBackupAgeDays();
  const backupFresh = backupAge !== null && backupAge <= 7;

  const handleDemo = async () => {
    try {
      await loadDemo();
      toast('Sample memory loaded.');
    } catch {
      toast('Sample data could not be loaded.', 'error');
    }
  };

  const hasDemo =
    meals.some((meal) => meal.id.startsWith('demo-meal-')) ||
    entries.some((entry) => entry.id.startsWith('demo-entry-'));

  const handleClearDemo = async () => {
    try {
      await clearDemo();
      toast('Sample records cleared. Your own logs are untouched.');
    } catch {
      toast('Sample records could not be cleared.', 'error');
    }
  };

  if (meals.length === 0 && entries.length === 0) {
    return (
      <>
        <div className="page-head">
          <div>
            <span className="page-eyebrow">{formatLongDate(now)}</span>
            <h1 className="page-title">
              {greeting(now)}
              {settings.name ? `, ${settings.name}` : ''}
            </h1>
            <p className="page-sub">{summary}</p>
          </div>
        </div>
        <div className="welcome-panel">
          <span className="welcome-orbit" aria-hidden="true" />
          <span className="welcome-emoji" aria-hidden="true">
            🍽
          </span>
          <h2>Memory starts with the first log.</h2>
          <p>
            Enter a meal’s macros once, then just pick it each time. As 2-hour and 4-hour labels arrive,
            SokeriPlate learns what that meal does in your body.
          </p>
          <div className="welcome-actions">
            <button type="button" className="btn btn-primary" onClick={onAddMeal}>
              <Icon name="plus" size={16} />
              Add my first meal
            </button>
            <button type="button" className="btn btn-secondary" onClick={handleDemo}>
              <Icon name="spark" size={16} />
              Explore with sample data
            </button>
          </div>
          <div className="welcome-steps">
            <span>
              <b>1</b> Add a meal
            </span>
            <span>
              <b>2</b> Log the meal
            </span>
            <span>
              <b>3</b> Label the 2nd and 4th hour
            </span>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <div className="page-head">
        <div>
          <span className="page-eyebrow">{formatLongDate(now)}</span>
          <h1 className="page-title">
            {greeting(now)}
            {settings.name ? `, ${settings.name}` : ''}
          </h1>
          <p className="page-sub">{summary}</p>
        </div>
      </div>

      {hasDemo ? (
        <div className="alert-card alert-mint demo-banner">
          <span className="alert-icon">
            <Icon name="spark" size={16} />
          </span>
          <div className="alert-copy">
            <b>Sample week is loaded</b>
            <p>These meals and labels are examples. Clear them whenever you are ready to start your own memory.</p>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => void handleClearDemo()}>
            Clear sample
          </button>
        </div>
      ) : null}

      {riskEntry ? (
        <div className="alert-card alert-warm">
          <span className="alert-icon">
            <Icon name="bell" size={16} />
          </span>
          <div className="alert-copy">
            <b>
              {riskEntry.entry.mealName} · 3–4 hour window
            </b>
            <p>
              {riskEntry.insight.trackedPairs > 0
                ? `This meal has shown a delayed rise ${Math.round(riskEntry.insight.delayedRate * 100)}% of the time.`
                : 'Macro load is high. Add the 4-hour label for this meal.'}{' '}
              The {formatClock(riskEntry.entry.eatenAt)} log is waiting for its 4-hour label.
            </p>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => onOpenEntry(riskEntry.entry.id)}>
            Label it
          </button>
        </div>
      ) : (
        pending.length > 0 && (
          <div className="alert-card alert-mint">
            <span className="alert-icon">
              <Icon name="clock" size={16} />
            </span>
            <div className="alert-copy">
              <b>{countLabel(pending.length, 'log')} waiting for labels</b>
              <p>Delayed rises cannot be learned without 2-hour and 4-hour labels.</p>
            </div>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onOpenCoach}>
              Complete labels
            </button>
          </div>
        )
      )}

      <WeeklyReviewCard onOpenCoach={onOpenCoach} onOpenMeal={onOpenMeal} onLog={() => onLog()} />

      <div className="dash-grid">
        <div className="dash-main">
          <section className="panel">
            <div className="panel-head">
              <h2>Today</h2>
              <span className="count">{countLabel(todayEntries.length, 'log')}</span>
            </div>
            {todayEntries.length ? (
              <div className="entry-list">
                {todayEntries.map((entry) => {
                  const insight = insightByMeal.get(entry.mealId);
                  return (
                    <div className="entry-row-wrap" key={entry.id}>
                      <button
                        type="button"
                        className="entry-row"
                        onClick={() => onOpenEntry(entry.id)}
                      >
                        <span className="entry-time">{formatClock(entry.eatenAt)}</span>
                        <span className="entry-emoji">{insight?.emoji ?? '🍽'}</span>
                        <span className="entry-main">
                          <b>{entry.mealName}</b>
                          <small>
                            {entry.carbsG} g carbs · {entry.bolusUnits} U · {BOLUS_LABEL[entry.bolusKind]}
                            {entry.portion !== 1 ? ` · ${entry.portion} servings` : ''}
                          </small>
                        </span>
                        <span className="entry-tags">
                          <span className="tag-label">2h</span>
                          <TrafficChip value={entry.cgm2h} muted />
                          <span className="tag-label">4h</span>
                          <TrafficChip value={entry.cgm4h} muted />
                        </span>
                        <span className="entry-chevron">
                          <Icon name="chevron" size={15} />
                        </span>
                      </button>
                      <QuickLabelBar entry={entry} />
                    </div>
                  );
                })}
              </div>
            ) : (
              <EmptyState
                icon="clock"
                title="No logs for today"
                text="When you add a meal, it appears here by time and the app remembers the follow-up for you."
                action={
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => onLog()}>
                    <Icon name="plus" size={15} />
                    Log a meal
                  </button>
                }
              />
            )}
          </section>

          <section className="panel">
            <div className="panel-head">
              <h2>Waiting for follow-up</h2>
              <span className="panel-head-side">
                <span className="count">{pending.length}</span>
                {pending.length > 0 && (
                  <button type="button" className="panel-link" onClick={onOpenCoach}>
                    Coach
                    <Icon name="arrow" size={13} />
                  </button>
                )}
              </span>
            </div>
            {upcoming.length > 0 && (
              <div className="pending-soon">
                <Icon name="clock" size={14} />
                <span>
                  Next check in {untilText(upcoming[0].minutesUntil)} · {upcoming[0].entry.mealName} ·{' '}
                  {upcoming[0].hour}-hour
                </span>
                <button
                  type="button"
                  className="panel-link"
                  onClick={() => downloadReminder(upcoming[0].entry, [upcoming[0].hour])}
                >
                  Remind me
                  <Icon name="arrow" size={12} />
                </button>
              </div>
            )}
            {pending.length ? (
              <div className="pending-list">
                {pending.slice(0, 4).map(({ entry, needs }) => {
                  const hour = needs[0] === '2h' ? 2 : 4;
                  const minutesLate = Math.round(
                    (now.getTime() - (new Date(entry.eatenAt).getTime() + hour * 3_600_000)) / 60_000,
                  );
                  return (
                  <div className="pending-item" key={entry.id}>
                    <div className="pending-main">
                      <b>{entry.mealName}</b>
                      <small>
                        {relativeDay(entry.eatenAt)} · {formatClock(entry.eatenAt)} · {hour}-hour{' '}
                        <em className="pending-late">{lateText(Math.max(1, minutesLate))}</em>
                      </small>
                    </div>
                    <div className="pending-tags">
                      {needs.includes('2h') && (
                        <button
                          type="button"
                          className="chip-button"
                          onClick={() => onOpenEntry(entry.id)}
                        >
                          2-hour
                        </button>
                      )}
                      {needs.includes('4h') && (
                        <button
                          type="button"
                          className="chip-button chip-button-warm"
                          onClick={() => onOpenEntry(entry.id)}
                        >
                          4-hour
                        </button>
                      )}
                      <button
                        type="button"
                        className="chip-button chip-button-quiet"
                        title="Add these check-ins to your calendar"
                        aria-label={`Add a calendar reminder for ${entry.mealName}`}
                        onClick={() => downloadReminder(entry, needs.map((need) => (need === '2h' ? 2 : 4)))}
                      >
                        <Icon name="clock" size={13} /> Calendar
                      </button>
                    </div>
                  </div>
                  );
                })}
                {pending.length > 4 && (
                  <p className="panel-footnote">+{pending.length - 4} more logs waiting.</p>
                )}
              </div>
            ) : (
              <p className="muted-line">
                <Icon name="check" size={14} /> No labels waiting right now. Logs that are due appear here.
              </p>
            )}
          </section>

          <section className="panel">
            <div className="panel-head">
              <h2>Your regulars</h2>
              <button type="button" className="panel-link" onClick={() => navigate('/app/?tab=meals')}>
                Library
                <Icon name="arrow" size={13} />
              </button>
            </div>
            <div className="quick-strip">
              {favouriteMeals.map((meal) => (
                <button
                  type="button"
                  className="quick-chip"
                  key={meal.id}
                  onClick={() => onLog(meal.id)}
                >
                  <span>{meal.emoji}</span>
                  {meal.name}
                  <Icon name="plus" size={12} />
                </button>
              ))}
              <button type="button" className="quick-chip quick-chip-new" onClick={onAddMeal}>
                <Icon name="plus" size={13} />
                New meal
              </button>
            </div>
          </section>
        </div>

        <aside className="dash-side">
          <div className="stat-grid">
            <StatBlock
              label="In range in 30 days"
              value={stats.resolved ? formatPercent(stats.greenRate) : '—'}
              hint={countLabel(stats.resolved, 'labelled log')}
              icon="target"
              tone="mint"
            />
            <StatBlock
              label="Delayed rises"
              value={stats.delayedCount}
              hint={countLabel(stats.trackedPairs, 'paired log')}
              icon="flame"
              tone="peach"
            />
            <StatBlock
              label="Average bolus"
              value={stats.avgBolus !== null ? `${stats.avgBolus.toFixed(1)} U` : '—'}
              hint={countLabel(stats.activeMeals, 'active meal')}
              icon="bolt"
              tone="amber"
            />
            <StatBlock
              label="In memory"
              value={meals.length}
              hint={`${countLabel(stats.daysTracked, 'day')} logged`}
              icon="book"
              tone="plain"
            />
          </div>

          <button
            type="button"
            className={`panel backup-nudge${backupFresh ? ' is-fresh' : ' is-stale'}`}
            onClick={() => navigate('/app/?tab=settings')}
          >
            <span className="backup-nudge-icon">
              <Icon name={backupFresh ? 'shield' : 'alert'} size={16} />
            </span>
            <span>
              <b>{backupFresh ? 'Backup is fresh' : 'Your data has one copy'}</b>
              <small>
                {backupFresh
                  ? `Last backup ${backupAge === 0 ? 'today' : `${backupAge} day${backupAge === 1 ? '' : 's'} ago`}.`
                  : backupAge === null
                    ? 'Make an encrypted backup before this browser is your only copy.'
                    : `Last backup ${backupAge} days ago. Refresh it in Settings.`}
              </small>
            </span>
            <Icon name="arrow" size={14} />
          </button>

          <section className="panel">
            <div className="panel-head">
              <h2>Memory</h2>
              <span className="count">by tendency</span>
            </div>
            {topMemory.length ? (
              <div className="memory-list">
                {topMemory.map((insight) => (
                  <button
                    type="button"
                    className="memory-item"
                    key={insight.mealId}
                    onClick={() => onOpenMeal(insight.mealId)}
                  >
                    <span className="memory-item-emoji">{insight.emoji}</span>
                    <span className="memory-item-main">
                      <b>{insight.name}</b>
                      <small>
                        {insight.trackedPairs
                          ? `${insight.delayed}/${insight.trackedPairs} delayed · ${countLabel(insight.logs, 'log')}`
                          : `${countLabel(insight.logs, 'log')} · waiting for 4-hour`}
                      </small>
                    </span>
                    <Ring
                      value={insight.successRate}
                      size={42}
                      thickness={4}
                      tone={insight.riskScore >= 65 ? 'peach' : 'mint'}
                    >
                      {insight.resolved ? (
                        <>
                          {Math.round(insight.successRate * 100)}
                          <small>%</small>
                        </>
                      ) : (
                        '—'
                      )}
                    </Ring>
                  </button>
                ))}
              </div>
            ) : (
              <p className="muted-line">Add your first logs to build meal memory.</p>
            )}
          </section>

          <div className="tip-card">
            <span className="tip-icon">
              <Icon name="spark" size={16} />
            </span>
            <b>The delayed-rise rule</b>
            <p>
              Add the 4-hour label even when the 2-hour looks good. The system only learns delayed rises
              by comparing both labels.
            </p>
          </div>
        </aside>
      </div>
    </>
  );
}
