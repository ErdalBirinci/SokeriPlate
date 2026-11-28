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

export interface CgmParseOptions {
  format?: 'auto' | 'json' | 'csv';
  delimiter?: string;
  timeIndex?: number;
  valueIndex?: number;
  mmol?: boolean;
  hasHeader?: boolean;
}

export interface CgmFileInspection {
  format: 'json' | 'csv';
  delimiter: string;
  headers: string[];
  sampleRows: string[][];
  suggestedTimeIndex: number;
  suggestedValueIndex: number;
  suggestedMmol: boolean;
  hasHeader: boolean;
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

function parseJson(text: string, mmolOverride?: boolean): CgmReading[] {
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
  const mmol = mmolOverride ?? (anyMmolField || median(points.map((row) => row.value)) < 35);
  return points
    .map((row) => ({ at: row.at, mgdl: Math.round(toMgdl(row.value, mmol)) }))
    .filter((row) => row.mgdl >= 20 && row.mgdl <= 600);
}

function detectDelimiter(line: string): string {
  const semicolons = line.match(/;/g)?.length ?? 0;
  const commas = line.match(/,/g)?.length ?? 0;
  return semicolons > 0 && semicolons >= commas ? ';' : ',';
}

function splitCsv(text: string, delimiter: string): string[][] {
  return text
    .split(/\r?\n/)
    .filter((line) => line.trim())
    .map((line) => line.split(delimiter).map((cell) => cell.trim().replace(/^"|"$/g, '')));
}

function parseCsv(text: string, options: CgmParseOptions = {}): CgmReading[] {
  const lines = text.split(/\r?\n/).filter((line) => line.trim());
  if (!lines.length) return [];
  const delimiter = options.delimiter || detectDelimiter(lines[0]);
  const rows = splitCsv(text, delimiter);
  const header = rows[0].map(normalizeHeader);
  const detectedTime = header.findIndex((cell) => /date|time|timestamp/.test(cell));
  const detectedValue = header.findIndex((cell) => /glucose|sgv|value|mmol/.test(cell));
  const hasHeader = options.hasHeader ?? (detectedTime >= 0 && detectedValue >= 0);
  const tIndex = options.timeIndex ?? (hasHeader ? detectedTime : 0);
  const vIndex = options.valueIndex ?? (hasHeader ? detectedValue : 1);
  const parsed: Array<{ at: number; value: number }> = [];
  for (const row of rows.slice(hasHeader ? 1 : 0)) {
    const at = parseTimestamp(row[tIndex]);
    const numeric = Number.parseFloat((row[vIndex] ?? '').replace(',', '.'));
    if (at === null || !Number.isFinite(numeric)) continue;
    parsed.push({ at, value: numeric });
  }
  const mmol =
    options.mmol ?? (header.some((cell) => cell.includes('mmol')) || median(parsed.map((row) => row.value)) < 35);
  return parsed
    .map((row) => ({ at: row.at, mgdl: Math.round(toMgdl(row.value, mmol)) }))
    .filter((row) => row.mgdl >= 20 && row.mgdl <= 600);
}

/** Reads Nightscout JSON or a timestamp/glucose CSV without uploading it anywhere. */
export function parseCgmFile(text: string, options: CgmParseOptions = {}): CgmReading[] {
  const trimmed = text.replace(/^\uFEFF/, '').trim();
  if (!trimmed) return [];
  const isJson = trimmed.startsWith('{') || trimmed.startsWith('[');
  const format = options.format && options.format !== 'auto' ? options.format : isJson ? 'json' : 'csv';
  const readings =
    format === 'json'
      ? parseJson(trimmed, options.mmol)
      : parseCsv(trimmed, options);
  return readings.sort((a, b) => a.at - b.at);
}

export type CgmVendor = 'dexcom' | 'libre' | 'nightscout' | 'unknown';

export interface CgmVendorMatch {
  vendor: CgmVendor;
  label: string;
  timeIndex: number;
  valueIndex: number;
  mmol: boolean;
}

const VENDOR_SIGNATURES: Array<{ vendor: CgmVendor; label: string; time: RegExp; value: RegExp }> = [
  {
    vendor: 'dexcom',
    label: 'Dexcom Clarity export',
    time: /timestamp \(yyyy-mm-dd/i,
    value: /glucose value/i,
  },
  {
    vendor: 'libre',
    label: 'LibreView export',
    time: /device timestamp|meter timestamp/i,
    value: /historic glucose|scan glucose/i,
  },
];

/**
 * Recognises the two CSV exports people actually download from their CGM apps,
 * so the import wizard can preselect the right columns instead of asking.
 */
export function detectCgmVendor(text: string): CgmVendorMatch | null {
  const trimmed = text.replace(/^\uFEFF/, '').trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    return /"sgv"/i.test(trimmed)
      ? { vendor: 'nightscout', label: 'Nightscout JSON', timeIndex: 0, valueIndex: 0, mmol: false }
      : null;
  }
  const firstLine = trimmed.split(/\r?\n/, 1)[0] ?? '';
  const header = splitCsv(firstLine, detectDelimiter(firstLine))[0]?.map(normalizeHeader) ?? [];
  if (!header.length) return null;
  for (const signature of VENDOR_SIGNATURES) {
    const timeIndex = header.findIndex((cell) => signature.time.test(cell));
    const valueIndex = header.findIndex((cell) => signature.value.test(cell));
    if (timeIndex >= 0 && valueIndex >= 0) {
      return {
        vendor: signature.vendor,
        label: signature.label,
        timeIndex,
        valueIndex,
        mmol: header[valueIndex]?.includes('mmol') ?? false,
      };
    }
  }
  return null;
}

/** Gives the importer a safe preview without changing any record. */
export function inspectCgmFile(text: string): CgmFileInspection | null {
  const trimmed = text.replace(/^\uFEFF/, '').trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    let rows: unknown[] = [];
    try {
      const parsed: unknown = JSON.parse(trimmed);
      rows = Array.isArray(parsed)
        ? parsed
        : parsed && typeof parsed === 'object' && Array.isArray((parsed as { entries?: unknown }).entries)
          ? (parsed as { entries: unknown[] }).entries
          : [];
    } catch {
      return null;
    }
    const first = rows.find((row): row is Record<string, unknown> => !!row && typeof row === 'object');
    const headers = first ? Object.keys(first) : [];
    return {
      format: 'json',
      delimiter: '',
      headers,
      sampleRows: rows.slice(0, 3).map((row) => (row && typeof row === 'object' ? Object.values(row as Record<string, unknown>).map(String) : [])),
      suggestedTimeIndex: 0,
      suggestedValueIndex: 0,
      suggestedMmol: !!first && 'mmol' in first,
      hasHeader: true,
    };
  }
  const lines = trimmed.split(/\r?\n/).filter((line) => line.trim());
  if (!lines.length) return null;
  const delimiter = detectDelimiter(lines[0]);
  const rows = splitCsv(trimmed, delimiter);
  const headers = rows[0].map(normalizeHeader);
  const detectedTime = headers.findIndex((cell) => /date|time|timestamp/.test(cell));
  const detectedValue = headers.findIndex((cell) => /glucose|sgv|value|mmol/.test(cell));
  const firstTimestamp = parseTimestamp(rows[0][detectedTime >= 0 ? detectedTime : 0]);
  const firstValue = Number.parseFloat((rows[0][detectedValue >= 0 ? detectedValue : 1] ?? '').replace(',', '.'));
  const looksLikeHeader =
    rows.length > 1 &&
    detectedTime < 0 &&
    detectedValue < 0 &&
    (firstTimestamp === null || !Number.isFinite(firstValue));
  const hasHeader = (detectedTime >= 0 && detectedValue >= 0) || looksLikeHeader;
  return {
    format: 'csv',
    delimiter,
    headers: hasHeader ? rows[0] : rows[0].map((_, index) => `Column ${index + 1}`),
    sampleRows: rows.slice(0, hasHeader ? 4 : 3),
    suggestedTimeIndex: hasHeader && detectedTime >= 0 ? detectedTime : 0,
    suggestedValueIndex: hasHeader && detectedValue >= 0 ? detectedValue : 1,
    suggestedMmol: headers.some((cell) => cell.includes('mmol')),
    hasHeader,
  };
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
