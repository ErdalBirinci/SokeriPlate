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

interface DashboardProps {
  onLog: (mealId?: string) => void;
  onOpenEntry: (id: string) => void;
  onOpenMeal: (id: string) => void;
  onAddMeal: () => void;
  onOpenCoach: () => void;
}

export function Dashboard({ onLog, onOpenEntry, onOpenMeal, onAddMeal, onOpenCoach }: DashboardProps) {
  const { meals, entries, settings, loadDemo } = useApp();
  const now = new Date();

  const insights = useMemo(() => buildInsights(meals, entries), [meals, entries]);
  const insightByMeal = useMemo(
    () => new Map<string, MealInsight>(insights.map((insight) => [insight.mealId, insight])),
    [insights],
  );
  const stats = useMemo(() => overallStats(entries, 30), [entries]);
  const pending = useMemo(() => pendingLabels(entries), [entries]);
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

  const weekEntries = useMemo(
    () => entries.filter((entry) => new Date(entry.eatenAt).getTime() >= now.getTime() - 7 * 86_400_000),
    [entries, now],
  );
  const weekTagged = weekEntries.filter((entry) => entry.cgm2h || entry.cgm4h).length;
  const weekPairs = weekEntries.filter((entry) => entry.cgm2h && entry.cgm4h).length;
  const ritual = [
    { key: 'logs', label: '3 meal logs', value: `${Math.min(weekEntries.length, 3)}/3`, done: weekEntries.length >= 3 },
    { key: 'tagged', label: '3 labelled logs', value: `${Math.min(weekTagged, 3)}/3`, done: weekTagged >= 3 },
    { key: 'pairs', label: '2 label pairs', value: `${Math.min(weekPairs, 2)}/2`, done: weekPairs >= 2 },
  ];

  const pendingToday = pending.filter((item) => isSameDay(new Date(item.entry.eatenAt), now)).length;
  const summary =
    todayEntries.length > 0
      ? `Today: ${countLabel(todayEntries.length, 'meal log')} · ${pendingToday > 0 ? `${countLabel(pendingToday, 'label')} waiting` : 'no labels waiting'}`
      : 'No logs today yet. Your memory starts growing with the first meal.';

  const handleDemo = async () => {
    try {
      await loadDemo();
      toast('Sample memory loaded.');
    } catch {
      toast('Sample data could not be loaded.', 'error');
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
                    <button
                      type="button"
                      className="entry-row"
                      key={entry.id}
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

          <section className="panel ritual-panel">
            <div className="panel-head">
              <h2>Weekly ritual</h2>
              <span className="count">last 7 days</span>
            </div>
            <div className="ritual-list">
              {ritual.map((item) => (
                <div className={`ritual-item${item.done ? ' is-done' : ''}`} key={item.key}>
                  <span className="ritual-check" aria-hidden="true">
                    {item.done ? <Icon name="check" size={12} /> : ''}
                  </span>
                  <b>{item.label}</b>
                  <small>{item.value}</small>
                </div>
              ))}
            </div>
            <div className="ritual-foot">
              <span>
                {ritual.every((item) => item.done)
                  ? 'This week’s ritual is complete. The pattern keeps growing.'
                  : 'Small, regular logs teach you more than one perfect day.'}
              </span>
              <button
                type="button"
                className="panel-link"
                onClick={pending.length ? onOpenCoach : () => onLog()}
              >
                {pending.length ? 'Fill the gaps' : 'New meal'}
                <Icon name="arrow" size={13} />
              </button>
            </div>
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
            {pending.length ? (
              <div className="pending-list">
                {pending.slice(0, 4).map(({ entry, needs, ageHours }) => (
                  <div className="pending-item" key={entry.id}>
                    <div className="pending-main">
                      <b>{entry.mealName}</b>
                      <small>
                        {relativeDay(entry.eatenAt)} · {formatClock(entry.eatenAt)} · {Math.floor(ageHours)} hr ago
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
                    </div>
                  </div>
                ))}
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
              hint={countLabel(stats.daysTracked, 'day logged')}
              icon="book"
              tone="plain"
            />
          </div>

          <section className="panel">
            <div className="panel-head">
              <h2>Memory</h2>
              <span className="count">by risk</span>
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
