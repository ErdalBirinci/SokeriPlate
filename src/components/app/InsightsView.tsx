import { useMemo, useState } from 'react';
import { countLabel, formatPercent } from '../../lib/format';
import {
  BUCKET_LABEL,
  bolusStrategyStats,
  bucketStats,
  buildInsights,
  filterByDays,
  overallStats,
  preBolusStats,
  wilsonInterval,
} from '../../lib/insights';
import { useApp } from '../../state/app';
import { EmptyState, Icon, Segmented, StatBlock } from '../ui';
import { DelayHeatmap } from './DelayHeatmap';

interface InsightsViewProps {
  onOpenMeal: (id: string) => void;
  onLog: () => void;
}

type Range = '30' | '90' | 'all';

export function InsightsView({ onOpenMeal, onLog }: InsightsViewProps) {
  const { meals, entries } = useApp();
  const [range, setRange] = useState<Range>('30');

  const days = range === 'all' ? null : Number(range);
  const rangeEntries = useMemo(() => filterByDays(entries, days), [entries, days]);
  const stats = useMemo(() => overallStats(entries, days), [entries, days]);
  const insights = useMemo(() => buildInsights(meals, rangeEntries), [meals, rangeEntries]);
  const buckets = useMemo(() => bucketStats(rangeEntries), [rangeEntries]);
  const strategies = useMemo(() => bolusStrategyStats(rangeEntries), [rangeEntries]);
  const preBolus = useMemo(() => preBolusStats(rangeEntries), [rangeEntries]);

  const ranked = useMemo(
    () =>
      insights
        .filter((insight) => insight.trackedPairs > 0)
        .sort((a, b) => b.delayedRate - a.delayedRate || b.delayed - a.delayed)
        .slice(0, 6),
    [insights],
  );

  const tableRows = useMemo(
    () => insights.filter((insight) => insight.logs > 0).sort((a, b) => b.logs - a.logs).slice(0, 8),
    [insights],
  );

  const worstBucket = useMemo(
    () =>
      [...buckets]
        .filter((bucket) => bucket.resolved > 0)
        .sort((a, b) => a.greenRate - b.greenRate)[0] ?? null,
    [buckets],
  );

  if (entries.length === 0) {
    return (
      <>
        <div className="page-head">
          <div>
            <span className="page-eyebrow">Analytics</span>
            <h1 className="page-title">Analytics</h1>
            <p className="page-sub">Patterns become visible after the first logs.</p>
          </div>
        </div>
        <EmptyState
          icon="chart"
          title="No data for analytics yet"
          text="Add a few meal logs and 2/4-hour labels to unlock delayed-rise patterns here."
          action={
            <button type="button" className="btn btn-primary btn-sm" onClick={onLog}>
              <Icon name="plus" size={15} />
              Log a meal
            </button>
          }
        />
      </>
    );
  }

  return (
    <>
      <div className="page-head">
        <div>
          <span className="page-eyebrow">Personal analytics</span>
          <h1 className="page-title">Analytics</h1>
          <p className="page-sub">
            {countLabel(stats.logs, 'log')} · calculated only from your own data, on your device.
          </p>
        </div>
        <Segmented
          ariaLabel="Analytics range"
          value={range}
          onChange={setRange}
          options={[
              { value: '30', label: '30 days' },
              { value: '90', label: '90 days' },
              { value: 'all', label: 'All' },
          ]}
        />
      </div>

      <div className="kpi-grid">
        <StatBlock
          label="Latest-label range"
          value={stats.resolved ? formatPercent(stats.greenRate) : '—'}
          hint={`${countLabel(stats.resolved, 'labelled log')} · latest 2/4h label`}
          icon="target"
          tone="mint"
        />
        <StatBlock
          label="Delayed rises"
          value={stats.trackedPairs ? formatPercent(stats.delayedRate) : '—'}
          hint={`${stats.delayedCount}/${stats.trackedPairs} pairs`}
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
          label="Days logged"
          value={stats.daysTracked}
          hint="In this range"
          icon="calendar"
          tone="plain"
        />
      </div>
      <p className="metric-definition">
        “Latest-label range” uses the 4-hour label when present, otherwise the 2-hour label. It is not continuous CGM
        time in range.
      </p>

      <section className="panel heatmap-panel">
        <div className="panel-head">
          <h2>Delayed-rise map</h2>
          <span className="count">4-hour · local time</span>
        </div>
        <DelayHeatmap entries={rangeEntries} />
      </section>

      <div className="insight-grid">
        <section className="panel">
          <div className="panel-head">
            <h2>Delayed-rise ranking</h2>
            <span className="count">4-hour · 2-hour</span>
          </div>
          {ranked.length ? (
            <div className="rank-list">
              {ranked.map((insight) => (
                <button
                  type="button"
                  className="rank-row"
                  key={insight.mealId}
                  onClick={() => onOpenMeal(insight.mealId)}
                >
                  <span className="rank-top">
                    <span>
                      {insight.emoji} {insight.name}
                    </span>
                    <b>
                      {insight.delayed}/{insight.trackedPairs} · {formatPercent(insight.delayedRate)}
                    </b>
                    <Icon name="chevron" size={14} />
                  </span>
                  <span className={`rank-bar${insight.delayedRate < 0.34 ? ' low' : ''}`}>
                    <span style={{ width: `${Math.max(4, insight.delayedRate * 100)}%` }} />
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <p className="muted-line">
              Two labelled logs are needed. Ranked here once you mark the 2-hour and 4-hour together.
            </p>
          )}
        </section>

        <section className="panel">
          <div className="panel-head">
            <h2>Time-of-day split</h2>
            <span className="count">latest-label range</span>
          </div>
          <div className="bucket-list">
            {buckets.map((bucket) => (
              <div
                className="bucket-row"
                key={bucket.bucket}
                title={`${countLabel(bucket.logs, 'log')} · ${bucket.resolved} labelled`}
              >
                <span className="bucket-label">{BUCKET_LABEL[bucket.bucket].split(' · ')[0]}</span>
                <span className="bucket-track">
                  <span
                    className={bucket.greenRate < 0.5 ? 'warm' : ''}
                    style={{ width: `${bucket.resolved ? Math.max(3, bucket.greenRate * 100) : 0}%` }}
                  />
                </span>
                <span className="bucket-value">
                  {bucket.resolved ? formatPercent(bucket.greenRate) : '—'}
                  <small>{bucket.resolved ? `${bucket.resolved}/${bucket.logs}` : bucket.logs ? 'no labels' : 'no logs'}</small>
                </span>
              </div>
            ))}
            <div className="bucket-legend">
              {buckets.map((bucket) => (
                <span key={bucket.bucket}>{BUCKET_LABEL[bucket.bucket].split(' · ')[1]} · {countLabel(bucket.logs, 'log')}</span>
              ))}
            </div>
          </div>
          {worstBucket && (
            <p className="panel-note">
              <Icon name="info" size={14} />
              Toughest window: <b>{BUCKET_LABEL[worstBucket.bucket]}</b>. {countLabel(worstBucket.logs, 'log')},{' '}
              {worstBucket.resolved} labelled, {formatPercent(worstBucket.greenRate)} in range.
            </p>
          )}
        </section>
      </div>

      <section className="panel strategy-panel">
        <div className="panel-head">
          <h2>Bolus strategy lab</h2>
          <span className="count">paired labels · descriptive only</span>
        </div>
        {strategies.length ? (
          <>
            <div className="strategy-grid">
              {strategies.map((strategy) => (
                <div className="strategy-card" key={strategy.key}>
                  <div className="strategy-card-head">
                    <b>{strategy.label}</b>
                    <span>
                      {countLabel(strategy.pairs, 'pair')}
                      {strategy.pairs < 5 && <em className="small-sample">small sample</em>}
                    </span>
                  </div>
                  <div className="strategy-rate">
                    {Math.round(strategy.delayedRate * 100)}%
                    <small>delayed</small>
                  </div>
                  <div className="bucket-track">
                    <span
                      className={strategy.delayedRate >= 0.5 ? 'warm' : ''}
                      style={{ width: `${Math.max(3, strategy.delayedRate * 100)}%` }}
                    />
                  </div>
                  <small className="strategy-note">
                    {strategy.delayed} of {strategy.pairs} paired logs · 95% range{' '}
                    {formatPercent(wilsonInterval(strategy.delayed, strategy.pairs).low)}–
                    {formatPercent(wilsonInterval(strategy.delayed, strategy.pairs).high)}
                  </small>
                </div>
              ))}
            </div>
            <p className="panel-note">
              <Icon name="info" size={14} /> This compares what happened with each strategy in the past.
              It is not a recommendation to change insulin; discuss changes with your care team.
            </p>
          </>
        ) : (
          <p className="muted-line">No paired logs with a bolus type yet. Add 2-hour and 4-hour labels to compare strategies.</p>
        )}
      </section>

      <section className="panel strategy-panel">
        <div className="panel-head">
          <h2>Pre-bolus timing</h2>
          <span className="count">paired labels · descriptive only</span>
        </div>
        {preBolus.length ? (
          <>
            <div className="strategy-grid">
              {preBolus.map((group) => (
                <div className="strategy-card" key={group.key}>
                  <div className="strategy-card-head">
                    <b>{group.label}</b>
                    <span>
                      {countLabel(group.pairs, 'pair')}
                      {group.pairs < 5 && <em className="small-sample">small sample</em>}
                    </span>
                  </div>
                  <div className="strategy-rate">
                    {Math.round(group.delayedRate * 100)}%
                    <small>delayed</small>
                  </div>
                  <div className="bucket-track">
                    <span
                      className={group.delayedRate >= 0.5 ? 'warm' : ''}
                      style={{ width: `${Math.max(3, group.delayedRate * 100)}%` }}
                    />
                  </div>
                  <small className="strategy-note">
                    {group.delayed} of {group.pairs} paired logs · 95% range{' '}
                    {formatPercent(wilsonInterval(group.delayed, group.pairs).low)}–
                    {formatPercent(wilsonInterval(group.delayed, group.pairs).high)}
                  </small>
                </div>
              ))}
            </div>
            <p className="panel-note">
              <Icon name="info" size={14} /> Pre-bolus minutes are optional in the log sheet. This compares what
              happened in the past; it is not a recommendation to change insulin timing or dosing.
            </p>
          </>
        ) : (
          <p className="muted-line">
            Two paired labels in each group (10+ minutes vs less) are needed. Add the optional pre-bolus minutes to the
            log sheet to unlock this comparison.
          </p>
        )}
      </section>

      <section className="panel insights-table-panel">
        <div className="panel-head">
          <h2>Bolus memory</h2>
          <span className="count">past averages</span>
        </div>
        {tableRows.length ? (
          <div className="table-scroll">
            <table className="bolt-table">
              <thead>
                <tr>
                  <th>Meal</th>
                  <th>Logs</th>
                  <th>Avg carbs</th>
                  <th>Avg bolus</th>
                  <th>U / 10 g</th>
                  <th>In range</th>
                </tr>
              </thead>
              <tbody>
                {tableRows.map((insight) => (
                  <tr
                    key={insight.mealId}
                    onClick={() => onOpenMeal(insight.mealId)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        onOpenMeal(insight.mealId);
                      }
                    }}
                    tabIndex={0}
                    role="button"
                  >
                    <td>
                      <span className="table-meal">
                        {insight.emoji} {insight.name}
                      </span>
                    </td>
                    <td>{insight.logs}</td>
                    <td>{insight.avgCarbs !== null ? `${Math.round(insight.avgCarbs)} g` : '—'}</td>
                    <td>{insight.avgBolus !== null ? `${insight.avgBolus.toFixed(1)} U` : '—'}</td>
                    <td>{insight.bolusPer10g !== null ? insight.bolusPer10g.toFixed(1) : '—'}</td>
                    <td>{insight.resolved ? formatPercent(insight.successRate) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="muted-line">Logs are needed to build bolus memory.</p>
        )}
        <p className="panel-footnote">
          These averages come only from your past logs; they are not insulin dose recommendations.
        </p>
      </section>
    </>
  );
}
