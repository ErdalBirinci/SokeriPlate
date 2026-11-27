import { BOLUS_LABEL, CONTEXT_LABEL, TRAFFIC_LABEL, type Entry } from './types';

function cell(value: string | number | null | undefined): string {
  const text = value == null ? '' : String(value);
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function entriesToCsv(entries: Entry[]): string {
  const header = [
    'Eaten at',
    'Meal',
    'Portion',
    'Carbs (g)',
    'Bolus (U)',
    'Bolus type',
    'Extended %',
    'Extended hours',
    'Pre-bolus (min)',
    '2-hour label',
    '2-hour value',
    '4-hour label',
    '4-hour value',
    'Context',
    'Notes',
  ];
  const rows = [...entries]
    .sort((a, b) => b.eatenAt.localeCompare(a.eatenAt))
    .map((entry) => [
      entry.eatenAt,
      entry.mealName,
      entry.portion,
      entry.carbsG,
      entry.bolusUnits,
      BOLUS_LABEL[entry.bolusKind] ?? entry.bolusKind,
      entry.extendedPct ?? '',
      entry.extendedHours ?? '',
      entry.preBolusMin ?? '',
      entry.cgm2h ? TRAFFIC_LABEL[entry.cgm2h] : '',
      entry.cgm2hValue ?? '',
      entry.cgm4h ? TRAFFIC_LABEL[entry.cgm4h] : '',
      entry.cgm4hValue ?? '',
      (entry.context ?? []).map((key) => CONTEXT_LABEL[key] ?? key).join(' / '),
      entry.notes,
    ]);
  return [header, ...rows].map((row) => row.map(cell).join(',')).join('\r\n');
}

export function downloadEntriesCsv(entries: Entry[]): void {
  const text = `\uFEFF${entriesToCsv(entries)}`;
  const blob = new Blob([text], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `sokeriplate-history-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
