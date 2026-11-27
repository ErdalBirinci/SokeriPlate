import type { Entry, Settings, TrafficLight } from './types';

export interface CgmReading {
  at: number;
  mgdl: number;
}

export interface CgmSuggestion {
  entry: Entry;
  slot: '2h' | '4h';
  at: number;
  mgdl: number;
  deltaMinutes: number;
  label: TrafficLight;
}

const MMOL_FACTOR = 18.0182;
const MATCH_WINDOW_MINUTES = 45;

function toMgdl(value: number, mmol: boolean): number {
  return mmol ? value * MMOL_FACTOR : value;
}

function median(values: number[]): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function parseTimestamp(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return raw > 1_000_000_000_000 ? raw : raw > 1_000_000_000 ? raw * 1000 : null;
  }
  if (typeof raw !== 'string') return null;
  const value = raw.trim();
  const dayFirst = value.match(/^(\d{1,2})[./](\d{1,2})[./](\d{4})[ T](\d{1,2}):(\d{2})/);
  if (dayFirst) {
    const [, day, month, year, hour, minute] = dayFirst;
    const date = new Date(Number(year), Number(month) - 1, Number(day), Number(hour), Number(minute));
    return Number.isNaN(date.getTime()) ? null : date.getTime();
  }
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? null : parsed;
}

function normalizeHeader(value: string): string {
  return value
    .replace(/^\uFEFF/, '')
    .replace(/"/g, '')
    .trim()
    .toLocaleLowerCase('en-US');
}

function parseJson(text: string): CgmReading[] {
  const parsed: unknown = JSON.parse(text);
  const rows = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === 'object' && Array.isArray((parsed as { entries?: unknown }).entries)
      ? (parsed as { entries: unknown[] }).entries
      : [];
  const points: Array<{ at: number; value: number }> = [];
  for (const row of rows) {
    if (!row || typeof row !== 'object') continue;
    const item = row as Record<string, unknown>;
    const at = parseTimestamp(item.date ?? item.timestamp ?? item.time ?? item.datetime);
    const raw = item.sgv ?? item.glucose ?? item.value ?? item.mmol;
    const numeric = typeof raw === 'number' ? raw : Number.parseFloat(String(raw));
    if (at === null || !Number.isFinite(numeric)) continue;
    points.push({ at, value: numeric });
  }
  // A 30 mg/dL low is still mg/dL; decide the unit from the file, not one row.
  const anyMmolField = rows.some(
    (row) => row !== null && typeof row === 'object' && 'mmol' in (row as Record<string, unknown>),
  );
  const mmol = anyMmolField || median(points.map((row) => row.value)) < 35;
  return points
    .map((row) => ({ at: row.at, mgdl: Math.round(toMgdl(row.value, mmol)) }))
    .filter((row) => row.mgdl >= 20 && row.mgdl <= 600);
}

function parseCsv(text: string): CgmReading[] {
  const lines = text.split(/\r?\n/).filter((line) => line.trim());
  if (!lines.length) return [];
  const semicolons = lines[0].match(/;/g)?.length ?? 0;
  const commas = lines[0].match(/,/g)?.length ?? 0;
  // Prefer semicolons when present: a headerless European export can pair
  // semicolon-separated columns with a decimal comma (11:00;7,8).
  const delimiter = semicolons > 0 && semicolons >= commas ? ';' : ',';
  const rows = lines.map((line) =>
    line.split(delimiter).map((cell) => cell.trim().replace(/^"|"$/g, '')),
  );
  const header = rows[0].map(normalizeHeader);
  const timeIndex = header.findIndex((cell) => /date|time|timestamp/.test(cell));
  const valueIndex = header.findIndex((cell) => /glucose|sgv|value|mmol/.test(cell));
  const hasHeader = timeIndex >= 0 && valueIndex >= 0;
  const tIndex = hasHeader ? timeIndex : 0;
  const vIndex = hasHeader ? valueIndex : 1;
  const parsed: Array<{ at: number; value: number }> = [];
  for (const row of rows.slice(hasHeader ? 1 : 0)) {
    const at = parseTimestamp(row[tIndex]);
    const numeric = Number.parseFloat((row[vIndex] ?? '').replace(',', '.'));
    if (at === null || !Number.isFinite(numeric)) continue;
    parsed.push({ at, value: numeric });
  }
  const mmol = header.some((cell) => cell.includes('mmol')) || median(parsed.map((row) => row.value)) < 35;
  return parsed
    .map((row) => ({ at: row.at, mgdl: Math.round(toMgdl(row.value, mmol)) }))
    .filter((row) => row.mgdl >= 20 && row.mgdl <= 600);
}

/** Reads Nightscout JSON or a timestamp/glucose CSV without uploading it anywhere. */
export function parseCgmFile(text: string): CgmReading[] {
  const trimmed = text.replace(/^\uFEFF/, '').trim();
  if (!trimmed) return [];
  const readings = trimmed.startsWith('{') || trimmed.startsWith('[') ? parseJson(trimmed) : parseCsv(trimmed);
  return readings.sort((a, b) => a.at - b.at);
}

/** The app only distinguishes above-target shades; a low reading is "yellow". */
export function labelForGlucose(mgdl: number, settings: Pick<Settings, 'targetLow' | 'targetHigh'>): TrafficLight {
  if (mgdl >= settings.targetLow && mgdl <= settings.targetHigh) return 'green';
  if (mgdl > settings.targetHigh) {
    return mgdl > settings.targetHigh + 50 ? 'red' : 'yellow';
  }
  return 'yellow';
}

export function suggestCgmLabels(
  entries: Entry[],
  readings: CgmReading[],
  settings: Pick<Settings, 'targetLow' | 'targetHigh'>,
): CgmSuggestion[] {
  const suggestions: CgmSuggestion[] = [];
  for (const entry of entries) {
    const eaten = new Date(entry.eatenAt).getTime();
    ([2, 4] as const).forEach((hour) => {
      const slot = hour === 2 ? '2h' : '4h';
      const current = hour === 2 ? entry.cgm2h : entry.cgm4h;
      if (current) return;
      const target = eaten + hour * 3_600_000;
      let best: CgmReading | null = null;
      let bestDelta = Number.POSITIVE_INFINITY;
      for (const reading of readings) {
        const delta = Math.abs(reading.at - target);
        if (delta < bestDelta) {
          best = reading;
          bestDelta = delta;
        }
      }
      if (!best || bestDelta > MATCH_WINDOW_MINUTES * 60_000) return;
      suggestions.push({
        entry,
        slot,
        at: best.at,
        mgdl: best.mgdl,
        deltaMinutes: Math.round(bestDelta / 60_000),
        label: labelForGlucose(best.mgdl, settings),
      });
    });
  }
  return suggestions;
}
