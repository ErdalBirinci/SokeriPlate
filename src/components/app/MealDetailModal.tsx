import { useMemo } from 'react';
import {
  countLabel,
  formatClock,
  formatPercent,
  formatShortDate,
  relativeDay,
} from '../../lib/format';
import {
  bolusStrategyStats,
  buildInsights,
  CONFIDENCE_HINT,
  CONFIDENCE_LABEL,
  hasDelayedRise,
  RISK_LABEL,
  riskLevel,
} from '../../lib/insights';
import { BOLUS_LABEL, CATEGORY_LABEL } from '../../lib/types';
import { useApp } from '../../state/app';
import {
  EmptyState,
  Icon,
  Modal,
  Ring,
  RiskPill,
  TrafficChip,
  toast,
  useConfirm,
} from '../ui';

interface MealDetailModalProps {
  open: boolean;
  mealId: string | null;
  onClose: () => void;
  onEdit: (mealId: string) => void;
  onLog: (mealId: string) => void;
}

export function MealDetailModal({ open, mealId, onClose, onEdit, onLog }: MealDetailModalProps) {
  const { meals, entries, deleteMeal, undoDelete } = useApp();
  const { confirm, dialog } = useConfirm();
  const meal = mealId ? meals.find((item) => item.id === mealId) : undefined;

  const insight = useMemo(() => {
    if (!meal) return null;
    return buildInsights([meal], entries)[0] ?? null;
  }, [meal, entries]);

  const history = useMemo(
    () =>
      meal
        ? entries
            .filter((entry) => entry.mealId === meal.id)
            .sort((a, b) => b.eatenAt.localeCompare(a.eatenAt))
            .slice(0, 6)
        : [],
    [entries, meal],
  );

  const dna = useMemo(() => {
    if (!meal) return [];
    const pairs = entries.filter(
      (entry) => entry.mealId === meal.id && entry.cgm2h && entry.cgm4h,
    );
    const groups = [
      { key: 'pre', label: '≥10 min pre-bolus', rows: pairs.filter((entry) => (entry.preBolusMin ?? 0) >= 10) },
      { key: 'nopre', label: '<10 min / none', rows: pairs.filter((entry) => (entry.preBolusMin ?? 0) < 10) },
    ];
    return groups
      .filter((group) => group.rows.length >= 2)
      .map((group) => {
        const delayed = group.rows.filter(hasDelayedRise).length;
        return { ...group, delayed, rate: delayed / group.rows.length };
      });
  }, [entries, meal]);

  const strategies = useMemo(
    () => (meal ? bolusStrategyStats(entries, meal.id) : []),
    [entries, meal],
  );

  if (!meal || !insight) return null;

  const totalResolved = insight.resolved || 1;

  const handleDelete = async () => {
    const ok = await confirm({
      title: `Delete ${meal.name}?`,
      text: 'The meal is removed from memory. Past meal logs are kept with their names.',
      confirmLabel: 'Delete meal',
    });
    if (!ok) return;
    try {
      await deleteMeal(meal.id);
      toast('Meal deleted; past logs were kept.', 'ok', {
        label: 'Undo',
        onClick: () => void undoDelete(),
      });
      onClose();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'The meal could not be deleted.', 'error');
    }
  };

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        title={meal.name}
        subtitle={`${CATEGORY_LABEL[meal.category] ?? 'Other'} · ${meal.portionLabel}`}
        size="lg"
        footer={
          <>
            <button type="button" className="btn btn-quiet danger-text" onClick={handleDelete}>
              <Icon name="trash" size={15} />
              Delete meal
            </button>
            <span className="modal-foot-actions">
              <button type="button" className="btn btn-quiet" onClick={() => onEdit(meal.id)}>
                <Icon name="edit" size={15} />
                Edit
              </button>
              <button type="button" className="btn btn-secondary" onClick={onClose}>
                Close
              </button>
              <button type="button" className="btn btn-primary" onClick={() => onLog(meal.id)}>
                <Icon name="plus" size={15} />
                Add to log
              </button>
            </span>
          </>
        }
      >
        <div className="meal-hero">
          <span className="meal-hero-emoji">{meal.emoji}</span>
          <div className="meal-hero-copy">
            <div className="meal-hero-tags">
              <RiskPill score={insight.riskScore} label={RISK_LABEL[riskLevel(insight.riskScore)]} />
              <span className={`confidence-tag confidence-${insight.confidence}`} title={CONFIDENCE_HINT[insight.confidence]}>
                {CONFIDENCE_LABEL[insight.confidence]}
              </span>
              <span className="soft-tag">{countLabel(insight.logs, 'log')}</span>
              {insight.lastEatenAt && <span className="soft-tag">last: {relativeDay(insight.lastEatenAt)}</span>}
            </div>
            <p>{meal.notes || 'No notes yet. Adding portion and cooking details strengthens the memory.'}</p>
          </div>
        </div>

        <div className="macro-strip">
          <div className="macro-box">
            <b>{meal.carbsG}</b>
            <span>Carbs · g</span>
          </div>
          <div className="macro-box">
            <b>{meal.proteinG}</b>
            <span>Protein · g</span>
          </div>
          <div className="macro-box">
            <b>{meal.fatG}</b>
            <span>Fat · g</span>
          </div>
          <div className="macro-box">
            <b>{Math.round(meal.carbsG * 4 + meal.proteinG * 4 + meal.fatG * 9)}</b>
            <span>kcal</span>
          </div>
        </div>

        <div className="stat-row-3">
          <div className="mini-stat">
            <span>Latest label in range</span>
            <b>{insight.resolved ? formatPercent(insight.successRate) : '—'}</b>
            <small>{insight.resolved ? `${insight.green}/${insight.resolved} in range` : 'no labels yet'}</small>
          </div>
          <div className="mini-stat">
            <span>Delayed rises</span>
            <b>{insight.trackedPairs ? `${insight.delayed}/${insight.trackedPairs}` : '—'}</b>
            <small>{insight.trackedPairs ? 'in paired labels' : 'two labels needed'}</small>
          </div>
          <div className="mini-stat">
            <span>Avg bolus</span>
            <b>{insight.avgBolus !== null ? `${insight.avgBolus.toFixed(1)} U` : '—'}</b>
            <small>{insight.avgCarbs !== null ? `avg ${Math.round(insight.avgCarbs)} g carbs` : 'no logs'}</small>
          </div>
        </div>

        <div className="panel inset-panel">
          <div className="panel-head">
            <h2>Portion memory</h2>
            <span className="count">at your usual portion</span>
          </div>
          <div className="portion-memory-row">
            <div>
              <span>Usual logged portion</span>
              <b>{insight.typicalPortion ? `${insight.typicalPortion.toFixed(1)}×` : '—'}</b>
              <small>
                {insight.typicalPortion
                  ? `around ${Math.round(meal.carbsG * insight.typicalPortion)} g carbs`
                  : 'log this meal to learn your portion'}
              </small>
            </div>
            <div>
              <span>Delayed-rise tendency</span>
              <RiskPill
                score={insight.portionScore}
                label={`${RISK_LABEL[riskLevel(insight.portionScore)]} · ${insight.portionScore}/100`}
              />
              <small>Macro estimate at your usual portion; not a diagnosis or dose advice.</small>
            </div>
          </div>
          {insight.portionEffect && (
            <div className="portion-effect">
              <div className="dna-row">
                <span className="dna-label">≤ {insight.portionEffect.lowPortion.toFixed(1)}× ({insight.portionEffect.lowPairs})</span>
                <span className="dna-track">
                  <span style={{ width: `${Math.max(4, insight.portionEffect.lowRate * 100)}%` }} />
                </span>
                <span className="dna-value">{Math.round(insight.portionEffect.lowRate * 100)}% delayed</span>
              </div>
              <div className="dna-row">
                <span className="dna-label">&gt; {insight.portionEffect.lowPortion.toFixed(1)}× ({insight.portionEffect.highPairs})</span>
                <span className="dna-track">
                  <span style={{ width: `${Math.max(4, insight.portionEffect.highRate * 100)}%` }} />
                </span>
                <span className="dna-value">{Math.round(insight.portionEffect.highRate * 100)}% delayed</span>
              </div>
              <p className="panel-footnote">
                Descriptive only: portions and other factors overlap. At least two paired logs are needed on each side.
              </p>
            </div>
          )}
        </div>

        {dna.length > 0 && (
          <div className="panel inset-panel">
            <div className="panel-head">
              <h2>Pre-bolus context</h2>
              <span className="count">pre-bolus context</span>
            </div>
            <div className="dna-list">
              {dna.map((group) => (
                <div className="dna-row" key={group.key}>
                  <span className="dna-label">{group.label}</span>
                  <span className="dna-track">
                    <span style={{ width: `${Math.max(4, group.rate * 100)}%` }} />
                  </span>
                  <span className="dna-value">
                    {group.delayed}/{group.rows.length} delayed
                  </span>
                </div>
              ))}
            </div>
            <p className="panel-footnote">
              Only groups with two or more paired labels are shown. A small sample is a tendency, not a rule.
            </p>
          </div>
        )}

        {strategies.length > 0 && (
          <div className="panel inset-panel">
            <div className="panel-head">
              <h2>Bolus strategy lab</h2>
              <span className="count">same meal, different strategies</span>
            </div>
            <div className="dna-list">
              {strategies.map((group) => (
                <div className="dna-row" key={group.key}>
                  <span className="dna-label">{group.label}</span>
                  <span className="dna-track">
                    <span style={{ width: `${Math.max(4, group.delayedRate * 100)}%` }} />
                  </span>
                  <span className="dna-value">
                    {group.delayed}/{group.pairs} delayed
                  </span>
                </div>
              ))}
            </div>
            <p className="panel-footnote">
              Past outcomes only—not a dosing recommendation. Compare strategies only when each has paired labels.
            </p>
          </div>
        )}

        <div className="panel inset-panel">
          <div className="panel-head">
            <h2>Outcome split</h2>
            <span className="count">based on the latest label</span>
          </div>
          {insight.resolved ? (
            <>
              <div className="dist-bars" aria-hidden="true">
                <span style={{ width: `${(insight.green / totalResolved) * 100}%`, background: 'var(--green)' }} />
                <span style={{ width: `${(insight.yellow / totalResolved) * 100}%`, background: '#d29a26' }} />
                <span style={{ width: `${(insight.red / totalResolved) * 100}%`, background: 'var(--red)' }} />
              </div>
              <div className="dist-legend">
                <span>
                  <i className="legend-dot" style={{ background: 'var(--green)' }} />
                  Green · {insight.green}
                </span>
                <span>
                  <i className="legend-dot" style={{ background: '#d29a26' }} />
                  Yellow · {insight.yellow}
                </span>
                <span>
                  <i className="legend-dot" style={{ background: 'var(--red)' }} />
                  Red · {insight.red}
                </span>
              </div>
            </>
          ) : (
            <p className="muted-line">No labels yet. 2-hour and 4-hour labels build this meal’s memory.</p>
          )}
        </div>

        <div className="advice-card">
          <span className="advice-icon">
            <Icon name="spark" size={16} />
          </span>
          <div>
            <b>Personal memory note</b>
            <p>{insight.advice}</p>
          </div>
        </div>

        <div className="memory-facts">
          <div className="memory-fact">
            <Ring value={insight.successRate} size={52} thickness={5} tone="mint">
              {insight.resolved ? (
                <>
                  {Math.round(insight.successRate * 100)}
                  <small>%</small>
                </>
              ) : (
                '—'
              )}
            </Ring>
            <div>
              <span>Latest-label range</span>
              <b>{insight.resolved ? `${insight.green}/${insight.resolved} latest labels in range` : 'Waiting for data'}</b>
            </div>
          </div>
          <div className="memory-fact">
            <Ring value={insight.delayedRate} size={52} thickness={5} tone="peach">
              {insight.trackedPairs ? (
                <>
                  {Math.round(insight.delayedRate * 100)}
                  <small>%</small>
                </>
              ) : (
                '—'
              )}
            </Ring>
            <div>
              <span>Delayed-rise rate</span>
              <b>{insight.trackedPairs ? `${insight.delayed}/${insight.trackedPairs} pairs` : 'Waiting for two labels'}</b>
            </div>
          </div>
          <div className="memory-fact">
            <span className="memory-fact-icon">
              <Icon name="bolt" size={18} />
            </span>
            <div>
              <span>Bolus habit</span>
              <b>
                {insight.bolusPer10g !== null
                  ? `${insight.bolusPer10g.toFixed(1)} U / 10 g carbs`
                  : 'Not enough logs'}
              </b>
            </div>
          </div>
        </div>

        <div className="history-block">
          <div className="panel-head">
            <h2>Recent logs</h2>
            <span className="count">{insight.logs} total</span>
          </div>
          {history.length ? (
            <div className="history-list">
              {history.map((entry) => (
                <div className="history-row" key={entry.id}>
                  <div className="history-when">
                    <b>{relativeDay(entry.eatenAt)}</b>
                    <small>{formatClock(entry.eatenAt)}</small>
                  </div>
                  <div className="history-meta">
                    <span>{entry.carbsG} g carbs</span>
                    <span>
                      {entry.bolusUnits} U · {BOLUS_LABEL[entry.bolusKind]}
                    </span>
                    {entry.portion !== 1 && <span>{entry.portion} servings</span>}
                  </div>
                  <div className="history-tags">
                    <TrafficChip value={entry.cgm2h} />
                    <TrafficChip value={entry.cgm4h} />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              icon="clock"
              title="No logs for this meal"
              text="Your memory starts appearing here after the first meal log."
            />
          )}
        </div>

      </Modal>
      {dialog}
    </>
  );
}
