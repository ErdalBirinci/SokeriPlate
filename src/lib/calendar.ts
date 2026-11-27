import type { Entry } from './types';
import { withBase } from './paths';

const pad = (value: number) => String(value).padStart(2, '0');

/** UTC timestamp in the format iCalendar expects. */
function icsStamp(date: Date): string {
  return (
    `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}` +
    `T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`
  );
}

function escapeIcs(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

/**
 * Builds a local .ics reminder for the 2nd and/or 4th hour after a meal.
 * No server or push permission is involved; the phone calendar does the reminding.
 */
export function buildReminderIcs(entry: Entry, origin: string, hours: number[] = [2, 4]): string {
  const url = `${origin}${withBase(`/app/?entry=${encodeURIComponent(entry.id)}`)}`;
  const stamp = icsStamp(new Date());
  const events = hours.map((hour) => {
    const start = new Date(new Date(entry.eatenAt).getTime() + hour * 3_600_000);
    const end = new Date(start.getTime() + 20 * 60_000);
    const title = `SokeriPlate · ${entry.mealName} · ${hour}. saat etiketi`;
    const description = `Öğün: ${entry.mealName}. ${hour}. saat sonucunu SokeriPlate'te işaretle. Bu bir tıbbi hatırlatma değil, kişisel günlük notudur.`;
    return [
      'BEGIN:VEVENT',
      `UID:${entry.id}-${hour}h@sokeriplate.local`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${icsStamp(start)}`,
      `DTEND:${icsStamp(end)}`,
      `SUMMARY:${escapeIcs(title)}`,
      `DESCRIPTION:${escapeIcs(description)}`,
      `URL:${url}`,
      'BEGIN:VALARM',
      'TRIGGER:-PT5M',
      'ACTION:DISPLAY',
      `DESCRIPTION:${escapeIcs(`SokeriPlate · ${hour}. saat etiketi zamanı`)}`,
      'END:VALARM',
      'END:VEVENT',
    ].join('\r\n');
  });

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//SokeriPlate//Meal memory//TR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    ...events,
    'END:VCALENDAR',
  ].join('\r\n');
}

export function downloadReminder(entry: Entry, hours?: number[]): void {
  if (typeof window === 'undefined') return;
  const nights = hours?.length ? hours : [2, 4];
  const blob = new Blob([buildReminderIcs(entry, window.location.origin, nights)], {
    type: 'text/calendar;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `sokeriplate-hatirlatici-${entry.id}.ics`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}
