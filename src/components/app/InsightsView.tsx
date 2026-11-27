import { useMemo, useState } from 'react';
import { formatPercent } from '../../lib/format';
import {
  BUCKET_LABEL,
  bucketStats,
  buildInsights,
  filterByDays,
  overallStats,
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
        .filter((bucket) => bucket.logs > 0)
        .sort((a, b) => a.greenRate - b.greenRate)[0] ?? null,
    [buckets],
  );

  if (entries.length === 0) {
    return (
      <>
        <div className="page-head">
          <div>
            <span className="page-eyebrow">Analiz</span>
            <h1 className="page-title">Analiz</h1>
            <p className="page-sub">Örüntüler ilk kayıtlardan sonra görünür olur.</p>
          </div>
        </div>
        <EmptyState
          icon="chart"
          title="Analiz için henüz veri yok"
          text="Birkaç öğün kaydı ve 2./4. saat etiketi eklediğinde gecikmeli pik örüntüleri burada açılır."
          action={
            <button type="button" className="btn btn-primary btn-sm" onClick={onLog}>
              <Icon name="plus" size={15} />
              Öğün kaydet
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
          <span className="page-eyebrow">Kişisel analiz</span>
          <h1 className="page-title">Analiz</h1>
          <p className="page-sub">
            {stats.logs} kayıt · yalnızca kendi verinden, cihazında hesaplanır.
          </p>
        </div>
        <Segmented
          ariaLabel="Analiz aralığı"
          value={range}
          onChange={setRange}
          options={[
            { value: '30', label: '30 gün' },
            { value: '90', label: '90 gün' },
            { value: 'all', label: 'Tümü' },
          ]}
        />
      </div>

      <div className="kpi-grid">
        <StatBlock
          label="Hedefte kalma"
          value={formatPercent(stats.greenRate)}
          hint={`${stats.resolved} etiketli kayıt`}
          icon="target"
          tone="mint"
        />
        <StatBlock
          label="Gecikmeli pik"
          value={formatPercent(stats.delayedRate)}
          hint={`${stats.delayedCount}/${stats.trackedPairs} iki etiketli kayıt`}
          icon="flame"
          tone="peach"
        />
        <StatBlock
          label="Ortalama bolus"
          value={stats.avgBolus !== null ? `${stats.avgBolus.toFixed(1)} Ü` : '—'}
          hint={`${stats.activeMeals} aktif yemek`}
          icon="bolt"
          tone="amber"
        />
        <StatBlock
          label="Kayıt günü"
          value={stats.daysTracked}
          hint="Bu aralıkta"
          icon="calendar"
          tone="plain"
        />
      </div>

      <section className="panel heatmap-panel">
        <div className="panel-head">
          <h2>Gecikmeli pik haritası</h2>
          <span className="count">4. saat · yerel saat</span>
        </div>
        <DelayHeatmap entries={rangeEntries} />
      </section>

      <div className="insight-grid">
        <section className="panel">
          <div className="panel-head">
            <h2>Gecikmeli pik sıralaması</h2>
            <span className="count">4. saat · 2. saat</span>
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
                  </span>
                  <span className={`rank-bar${insight.delayedRate < 0.34 ? ' low' : ''}`}>
                    <span style={{ width: `${Math.max(4, insight.delayedRate * 100)}%` }} />
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <p className="muted-line">
              İki etiketli kayıt gerekiyor. 2. ve 4. saati birlikte işaretlediğinde burada sıralanır.
            </p>
          )}
        </section>

        <section className="panel">
          <div className="panel-head">
            <h2>Gün içi dağılım</h2>
            <span className="count">hedefte kalma</span>
          </div>
          <div className="bucket-list">
            {buckets.map((bucket) => (
              <div className="bucket-row" key={bucket.bucket}>
                <span className="bucket-label">{BUCKET_LABEL[bucket.bucket].split(' · ')[0]}</span>
                <span className="bucket-track">
                  <span
                    className={bucket.greenRate < 0.5 ? 'warm' : ''}
                    style={{ width: `${bucket.logs ? Math.max(3, bucket.greenRate * 100) : 0}%` }}
                  />
                </span>
                <span className="bucket-value">{bucket.logs ? formatPercent(bucket.greenRate) : '—'}</span>
              </div>
            ))}
            <div className="bucket-legend">
              {buckets.map((bucket) => (
                <span key={bucket.bucket}>{BUCKET_LABEL[bucket.bucket].split(' · ')[1]} · {bucket.logs} kayıt</span>
              ))}
            </div>
          </div>
          {worstBucket && (
            <p className="panel-note">
              <Icon name="info" size={14} />
              En zorlu dilim: <b>{BUCKET_LABEL[worstBucket.bucket]}</b>. {worstBucket.logs} kayıtta{' '}
              {formatPercent(worstBucket.greenRate)} hedefte.
            </p>
          )}
        </section>
      </div>

      <section className="panel insights-table-panel">
        <div className="panel-head">
          <h2>Bolus hafızası</h2>
          <span className="count">geçmiş ortalamalar</span>
        </div>
        {tableRows.length ? (
          <div className="table-scroll">
            <table className="bolt-table">
              <thead>
                <tr>
                  <th>Yemek</th>
                  <th>Kayıt</th>
                  <th>Ort. KH</th>
                  <th>Ort. bolus</th>
                  <th>Ü / 10 g</th>
                  <th>Hedefte</th>
                </tr>
              </thead>
              <tbody>
                {tableRows.map((insight) => (
                  <tr key={insight.mealId} onClick={() => onOpenMeal(insight.mealId)} tabIndex={0} role="button">
                    <td>
                      <span className="table-meal">
                        {insight.emoji} {insight.name}
                      </span>
                    </td>
                    <td>{insight.logs}</td>
                    <td>{insight.avgCarbs !== null ? `${Math.round(insight.avgCarbs)} g` : '—'}</td>
                    <td>{insight.avgBolus !== null ? `${insight.avgBolus.toFixed(1)} Ü` : '—'}</td>
                    <td>{insight.bolusPer10g !== null ? insight.bolusPer10g.toFixed(1) : '—'}</td>
                    <td>{insight.resolved ? formatPercent(insight.successRate) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="muted-line">Bolus hafızası için kayıt gerekiyor.</p>
        )}
        <p className="panel-footnote">
          Bu ortalamalar yalnızca geçmiş kayıtlarından türetilir; insülin dozu önerisi değildir.
        </p>
      </section>
    </>
  );
}
