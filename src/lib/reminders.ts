import type { Entry } from './types';

/**
 * Local check-in reminders.
 *
 * The whole product promise is "remember the 4th hour", so the reminder is
 * derived from the logs themselves: a 2-hour or 4-hour label that is due and
 * not filled yet. Nothing is uploaded and no push service is involved; the
 * browser notification only fires while the app is open, and the calendar
 * (.ics) file covers the closed-tab case.
 */

export type CheckHour = 2 | 4;

const LEGACY_ENABLED_KEY = 'sokeriplate-reminders-enabled';
const FIRED_KEY = 'sokeriplate-reminders-fired';
const FIRED_TTL = 7 * 86_400_000;

/** How far ahead a check is announced in the app. */
export const UPCOMING_MINUTES = 45;
/** After this the log is stale; the dashboard still lists it, but no pings. */
const MAX_AGE_HOURS = 12;

export interface UpcomingCheck {
  entry: Entry;
  hour: CheckHour;
  at: number;
  minutesUntil: number;
}

export interface DueCheck {
  entry: Entry;
  hour: CheckHour;
  at: number;
  minutesLate: number;
}

export const CHECK_HOURS: CheckHour[] = [2, 4];

function readFired(): Record<string, number> {
  try {
    const raw = window.localStorage.getItem(FIRED_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    return parsed as Record<string, number>;
  } catch {
    return {};
  }
}

function writeFired(map: Record<string, number>): void {
  try {
    window.localStorage.setItem(FIRED_KEY, JSON.stringify(map));
  } catch {
    /* private mode: reminders simply repeat next session */
  }
}

function labelFor(entry: Entry, hour: CheckHour): Entry['cgm2h'] {
  return hour === 2 ? entry.cgm2h : entry.cgm4h;
}

function isSnoozed(entry: Entry, now: number): boolean {
  return !!entry.snoozedUntil && new Date(entry.snoozedUntil).getTime() > now;
}

/** Checks that are still ahead, within the lead time the dashboard announces. */
export function upcomingChecks(entries: Entry[], now = Date.now()): UpcomingCheck[] {
  const result: UpcomingCheck[] = [];
  for (const entry of entries) {
    const eaten = new Date(entry.eatenAt).getTime();
    if (!Number.isFinite(eaten)) continue;
    if (eaten > now || now - eaten > MAX_AGE_HOURS * 3_600_000) continue;
    if (isSnoozed(entry, now)) continue;
    for (const hour of CHECK_HOURS) {
      if (labelFor(entry, hour)) continue;
      const at = eaten + hour * 3_600_000;
      const minutesUntil = Math.round((at - now) / 60_000);
      if (minutesUntil > 0 && minutesUntil <= UPCOMING_MINUTES) {
        result.push({ entry, hour, at, minutesUntil });
      }
    }
  }
  return result.sort((a, b) => a.at - b.at);
}

/** Checks that are past their hour and still unlabeled. */
export function dueChecks(entries: Entry[], now = Date.now()): DueCheck[] {
  const result: DueCheck[] = [];
  for (const entry of entries) {
    const eaten = new Date(entry.eatenAt).getTime();
    if (!Number.isFinite(eaten)) continue;
    if (eaten > now || now - eaten > MAX_AGE_HOURS * 3_600_000) continue;
    if (isSnoozed(entry, now)) continue;
    for (const hour of CHECK_HOURS) {
      if (labelFor(entry, hour)) continue;
      const at = eaten + hour * 3_600_000;
      if (at > now) continue;
      result.push({ entry, hour, at, minutesLate: Math.round((now - at) / 60_000) });
    }
  }
  return result.sort((a, b) => a.at - b.at);
}

/**
 * The opt-in used to live only in localStorage, so a cleared tab lost it.
 * Move any earlier choice into saved settings exactly once.
 */
export function takeLegacyReminderOptIn(): boolean {
  try {
    const value = window.localStorage.getItem(LEGACY_ENABLED_KEY);
    if (value === null) return false;
    window.localStorage.removeItem(LEGACY_ENABLED_KEY);
    return value === 'true';
  } catch {
    return false;
  }
}

export type ReminderPermission = 'granted' | 'denied' | 'default' | 'unsupported';

export function reminderPermission(): ReminderPermission {
  if (typeof window === 'undefined') return 'unsupported';
  if (!('Notification' in window)) return 'unsupported';
  return Notification.permission;
}

/**
 * Asks for the one permission this app needs, and only when the user opts in.
 * Storing the choice is the caller's job: it belongs to the saved settings.
 */
export async function requestReminderPermission(): Promise<ReminderPermission> {
  const current = reminderPermission();
  if (current !== 'default') return current;
  try {
    return await Notification.requestPermission();
  } catch {
    return 'denied';
  }
}

async function showNotification(title: string, body: string, tag: string): Promise<boolean> {
  try {
    const registration = await navigator.serviceWorker?.getRegistration();
    if (registration) {
      await registration.showNotification(title, { body, tag, badge: undefined, icon: undefined });
      return true;
    }
  } catch {
    /* fall through to the page notification */
  }
  try {
    new Notification(title, { body, tag });
    return true;
  } catch {
    return false;
  }
}

function pluralHours(hours: number): string {
  return `${hours} hour${hours === 1 ? '' : 's'}`;
}

/**
 * Fires one notification per unlabeled check, then remembers it so the same
 * check is not repeated while the tab stays open.
 */
export async function fireDueReminders(
  entries: Entry[],
  now = Date.now(),
  enabled = false,
): Promise<DueCheck[]> {
  if (!enabled || reminderPermission() !== 'granted') return [];
  const fired = readFired();
  for (const [key, at] of Object.entries(fired)) {
    if (now - at > FIRED_TTL) delete fired[key];
  }
  const announced: DueCheck[] = [];
  for (const check of dueChecks(entries, now)) {
    const key = `${check.entry.id}:${check.hour}`;
    if (fired[key]) continue;
    const ok = await showNotification(
      `${check.hour}-hour check-in · ${check.entry.mealName}`,
      check.minutesLate > 60
        ? `${pluralHours(Math.round(check.minutesLate / 60))} past the ${check.hour}-hour mark. Add the label when you can.`
        : `The ${check.hour}-hour mark passed. Add the label when you can.`,
      key,
    );
    if (!ok) break;
    fired[key] = now;
    announced.push(check);
  }
  writeFired(fired);
  return announced;
}

/** Human wording shared by the dashboard and the settings screen. */
export function lateText(minutes: number): string {
  if (minutes < 60) return `${Math.max(1, minutes)} min late`;
  const hours = Math.round(minutes / 60);
  return `${hours} hr late`;
}

export function untilText(minutes: number): string {
  if (minutes <= 1) return 'any minute';
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.round(minutes / 60);
  return `${hours} hr`;
}
