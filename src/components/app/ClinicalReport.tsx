import { useMemo, useState } from 'react';
import { formatGlucose, formatPercent, glucoseUnitLabel } from '../../lib/format';
import { CONFIDENCE_LABEL, CONFIDENCE_HINT, buildInsights } from '../../lib/insights';
import type { Entry, Meal, Settings } from '../../lib/types';
import { useApp } from '../../state/app';
import { Icon, Modal, Segmented, toast } from '../ui';

const PERIODS = [30, 90, 365] as const;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function reportHtml(entries: Entry[], meals: Meal[], settings: Settings, days: number): string {
  const tagged = entries.filter((entry) => entry.cgm2h || entry.cgm4h);
  const green = tagged.filter((entry) => entry.cgm4h === 'green').length;
  const yellow = tagged.filter((entry) => entry.cgm4h === 'yellow').length;
  const red = tagged.filter((entry) => entry.cgm4h === 'red').length;
  const pairs = entries.filter((entry) => entry.cgm2h && entry.cgm4h).length;
  const delayed = entries.filter((entry) => entry.cgm2h === 'green' && entry.cgm4h === 'red').length;
  const avgCarbs = entries.length
    ? Math.round(entries.reduce((sum, entry) => sum + entry.carbsG, 0) / entries.length)
    : 0;
  const avgBolus = entries.length
    ? entries.reduce((sum, entry) => sum + entry.bolusUnits, 0) / entries.length
    : 0;
  const insightByMeal = new Map(buildInsights(meals, entries).map((insight) => [insight.mealId, insight]));

  const mealRows = meals
    .map((meal) => {
      const logs = entries.filter((entry) => entry.mealId === meal.id);
      const insight = insightByMeal.get(meal.id);
      return { meal, logs: logs.length, insight };
    })
    .filter((row) => row.logs > 0 && row.insight)
    .sort((a, b) => b.logs - a.logs)
    .slice(0, 8);

  return `<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8" />
<title>SokeriPlate klinik özet</title>
<style>
  :root { color-scheme: light; }
  body { font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif; color: #1d2a24; margin: 36px; font-size: 12px; }
  h1 { font-size: 22px; margin: 0 0 4px; letter-spacing: -0.02em; }
  h2 { font-size: 13px; margin: 26px 0 8px; text-transform: uppercase; letter-spacing: 0.08em; color: #5c6f65; }
  .muted { color: #66786e; }
  .head { display: flex; justify-content: space-between; gap: 24px; border-bottom: 2px solid #1d2a24; padding-bottom: 14px; }
  .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-top: 14px; }
  .stat { border: 1px solid #dbe4dd; border-radius: 10px; padding: 10px; }
  .stat b { display: block; font-size: 18px; }
  .stat span { color: #66786e; font-size: 10px; }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; }
  th, td { text-align: left; border-bottom: 1px solid #e4ebe6; padding: 7px 6px; vertical-align: top; }
  th { font-size: 10px; color: #66786e; text-transform: uppercase; letter-spacing: 0.06em; }
  .pill { display: inline-block; border: 1px solid #dbe4dd; border-radius: 999px; padding: 2px 7px; font-size: 9px; }
  .note { margin-top: 22px; border: 1px solid #e7d9b8; background: #fffaf0; border-radius: 10px; padding: 10px 12px; font-size: 10px; line-height: 1.6; }
  .foot { margin-top: 26px; color: #7a8b81; font-size: 9px; }
  @media print { body { margin: 18mm 14mm; } }
</style>
</head>
<body>
  <div class="head">
    <div>
      <h1>Klinik özet</h1>
      <div class="muted">${escapeHtml(settings.name || 'İsimsiz profil')} · son ${days} gün · ${new Date().toLocaleDateString('tr-TR')}</div>
    </div>
    <div class="muted">
      Hedef: ${formatGlucose(settings.targetLow, settings.unit)}–${formatGlucose(settings.targetHigh, settings.unit)}
      ${glucoseUnitLabel(settings.unit)}
    </div>
  </div>

  <div class="grid">
    <div class="stat"><b>${entries.length}</b><span>öğün kaydı</span></div>
    <div class="stat"><b>${tagged.length}</b><span>etiketli kayıt</span></div>
    <div class="stat"><b>${pairs}</b><span>2+4. saat çifti</span></div>
    <div class="stat"><b>${delayed}</b><span>gecikmeli pik</span></div>
  </div>

  <h2>Sonuç dağılımı (4. saat)</h2>
  <table>
    <tr><th>Hedefte</th><th>Sınırda</th><th>Yüksek</th><th>Ort. KH</th><th>Ort. bolus</th></tr>
    <tr>
      <td>${green}</td><td>${yellow}</td><td>${red}</td>
      <td>${avgCarbs} g</td><td>${entries.length ? `${avgBolus.toFixed(1)} Ü` : '—'}</td>
    </tr>
  </table>

  <h2>Yemek bazlı özet</h2>
  <table>
    <tr><th>Yemek</th><th>Kayıt</th><th>4. saat hedefte</th><th>Gecikmeli pik</th><th>Güven</th></tr>
    ${mealRows
      .map(
        ({ meal, logs, insight }) => `<tr>
          <td>${escapeHtml(meal.name)}</td>
          <td>${logs}</td>
          <td>${insight ? formatPercent(insight.successRate) : '—'}</td>
          <td>${insight ? `${insight.delayed}/${insight.trackedPairs}` : '—'}</td>
          <td><span class="pill">${insight ? CONFIDENCE_LABEL[insight.confidence] : '—'}</span></td>
        </tr>`,
      )
      .join('')}
  </table>

  <div class="note">
    <b>Not:</b> Bu özet yalnızca kendi kayıtlarının betimleyici dökümüdür. SokeriPlate bir tıbbi cihaz değildir;
    tanı, tedavi veya insülin dozu önerisi sunmaz. Kararlar diyabet ekibiyle birlikte verilmelidir.
  </div>
  <div class="foot">SokeriPlate · yerel öncelikli öğün hafızası · ${new Date().toISOString()}</div>
</body>
</html>`;
}

export function ClinicalReport({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { entries, meals, settings } = useApp();
  const [days, setDays] = useState<(typeof PERIODS)[number]>(30);

  const filtered = useMemo(() => {
    const since = Date.now() - days * 86_400_000;
    return entries.filter((entry) => new Date(entry.eatenAt).getTime() >= since);
  }, [entries, days]);

  const tagged = filtered.filter((entry) => entry.cgm2h || entry.cgm4h);
  const green = tagged.filter((entry) => entry.cgm4h === 'green').length;
  const yellow = tagged.filter((entry) => entry.cgm4h === 'yellow').length;
  const red = tagged.filter((entry) => entry.cgm4h === 'red').length;
  const pairs = filtered.filter((entry) => entry.cgm2h && entry.cgm4h).length;
  const delayed = filtered.filter((entry) => entry.cgm2h === 'green' && entry.cgm4h === 'red').length;
  const greenRate = green + yellow + red ? green / (green + yellow + red) : 0;

  const topMeals = useMemo(() => {
    const insights = buildInsights(meals, filtered);
    return insights
      .filter((insight) => insight.logs > 0)
      .sort((a, b) => b.logs - a.logs)
      .slice(0, 5);
  }, [meals, filtered]);

  const print = () => {
    const popup = window.open('', '_blank', 'width=960,height=760');
    if (!popup) {
      toast('Tarayıcı yazdırma penceresini engelledi. İzin verip tekrar dene.', 'error');
      return;
    }
    popup.document.write(reportHtml(filtered, meals, settings, days));
    popup.document.close();
    popup.focus();
    window.setTimeout(() => popup.print(), 350);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Klinik özet"
      subtitle="Kendi kayıtlarından üretilen, yazdırılabilir döküm."
      size="lg"
      footer={
        <>
          <button type="button" className="btn btn-quiet" onClick={onClose}>
            Kapat
          </button>
          <button type="button" className="btn btn-primary" onClick={print}>
            <Icon name="download" size={15} />
            Yazdır / PDF
          </button>
        </>
      }
    >
      <div className="report-toolbar">
        <Segmented
          value={String(days)}
          onChange={(value) => setDays(Number(value) as (typeof PERIODS)[number])}
          options={[
            { value: '30', label: '30 gün' },
            { value: '90', label: '90 gün' },
            { value: '365', label: '1 yıl' },
          ]}
        />
        <span className="report-count">{filtered.length} kayıt</span>
      </div>

      <div className="report-grid">
        <div className="report-stat">
          <b>{tagged.length}</b>
          <span>etiketli kayıt</span>
        </div>
        <div className="report-stat">
          <b>{pairs}</b>
          <span>2 + 4. saat çifti</span>
        </div>
        <div className="report-stat">
          <b>{delayed}</b>
          <span>gecikmeli pik</span>
        </div>
        <div className="report-stat">
          <b>{tagged.length ? formatPercent(greenRate) : '—'}</b>
          <span>4. saat hedefte</span>
        </div>
      </div>

      <div className="report-bars" aria-label="4. saat sonuç dağılımı">
        {green + yellow + red > 0 ? (
          <>
            <span style={{ width: `${(green / (green + yellow + red)) * 100}%`, background: 'var(--green)' }} />
            <span style={{ width: `${(yellow / (green + yellow + red)) * 100}%`, background: '#d29a26' }} />
            <span style={{ width: `${(red / (green + yellow + red)) * 100}%`, background: 'var(--red)' }} />
          </>
        ) : (
          <span className="report-empty-bar" />
        )}
      </div>

      <div className="report-meals">
        <div className="panel-head">
          <h2>Yemek bazlı özet</h2>
          <span className="count">en çok kayıt</span>
        </div>
        {topMeals.length ? (
          <div className="report-table">
            <div className="report-row report-row-head">
              <span>Yemek</span>
              <span>Kayıt</span>
              <span>Hedefte</span>
              <span>Gecikmeli</span>
            </div>
            {topMeals.map((insight) => (
              <div className="report-row" key={insight.mealId}>
                <b>
                  {insight.emoji} {insight.name}
                </b>
                <span>{insight.logs}</span>
                <span>{formatPercent(insight.successRate)}</span>
                <span>
                  {insight.delayed}/{insight.trackedPairs}
                  <small title={CONFIDENCE_HINT[insight.confidence]}>{CONFIDENCE_LABEL[insight.confidence]}</small>
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="settings-hint">Seçilen dönemde kayıt yok.</p>
        )}
      </div>

      <p className="settings-footnote">
        <Icon name="info" size={13} />
        Yazdırma penceresinde “PDF olarak kaydet” seçeneğini kullanabilirsin. Bu özet tanı veya tedavi önerisi değildir.
      </p>
    </Modal>
  );
}
