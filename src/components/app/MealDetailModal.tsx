import { useMemo } from 'react';
import {
  formatClock,
  formatPercent,
  formatShortDate,
  relativeDay,
} from '../../lib/format';
import { buildInsights, CONFIDENCE_HINT, CONFIDENCE_LABEL, RISK_LABEL, riskLevel } from '../../lib/insights';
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
  const { meals, entries, deleteMeal } = useApp();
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
      { key: 'pre', label: '≥10 dk pre-bolus', rows: pairs.filter((entry) => (entry.preBolusMin ?? 0) >= 10) },
      { key: 'nopre', label: '<10 dk / yok', rows: pairs.filter((entry) => (entry.preBolusMin ?? 0) < 10) },
    ];
    return groups
      .filter((group) => group.rows.length >= 2)
      .map((group) => {
        const delayed = group.rows.filter((entry) => entry.cgm2h === 'green' && entry.cgm4h === 'red').length;
        return { ...group, delayed, rate: delayed / group.rows.length };
      });
  }, [entries, meal]);

  if (!meal || !insight) return null;

  const totalResolved = insight.resolved || 1;

  const handleDelete = async () => {
    const ok = await confirm({
      title: `${meal.name} silinsin mi?`,
      text: 'Yemek hafızadan kalkar. Geçmiş öğün kayıtları isimleriyle korunur.',
      confirmLabel: 'Yemeği sil',
    });
    if (!ok) return;
    await deleteMeal(meal.id);
    toast('Yemek silindi, geçmiş kayıtlar korundu.');
    onClose();
  };

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        title={meal.name}
        subtitle={`${CATEGORY_LABEL[meal.category]} · ${meal.portionLabel}`}
        size="lg"
      >
        <div className="meal-hero">
          <span className="meal-hero-emoji">{meal.emoji}</span>
          <div className="meal-hero-copy">
            <div className="meal-hero-tags">
              <RiskPill score={insight.riskScore} label={`${RISK_LABEL[riskLevel(insight.riskScore)]} risk`} />
              <span className={`confidence-tag confidence-${insight.confidence}`} title={CONFIDENCE_HINT[insight.confidence]}>
                {CONFIDENCE_LABEL[insight.confidence]}
              </span>
              <span className="soft-tag">{insight.logs} kayıt</span>
              {insight.lastEatenAt && <span className="soft-tag">son: {relativeDay(insight.lastEatenAt)}</span>}
            </div>
            <p>{meal.notes || 'Not eklenmemiş. Porsiyon ve pişirme detayı eklemek hafızayı güçlendirir.'}</p>
          </div>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => onLog(meal.id)}>
            <Icon name="plus" size={15} />
            Günlüğe ekle
          </button>
        </div>

        <div className="macro-strip">
          <div className="macro-box">
            <b>{meal.carbsG}</b>
            <span>KH · g</span>
          </div>
          <div className="macro-box">
            <b>{meal.proteinG}</b>
            <span>Protein · g</span>
          </div>
          <div className="macro-box">
            <b>{meal.fatG}</b>
            <span>Yağ · g</span>
          </div>
          <div className="macro-box">
            <b>{Math.round(meal.carbsG * 4 + meal.proteinG * 4 + meal.fatG * 9)}</b>
            <span>kcal</span>
          </div>
        </div>

        <div className="stat-row-3">
          <div className="mini-stat">
            <span>4. saat başarısı</span>
            <b>{formatPercent(insight.successRate)}</b>
            <small>{insight.green}/{insight.resolved} hedefte</small>
          </div>
          <div className="mini-stat">
            <span>Gecikmeli pik</span>
            <b>{insight.trackedPairs ? `${insight.delayed}/${insight.trackedPairs}` : '—'}</b>
            <small>{insight.trackedPairs ? 'etiketli çiftte' : 'iki etiket gerekli'}</small>
          </div>
          <div className="mini-stat">
            <span>Ort. bolus</span>
            <b>{insight.avgBolus !== null ? `${insight.avgBolus.toFixed(1)} Ü` : '—'}</b>
            <small>{insight.avgCarbs !== null ? `ort. ${Math.round(insight.avgCarbs)} g KH` : 'kayıt yok'}</small>
          </div>
        </div>

        {dna.length > 0 && (
          <div className="panel inset-panel">
            <div className="panel-head">
              <h2>Yemek DNA’sı</h2>
              <span className="count">pre-bolus bağlamı</span>
            </div>
            <div className="dna-list">
              {dna.map((group) => (
                <div className="dna-row" key={group.key}>
                  <span className="dna-label">{group.label}</span>
                  <span className="dna-track">
                    <span style={{ width: `${Math.max(4, group.rate * 100)}%` }} />
                  </span>
                  <span className="dna-value">
                    {group.delayed}/{group.rows.length} gecikmeli
                  </span>
                </div>
              ))}
            </div>
            <p className="panel-footnote">
              Yalnızca iki etiketli kayıt ve üzeri gruplar gösterilir. Az sayıda kayıt eğilimdir, kural değildir.
            </p>
          </div>
        )}

        <div className="panel inset-panel">
          <div className="panel-head">
            <h2>Sonuç dağılımı</h2>
            <span className="count">en son etiket baz alınır</span>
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
                  Yeşil · {insight.green}
                </span>
                <span>
                  <i className="legend-dot" style={{ background: '#d29a26' }} />
                  Sarı · {insight.yellow}
                </span>
                <span>
                  <i className="legend-dot" style={{ background: 'var(--red)' }} />
                  Kırmızı · {insight.red}
                </span>
              </div>
            </>
          ) : (
            <p className="muted-line">Henüz etiket yok. 2. ve 4. saat etiketleri bu yemeğin hafızasını oluşturur.</p>
          )}
        </div>

        <div className="advice-card">
          <span className="advice-icon">
            <Icon name="spark" size={16} />
          </span>
          <div>
            <b>Kişisel hafıza notu</b>
            <p>{insight.advice}</p>
          </div>
        </div>

        <div className="memory-facts">
          <div className="memory-fact">
            <Ring value={insight.successRate} size={52} thickness={5} tone="mint">
              {Math.round(insight.successRate * 100)}
              <small>%</small>
            </Ring>
            <div>
              <span>Hedefte kalma</span>
              <b>{insight.resolved ? 'Son etiketlere göre' : 'Veri bekliyor'}</b>
            </div>
          </div>
          <div className="memory-fact">
            <Ring value={insight.delayedRate} size={52} thickness={5} tone="peach">
              {Math.round(insight.delayedRate * 100)}
              <small>%</small>
            </Ring>
            <div>
              <span>Gecikmeli pik oranı</span>
              <b>{insight.trackedPairs ? `${insight.delayed}/${insight.trackedPairs} kayıt` : 'İki etiket bekliyor'}</b>
            </div>
          </div>
          <div className="memory-fact">
            <span className="memory-fact-icon">
              <Icon name="bolt" size={18} />
            </span>
            <div>
              <span>Bolus alışkanlığı</span>
              <b>
                {insight.bolusPer10g !== null
                  ? `${insight.bolusPer10g.toFixed(1)} Ü / 10 g KH`
                  : 'Yeterli kayıt yok'}
              </b>
            </div>
          </div>
        </div>

        <div className="history-block">
          <div className="panel-head">
            <h2>Son kayıtlar</h2>
            <span className="count">{insight.logs} toplam</span>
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
                    <span>{entry.carbsG} g KH</span>
                    <span>
                      {entry.bolusUnits} Ü · {BOLUS_LABEL[entry.bolusKind]}
                    </span>
                    {entry.portion !== 1 && <span>{entry.portion} porsiyon</span>}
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
              title="Bu yemek için kayıt yok"
              text="İlk öğünü eklediğinde hafıza burada görünmeye başlar."
            />
          )}
        </div>

        <div className="modal-actions-row modal-actions-split">
          <button type="button" className="btn btn-quiet danger-text" onClick={handleDelete}>
            <Icon name="trash" size={15} />
            Yemeği sil
          </button>
          <div className="action-group">
            <button type="button" className="btn btn-quiet" onClick={() => onEdit(meal.id)}>
              <Icon name="edit" size={15} />
              Düzenle
            </button>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Kapat
            </button>
          </div>
        </div>
      </Modal>
      {dialog}
    </>
  );
}
