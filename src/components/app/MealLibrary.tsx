import { useMemo, useState } from 'react';
import { formatPercent, formatShortDate } from '../../lib/format';
import { buildInsights, CONFIDENCE_LABEL, RISK_LABEL, riskLevel } from '../../lib/insights';
import {
  CATEGORY_LABEL,
  CATEGORY_ORDER,
  type MealCategory,
} from '../../lib/types';
import { useApp } from '../../state/app';
import { EmptyState, Icon, RiskPill, Ring } from '../ui';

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

  const insights = useMemo(() => buildInsights(meals, entries), [meals, entries]);
  const mealById = useMemo(() => new Map(meals.map((meal) => [meal.id, meal])), [meals]);
  const carbsOf = (mealId: string) => mealById.get(mealId)?.carbsG ?? 0;
  const proteinOf = (mealId: string) => mealById.get(mealId)?.proteinG ?? 0;
  const fatOf = (mealId: string) => mealById.get(mealId)?.fatG ?? 0;

  const filtered = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase('tr-TR');
    const list = insights.filter((insight) => {
      const matchesQuery = !needle || insight.name.toLocaleLowerCase('tr-TR').includes(needle);
      const matchesCategory = category === 'all' || insight.category === category;
      return matchesQuery && matchesCategory;
    });
    return [...list].sort((a, b) => {
      if (sort === 'name') return a.name.localeCompare(b.name, 'tr');
      if (sort === 'logs') return b.logs - a.logs || b.riskScore - a.riskScore;
      return b.riskScore - a.riskScore || b.logs - a.logs;
    });
  }, [insights, query, category, sort]);

  return (
    <>
      <div className="page-head">
        <div>
          <span className="page-eyebrow">Kişisel hafıza</span>
          <h1 className="page-title">Yemekler</h1>
          <p className="page-sub">
            {meals.length} yemek · {entries.length} kayıt. Aynı yemek, her seferinde daha tanıdık.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={onAddMeal}>
          <Icon name="plus" size={16} />
          Yeni yemek
        </button>
      </div>

      <div className="library-toolbar">
        <div className="search-field">
          <Icon name="search" size={16} />
          <input
            className="input"
            type="search"
            placeholder="Yemek ara…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label="Yemek ara"
          />
        </div>
        <select
          className="input sort-select"
          value={sort}
          onChange={(event) => setSort(event.target.value as SortKey)}
          aria-label="Sıralama"
        >
          <option value="risk">Riske göre</option>
          <option value="logs">En çok kaydedilen</option>
          <option value="name">İsme göre</option>
        </select>
      </div>

      <div className="filter-chips">
        <button
          type="button"
          className={`filter-chip${category === 'all' ? ' is-active' : ''}`}
          onClick={() => setCategory('all')}
        >
          Tümü <span>{meals.length}</span>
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
          title="Henüz yemek yok"
          text="Sık yediğin yemeklerin makrolarını ekle. Hafıza buradan büyür."
          action={
            <button type="button" className="btn btn-primary btn-sm" onClick={onAddMeal}>
              <Icon name="plus" size={15} />
              İlk yemeği ekle
            </button>
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon="search"
          title="Eşleşen yemek yok"
          text="Aramayı temizle ya da farklı bir kategori dene."
          action={
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setQuery('');
                setCategory('all');
              }}
            >
              Filtreleri temizle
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
                  label={`${RISK_LABEL[riskLevel(insight.riskScore)]} risk`}
                />
              </div>
              <h3>{insight.name}</h3>
              <span className="meal-category">
                {CATEGORY_LABEL[insight.category]}
                {insight.lastEatenAt ? ` · son ${formatShortDate(insight.lastEatenAt)}` : ''}
                {insight.trackedPairs > 0 ? ` · ${CONFIDENCE_LABEL[insight.confidence]}` : ''}
              </span>
              <div className="meal-macros">
                <span>
                  <b>{carbsOf(insight.mealId)}</b> g KH
                </span>
                <span>
                  <b>{proteinOf(insight.mealId)}</b> g P
                </span>
                <span>
                  <b>{fatOf(insight.mealId)}</b> g Y
                </span>
              </div>
              <div className="meal-card-foot">
                <Ring
                  value={insight.successRate}
                  size={46}
                  thickness={5}
                  tone={insight.riskScore >= 65 ? 'peach' : 'mint'}
                >
                  {Math.round(insight.successRate * 100)}
                  <small>%</small>
                </Ring>
                <div className="meal-card-stats">
                  <b>{insight.logs} kayıt · {formatPercent(insight.successRate)} hedefte</b>
                  <span>
                    {insight.trackedPairs
                      ? `${insight.delayed}/${insight.trackedPairs} gecikmeli pik`
                      : '4. saat verisi bekleniyor'}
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
            <b>Yeni yemek ekle</b>
            <span>Makroları bir kez gir, hafızaya kat.</span>
          </button>
        </div>
      )}

      {entries.length === 0 && meals.length > 0 && (
        <p className="library-hint">
          <Icon name="info" size={14} />
          Yemekler hazır. İlk öğün kaydını ekleyerek hafızayı başlat.
          <button type="button" className="mini-link" onClick={() => onLog()}>
            Öğün kaydet
          </button>
        </p>
      )}
    </>
  );
}
