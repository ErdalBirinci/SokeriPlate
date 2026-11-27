import { useMemo } from 'react';
import {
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
      .sort((a, b) => (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0) || a.name.localeCompare(b.name, 'tr'))
      .slice(0, 4);
  }, [meals, entries]);

  const weekEntries = useMemo(
    () => entries.filter((entry) => new Date(entry.eatenAt).getTime() >= now.getTime() - 7 * 86_400_000),
    [entries, now],
  );
  const weekTagged = weekEntries.filter((entry) => entry.cgm2h || entry.cgm4h).length;
  const weekPairs = weekEntries.filter((entry) => entry.cgm2h && entry.cgm4h).length;
  const ritual = [
    { key: 'logs', label: '3 öğün kaydı', value: `${Math.min(weekEntries.length, 3)}/3`, done: weekEntries.length >= 3 },
    { key: 'tagged', label: '3 etiketli kayıt', value: `${Math.min(weekTagged, 3)}/3`, done: weekTagged >= 3 },
    { key: 'pairs', label: '2 etiket çifti', value: `${Math.min(weekPairs, 2)}/2`, done: weekPairs >= 2 },
  ];

  const pendingToday = pending.filter((item) => isSameDay(new Date(item.entry.eatenAt), now)).length;
  const summary =
    todayEntries.length > 0
      ? `Bugün ${todayEntries.length} öğün kaydı · ${pendingToday > 0 ? `${pendingToday} etiket bekliyor` : 'bekleyen etiket yok'}`
      : 'Bugün henüz kayıt yok. İlk öğünle hafıza büyümeye başlar.';

  const handleDemo = async () => {
    try {
      await loadDemo();
      toast('Örnek hafıza yüklendi.');
    } catch {
      toast('Örnek veri yüklenemedi.', 'error');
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
          <h2>Hafıza ilk kayıtla başlar.</h2>
          <p>
            Bir yemeğin makrolarını bir kez gir, sonra her seferinde sadece seç. 2. ve 4. saat etiketleri
            geldikçe SokeriPlate o yemeğin sende ne yaptığını öğrenir.
          </p>
          <div className="welcome-actions">
            <button type="button" className="btn btn-primary" onClick={onAddMeal}>
              <Icon name="plus" size={16} />
              İlk yemeğimi ekle
            </button>
            <button type="button" className="btn btn-secondary" onClick={handleDemo}>
              <Icon name="spark" size={16} />
              Örnek verilerle keşfet
            </button>
          </div>
          <div className="welcome-steps">
            <span>
              <b>1</b> Yemek ekle
            </span>
            <span>
              <b>2</b> Öğünü kaydet
            </span>
            <span>
              <b>3</b> 2. ve 4. saati etiketle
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
              {riskEntry.entry.mealName} · 3–4. saat penceresi
            </b>
            <p>
              {riskEntry.insight.trackedPairs > 0
                ? `Geçmişte bu yemekte ${Math.round(riskEntry.insight.delayedRate * 100)}% gecikmeli yükseliş var.`
                : 'Makro yükü yüksek. Bu öğün için 4. saat etiketini ekle.'}{' '}
              {formatClock(riskEntry.entry.eatenAt)} kaydı 4. saat etiketini bekliyor.
            </p>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => onOpenEntry(riskEntry.entry.id)}>
            Etiketle
          </button>
        </div>
      ) : (
        pending.length > 0 && (
          <div className="alert-card alert-mint">
            <span className="alert-icon">
              <Icon name="clock" size={16} />
            </span>
            <div className="alert-copy">
              <b>{pending.length} kayıt etiket bekliyor</b>
              <p>2. ve 4. saat etiketleri olmadan gecikmeli pik öğrenilemez.</p>
            </div>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onOpenCoach}>
              Etiketleri tamamla
            </button>
          </div>
        )
      )}

      <div className="dash-grid">
        <div className="dash-main">
          <section className="panel">
            <div className="panel-head">
              <h2>Bugün</h2>
              <span className="count">{todayEntries.length} kayıt</span>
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
                          {entry.carbsG} g KH · {entry.bolusUnits} Ü · {BOLUS_LABEL[entry.bolusKind]}
                          {entry.portion !== 1 ? ` · ${entry.portion} porsiyon` : ''}
                        </small>
                      </span>
                      <span className="entry-tags">
                        <span className="tag-label">2s</span>
                        <TrafficChip value={entry.cgm2h} muted />
                        <span className="tag-label">4s</span>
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
                title="Bugün için kayıt yok"
                text="Bir öğün eklediğinde burada saat saat görünür ve takibi kendisi hatırlatır."
                action={
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => onLog()}>
                    <Icon name="plus" size={15} />
                    Öğün kaydet
                  </button>
                }
              />
            )}
          </section>

          <section className="panel ritual-panel">
            <div className="panel-head">
              <h2>Haftalık ritüel</h2>
              <span className="count">son 7 gün</span>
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
                  ? 'Bu haftanın ritüeli tamam. Örüntü büyümeye devam ediyor.'
                  : 'Küçük ve düzenli kayıt, tek seferlik mükemmellikten daha çok şey öğretir.'}
              </span>
              <button
                type="button"
                className="panel-link"
                onClick={pending.length ? onOpenCoach : () => onLog()}
              >
                {pending.length ? 'Eksikleri tamamla' : 'Yeni öğün'}
                <Icon name="arrow" size={13} />
              </button>
            </div>
          </section>

          <section className="panel">
            <div className="panel-head">
              <h2>Takip bekleyenler</h2>
              <span className="panel-head-side">
                <span className="count">{pending.length}</span>
                {pending.length > 0 && (
                  <button type="button" className="panel-link" onClick={onOpenCoach}>
                    Koç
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
                        {relativeDay(entry.eatenAt)} · {formatClock(entry.eatenAt)} · {Math.floor(ageHours)} sa önce
                      </small>
                    </div>
                    <div className="pending-tags">
                      {needs.includes('2h') && (
                        <button
                          type="button"
                          className="chip-button"
                          onClick={() => onOpenEntry(entry.id)}
                        >
                          2. saat
                        </button>
                      )}
                      {needs.includes('4h') && (
                        <button
                          type="button"
                          className="chip-button chip-button-warm"
                          onClick={() => onOpenEntry(entry.id)}
                        >
                          4. saat
                        </button>
                      )}
                    </div>
                  </div>
                ))}
                {pending.length > 4 && (
                  <p className="panel-footnote">+{pending.length - 4} kayıt daha bekliyor.</p>
                )}
              </div>
            ) : (
              <p className="muted-line">
                <Icon name="check" size={14} /> Şu an bekleyen etiket yok. Etiket zamanı gelen kayıtlar burada listelenir.
              </p>
            )}
          </section>

          <section className="panel">
            <div className="panel-head">
              <h2>Sık yediklerin</h2>
              <button type="button" className="panel-link" onClick={() => navigate('/app/?tab=yemekler')}>
                Kütüphane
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
                Yeni yemek
              </button>
            </div>
          </section>
        </div>

        <aside className="dash-side">
          <div className="stat-grid">
            <StatBlock
              label="30 günde hedefte"
              value={formatPercent(stats.greenRate)}
              hint={`${stats.resolved} etiketli kayıt`}
              icon="target"
              tone="mint"
            />
            <StatBlock
              label="Gecikmeli pik"
              value={stats.delayedCount}
              hint={`${stats.trackedPairs} iki etiketli kayıt`}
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
              label="Hafızada"
              value={meals.length}
              hint={`${stats.daysTracked} gün kayıt`}
              icon="book"
              tone="plain"
            />
          </div>

          <section className="panel">
            <div className="panel-head">
              <h2>Hafıza</h2>
              <span className="count">risk sırası</span>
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
                          ? `${insight.delayed}/${insight.trackedPairs} gecikmeli · ${insight.logs} kayıt`
                          : `${insight.logs} kayıt · 4. saat bekliyor`}
                      </small>
                    </span>
                    <Ring
                      value={insight.successRate}
                      size={42}
                      thickness={4}
                      tone={insight.riskScore >= 65 ? 'peach' : 'mint'}
                    >
                      {Math.round(insight.successRate * 100)}
                      <small>%</small>
                    </Ring>
                  </button>
                ))}
              </div>
            ) : (
              <p className="muted-line">Yemek hafızası için ilk kayıtları ekle.</p>
            )}
          </section>

          <div className="tip-card">
            <span className="tip-icon">
              <Icon name="spark" size={16} />
            </span>
            <b>Gecikmeli pik kuralı</b>
            <p>
              2. saat iyi görünse bile 4. saat etiketini ekle. Sistem gecikmeli piki yalnızca iki etiketi
              karşılaştırarak öğrenir.
            </p>
          </div>
        </aside>
      </div>
    </>
  );
}
