import { useMemo, useState } from 'react';
import { countLabel, formatPercent, formatShortDate } from '../../lib/format';
import { buildInsights, CONFIDENCE_LABEL, RISK_LABEL, riskLevel } from '../../lib/insights';
import {
  CATEGORY_LABEL,
  CATEGORY_ORDER,
  type MealCategory,
} from '../../lib/types';
import { useApp } from '../../state/app';
import { EmptyState, Icon, RiskPill, Ring } from '../ui';
import { SokeriHandoffModal } from './SokeriHandoffModal';

interface MealLibraryProps {
  onOpenMeal: (id: string) => void;
  onAddMeal: () => void;
  onLog: (mealId?: string) => void;
}

type SortKey = 'risk' | 'logs' | 'name';

export function MealLibrary({ onOpenMeal, onAddMeal, onLog }: MealLibraryProps) {
  const { meals, entries } = useApp();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'all' | MealCategory>('all');
  const [sort, setSort] = useState<SortKey>('risk');
  const [handoffOpen, setHandoffOpen] = useState(false);

  const insights = useMemo(() => buildInsights(meals, entries), [meals, entries]);
  const mealById = useMemo(() => new Map(meals.map((meal) => [meal.id, meal])), [meals]);
  const carbsOf = (mealId: string) => mealById.get(mealId)?.carbsG ?? 0;
  const proteinOf = (mealId: string) => mealById.get(mealId)?.proteinG ?? 0;
  const fatOf = (mealId: string) => mealById.get(mealId)?.fatG ?? 0;

  const filtered = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase('en-US');
    const list = insights.filter((insight) => {
      const matchesQuery = !needle || insight.name.toLocaleLowerCase('en-US').includes(needle);
      const matchesCategory = category === 'all' || insight.category === category;
      return matchesQuery && matchesCategory;
    });
    return [...list].sort((a, b) => {
      if (sort === 'name') return a.name.localeCompare(b.name, 'en');
      if (sort === 'logs') return b.logs - a.logs || b.riskScore - a.riskScore;
      return b.riskScore - a.riskScore || b.logs - a.logs;
    });
  }, [insights, query, category, sort]);

  return (
    <>
      <div className="page-head">
        <div>
          <span className="page-eyebrow">Personal memory</span>
          <h1 className="page-title">Meals</h1>
          <p className="page-sub">
            {countLabel(meals.length, 'meal')} · {countLabel(entries.length, 'log')}. The same meal gets more familiar every time.
          </p>
        </div>
        <div className="page-actions">
          <button type="button" className="btn btn-secondary" onClick={() => setHandoffOpen(true)}>
            <Icon name="upload" size={15} />
            Import a SokeriMenu file
          </button>
          <button type="button" className="btn btn-primary" onClick={onAddMeal}>
            <Icon name="plus" size={16} />
            New meal
          </button>
        </div>
      </div>

      <div className="library-toolbar">
        <div className="search-field">
          <Icon name="search" size={16} />
          <input
            className="input"
            type="search"
            placeholder="Search meals…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label="Search meals"
          />
        </div>
        <select
          className="input sort-select"
          value={sort}
          onChange={(event) => setSort(event.target.value as SortKey)}
          aria-label="Sort order"
        >
          <option value="risk">By delayed-rise tendency</option>
          <option value="logs">Most logged</option>
          <option value="name">By name</option>
        </select>
      </div>

      <div className="filter-chips">
        <button
          type="button"
          className={`filter-chip${category === 'all' ? ' is-active' : ''}`}
          onClick={() => setCategory('all')}
        >
          All <span>{meals.length}</span>
        </button>
        {CATEGORY_ORDER.map((key) => {
          const count = meals.filter((meal) => meal.category === key).length;
          if (!count) return null;
          return (
            <button
              type="button"
              key={key}
              className={`filter-chip${category === key ? ' is-active' : ''}`}
              onClick={() => setCategory(key)}
            >
              {CATEGORY_LABEL[key]} <span>{count}</span>
            </button>
          );
        })}
      </div>

      {meals.length === 0 ? (
        <EmptyState
          icon="book"
          title="No meals yet"
          text="Add the macros of meals you eat often. Your memory grows from here."
          action={
            <button type="button" className="btn btn-primary btn-sm" onClick={onAddMeal}>
              <Icon name="plus" size={15} />
              Add your first meal
            </button>
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon="search"
          title="No matching meals"
          text="Clear the search or try another category."
          action={
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setQuery('');
                setCategory('all');
              }}
            >
              Clear filters
            </button>
          }
        />
      ) : (
        <div className="meal-grid">
          {filtered.map((insight) => (
            <button
              type="button"
              className="meal-card"
              key={insight.mealId}
              onClick={() => onOpenMeal(insight.mealId)}
            >
              <div className="meal-card-top">
                <span className="meal-card-emoji">{insight.emoji}</span>
                <RiskPill
                  score={insight.riskScore}
                  label={RISK_LABEL[riskLevel(insight.riskScore)]}
                />
              </div>
              <h3>{insight.name}</h3>
              <span className="meal-category">
                {CATEGORY_LABEL[insight.category] ?? 'Other'}
                {insight.lastEatenAt ? ` · last ${formatShortDate(insight.lastEatenAt)}` : ''}
                {insight.typicalPortion ? ` · usual ${insight.typicalPortion.toFixed(1)}×` : ''}
                {insight.trackedPairs > 0
                  ? ` · ${countLabel(insight.trackedPairs, 'pair')} · ${CONFIDENCE_LABEL[insight.confidence]}`
                  : ''}
              </span>
              <div className="meal-macros">
                <span>
                  <b>{carbsOf(insight.mealId)}</b> g carbs
                </span>
                <span>
                  <b>{proteinOf(insight.mealId)}</b> g P
                </span>
                <span>
                  <b>{fatOf(insight.mealId)}</b> g fat
                </span>
              </div>
              <div className="meal-card-foot">
                <Ring
                  value={insight.successRate}
                  size={46}
                  thickness={5}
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
                <div className="meal-card-stats">
                  <b>
                    {countLabel(insight.logs, 'log')} ·{' '}
                    {insight.resolved ? `${formatPercent(insight.successRate)} latest label in range` : 'no labels yet'}
                  </b>
                  <span>
                    {insight.trackedPairs
                      ? `${insight.delayed}/${insight.trackedPairs} delayed rises`
                      : 'Waiting for paired labels'}
                  </span>
                </div>
                <Icon name="chevron" size={15} />
              </div>
            </button>
          ))}

          <button type="button" className="meal-card meal-card-new" onClick={onAddMeal}>
            <span className="meal-new-icon">
              <Icon name="plus" size={20} />
            </span>
            <b>Add a new meal</b>
            <span>Enter macros once, add it to your memory.</span>
          </button>
        </div>
      )}

      <SokeriHandoffModal open={handoffOpen} onClose={() => setHandoffOpen(false)} />

      {entries.length === 0 && meals.length > 0 && (
        <p className="library-hint">
          <Icon name="info" size={14} />
          Meals are ready. Add your first meal log to start the memory.
          <button type="button" className="mini-link" onClick={() => onLog()}>
            Log a meal
          </button>
        </p>
      )}
    </>
  );
}
