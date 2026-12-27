/**
 * Date helpers shared by the shelf (.ics reminders, D-day) and the BEP crossover panel.
 * All "day" math is done on the UTC midnight of a YYYY-MM-DD calendar date, so the result
 * does not drift with the browser's timezone. "Today" is the KST (Asia/Seoul, UTC+9) date.
 */

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

/** KST calendar date as YYYY-MM-DD. */
export function kstTodayIso(now: Date = new Date()): string {
  const kst = new Date(now.getTime() + KST_OFFSET_MS);
  return `${kst.getUTCFullYear()}-${pad2(kst.getUTCMonth() + 1)}-${pad2(kst.getUTCDate())}`;
}

export function isValidIsoDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

function isoToUtcMs(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

function utcMsToIso(ms: number): string {
  const date = new Date(ms);
  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`;
}

/** Add (or subtract) whole calendar days to a YYYY-MM-DD date. */
export function addDays(iso: string, days: number): string {
  if (!isValidIsoDate(iso)) return iso;
  return utcMsToIso(isoToUtcMs(iso) + Math.round(days) * DAY_MS);
}

/** Whole days from `fromIso` to `toIso` (to − from). */
export function diffDays(fromIso: string, toIso: string): number {
  if (!isValidIsoDate(fromIso) || !isValidIsoDate(toIso)) return 0;
  return Math.round((isoToUtcMs(toIso) - isoToUtcMs(fromIso)) / DAY_MS);
}

/** "2026-12-25" -> "2026.12.25" */
export function shortDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return iso;
  return `${m[1]}.${m[2]}.${m[3]}`;
}

/** ISO timestamp -> "2026-12-25 00:55 KST" (fixed UTC+9, no Intl timezone surprises). */
export function formatKstDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return iso;
  const kst = new Date(t + KST_OFFSET_MS);
  return `${kst.getUTCFullYear()}-${pad2(kst.getUTCMonth() + 1)}-${pad2(kst.getUTCDate())} ${pad2(
    kst.getUTCHours(),
  )}:${pad2(kst.getUTCMinutes())} KST`;
}

/** ISO timestamp -> "00:55" in KST (compact for badges). */
export function formatKstTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return '—';
  const kst = new Date(t + KST_OFFSET_MS);
  return `${pad2(kst.getUTCHours())}:${pad2(kst.getUTCMinutes())}`;
}

export const HORIZON_DAYS_3Y = 3 * 365;

/**
 * Sunday (KST) that starts the current GenRank.com measurement week, as YYYY-MM-DD.
 * A GenRank.com week starts Sunday 00:00 KST, so 2026-12-28 (Mon) → 2026-12-27 (Sun).
 */
export function kstWeekStartIso(now: Date = new Date()): string {
  const today = kstTodayIso(now);
  const [y, m, d] = today.split('-').map(Number);
  const utc = Date.UTC(y, m - 1, d);
  const dow = new Date(utc).getUTCDay(); // 0 = Sunday
  return utcMsToIso(utc - dow * DAY_MS);
}

/**
 * GenRank edition label for a Sunday week start, e.g. 2026-12-20 → "2026-52주", 2026-12-27 → "2026-53주".
 * Week 1 is the Sunday on or before January 1. This matches the 2026-52주 snapshot edition whose
 * week_start is 2026-12-20 (the public GenRank.com page label captured on 2026-12-24).
 */
export function editionWeekLabel(weekStart: string | null | undefined): string | null {
  if (!weekStart || !isValidIsoDate(weekStart)) return null;
  const [y, m, d] = weekStart.split('-').map(Number);
  const wk = Date.UTC(y, m - 1, d);
  const jan1 = Date.UTC(y, 0, 1);
  const dow = new Date(jan1).getUTCDay();
  const firstSunday = jan1 - dow * DAY_MS;
  const week = Math.floor((wk - firstSunday) / (7 * DAY_MS)) + 1;
  if (!Number.isFinite(week) || week < 1) return null;
  return `${y}-${pad2(week)}주`;
}
