import { useMemo, useState } from 'react';
import { countLabel, formatGlucose, formatPercent, glucoseUnitLabel } from '../../lib/format';
import { CONFIDENCE_LABEL, CONFIDENCE_HINT, buildInsights, hasDelayedRise } from '../../lib/insights';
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

function fourHourSuccess(entries: Entry[], mealId: string): number | null {
  const logs = entries.filter((entry) => entry.mealId === mealId && entry.cgm4h);
  if (!logs.length) return null;
  return logs.filter((entry) => entry.cgm4h === 'green').length / logs.length;
}

function reportHtml(entries: Entry[], meals: Meal[], settings: Settings, days: number): string {
  const tagged = entries.filter((entry) => entry.cgm2h || entry.cgm4h);
  const green = tagged.filter((entry) => entry.cgm4h === 'green').length;
  const yellow = tagged.filter((entry) => entry.cgm4h === 'yellow').length;
  const red = tagged.filter((entry) => entry.cgm4h === 'red').length;
  const pairs = entries.filter((entry) => entry.cgm2h && entry.cgm4h).length;
  const delayed = entries.filter(hasDelayedRise).length;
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
      return { meal, logs: logs.length, insight, fourHourRate: fourHourSuccess(entries, meal.id) };
    })
    .filter((row) => row.logs > 0 && row.insight)
    .sort((a, b) => b.logs - a.logs)
    .slice(0, 8);

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>SokeriPlate clinical summary</title>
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
      <h1>Clinical summary</h1>
      <div class="muted">${escapeHtml(settings.name || 'Unnamed profile')} · last ${countLabel(days, 'day')} · ${new Date().toLocaleDateString('en-US')}</div>
    </div>
    <div class="muted">
      Target: ${formatGlucose(settings.targetLow, settings.unit)}–${formatGlucose(settings.targetHigh, settings.unit)}
      ${glucoseUnitLabel(settings.unit)}
    </div>
  </div>

  <div class="grid">
    <div class="stat"><b>${entries.length}</b><span>meal logs</span></div>
    <div class="stat"><b>${tagged.length}</b><span>labelled logs</span></div>
    <div class="stat"><b>${pairs}</b><span>2+4-hour pairs</span></div>
    <div class="stat"><b>${delayed}</b><span>delayed rises</span></div>
  </div>

  <h2>Outcome split (4-hour)</h2>
  <table>
    <tr><th>In range</th><th>Borderline</th><th>High</th><th>Avg carbs</th><th>Avg bolus</th></tr>
    <tr>
      <td>${green}</td><td>${yellow}</td><td>${red}</td>
      <td>${avgCarbs} g</td><td>${entries.length ? `${avgBolus.toFixed(1)} U` : '—'}</td>
    </tr>
  </table>

  <h2>Meal summary</h2>
  <table>
    <tr><th>Meal</th><th>Logs</th><th>4-hour in range</th><th>Delayed rise</th><th>Confidence</th></tr>
    ${mealRows
      .map(
        ({ meal, logs, insight, fourHourRate }) => `<tr>
          <td>${escapeHtml(meal.name)}</td>
          <td>${logs}</td>
          <td>${fourHourRate !== null ? formatPercent(fourHourRate) : '—'}</td>
          <td>${insight ? `${insight.delayed}/${insight.trackedPairs}` : '—'}</td>
          <td><span class="pill">${insight ? CONFIDENCE_LABEL[insight.confidence] : '—'}</span></td>
        </tr>`,
      )
      .join('')}
  </table>

  <div class="note">
    <b>Note:</b> This summary is a descriptive record of your own logs. SokeriPlate is not a medical device;
    it does not provide diagnosis, treatment or insulin dose recommendations. Decisions should be made with your diabetes team.
  </div>
  <div class="foot">SokeriPlate · local-first meal memory · ${new Date().toISOString()}</div>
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
  const delayed = filtered.filter(hasDelayedRise).length;
  const greenRate = green + yellow + red ? green / (green + yellow + red) : 0;

  const topMeals = useMemo(() => {
    const insights = buildInsights(meals, filtered);
    return insights
      .filter((insight) => insight.logs > 0)
      .sort((a, b) => b.logs - a.logs)
      .slice(0, 5)
      .map((insight) => ({ ...insight, fourHourRate: fourHourSuccess(filtered, insight.mealId) }));
  }, [meals, filtered]);

  const print = () => {
    const html = reportHtml(filtered, meals, settings, days);
    const popup = window.open('', '_blank', 'width=960,height=760');
    if (!popup) {
      // Mobile browsers often block the popup, so the report is handed over as
      // a file the user can open and print from their own PDF viewer.
      const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `sokeriplate-clinical-report-${days}d.html`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      toast('The print window was blocked, so the report was downloaded instead.');
      return;
    }
    popup.document.write(html);
    popup.document.close();
    popup.focus();
    window.setTimeout(() => popup.print(), 350);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Clinical summary"
      subtitle="A printable record generated from your own logs."
      size="lg"
      footer={
        <>
          <button type="button" className="btn btn-quiet" onClick={onClose}>
            Close
          </button>
          <button type="button" className="btn btn-primary" onClick={print}>
            <Icon name="download" size={15} />
            Print / PDF
          </button>
        </>
      }
    >
      <div className="report-toolbar">
        <Segmented
          value={String(days)}
          onChange={(value) => setDays(Number(value) as (typeof PERIODS)[number])}
          options={[
            { value: '30', label: '30 days' },
            { value: '90', label: '90 days' },
            { value: '365', label: '1 year' },
          ]}
        />
        <span className="report-count">{countLabel(filtered.length, 'log')}</span>
      </div>

      <div className="report-grid">
        <div className="report-stat">
          <b>{tagged.length}</b>
          <span>labelled logs</span>
        </div>
        <div className="report-stat">
          <b>{pairs}</b>
          <span>2 + 4-hour pairs</span>
        </div>
        <div className="report-stat">
          <b>{delayed}</b>
          <span>delayed rises</span>
        </div>
        <div className="report-stat">
          <b>{tagged.length ? formatPercent(greenRate) : '—'}</b>
          <span>4-hour in range</span>
        </div>
      </div>

      <div className="report-bars" aria-label="4-hour outcome split">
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
          <h2>Meal summary</h2>
          <span className="count">most logged</span>
        </div>
        {topMeals.length ? (
          <div className="report-table">
            <div className="report-row report-row-head">
              <span>Meal</span>
              <span>Logs</span>
              <span>4-hour in range</span>
              <span>Delayed</span>
            </div>
            {topMeals.map((insight) => (
              <div className="report-row" key={insight.mealId}>
                <b>
                  {insight.emoji} {insight.name}
                </b>
                <span>{insight.logs}</span>
                <span>{insight.fourHourRate !== null ? formatPercent(insight.fourHourRate) : '—'}</span>
                <span>
                  {insight.delayed}/{insight.trackedPairs}
                  <small title={CONFIDENCE_HINT[insight.confidence]}>{CONFIDENCE_LABEL[insight.confidence]}</small>
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="settings-hint">No logs in the selected period.</p>
        )}
      </div>

      <p className="settings-footnote">
        <Icon name="info" size={13} />
        Use “Save as PDF” in the print window. This summary is not diagnosis or treatment advice.
      </p>
    </Modal>
  );
}
