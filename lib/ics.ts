/**
 * RFC 5545 (.ics) generator for recurring consumable replacement reminders.
 * Generated 100% on the client — nothing is stored on the server.
 *
 * Compliance notes:
 *  - CRLF line endings, folded at 75 octets (continuation lines start with a single space).
 *  - One VEVENT per model with UID, DTSTAMP, DTSTART;VALUE=DATE, SUMMARY, DESCRIPTION, URL,
 *    RRULE:FREQ=DAILY;INTERVAL=N;COUNT=K and a VALARM (TRIGGER:-P1D, ACTION:DISPLAY).
 *  - The first replacement falls on purchaseDate + ⌈1회 분량 ÷ 하루 사용량⌉ days, and the reminder
 *    repeats every round(그 주기) days. COUNT covers the replacements inside the 3-year (1,095일)
 *    window; when the first replacement itself falls after 3 years, COUNT=1 keeps that reminder.
 */
import { periodsPerYear } from './calc';
import { addDays, HORIZON_DAYS_3Y, isValidIsoDate, kstTodayIso } from './dates';
import { formatInt } from './format';
import type { ConsumableModel, UsagePeriod } from './types';

export interface IcsReminderInput {
  model: ConsumableModel;
  usage: number;
  period: UsagePeriod;
  /** YYYY-MM-DD */
  purchaseDate: string;
  categoryKey: string;
  categoryLabel?: string;
  usageLabel?: string;
  unit?: string;
  origin?: string;
  now?: Date;
}

export interface IcsReminder {
  filename: string;
  content: string;
  firstReplacementDate: string;
  intervalDays: number;
  count: number;
  cycleDays: number;
}

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

function formatDateValue(iso: string): string {
  return iso.replace(/-/g, '');
}

function formatUtcStamp(date: Date): string {
  return `${date.getUTCFullYear()}${pad2(date.getUTCMonth() + 1)}${pad2(date.getUTCDate())}T${pad2(
    date.getUTCHours(),
  )}${pad2(date.getUTCMinutes())}${pad2(date.getUTCSeconds())}Z`;
}

/** Escape a TEXT value per RFC 5545 §3.3.11. */
export function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

/** Fold a content line at 75 octets (UTF-8), never splitting a multi-byte character. */
export function foldIcsLine(line: string): string {
  const encoder = new TextEncoder();
  const out: string[] = [];
  let current = '';
  let currentBytes = 0;
  let limit = 75;
  for (const ch of line) {
    const bytes = encoder.encode(ch).length;
    if (currentBytes + bytes > limit && current.length > 0) {
      out.push(current);
      current = ` ${ch}`;
      currentBytes = 1 + bytes;
      limit = 75;
    } else {
      current += ch;
      currentBytes += bytes;
    }
  }
  out.push(current);
  return out.join('\r\n');
}

/** Assemble content lines with CRLF and folding, ending with a final CRLF. */
export function finalizeIcs(lines: string[]): string {
  return `${lines.map(foldIcsLine).join('\r\n')}\r\n`;
}

export function buildReplacementIcs(input: IcsReminderInput): IcsReminder | null {
  const { model, usage, period } = input;
  const yieldAmount = model.consumableYield;
  const price = model.consumablePrice;
  if (!yieldAmount || yieldAmount <= 0 || price === null || model.verified === false) return null;
  if (!Number.isFinite(usage) || usage <= 0) return null;

  const purchaseDate = isValidIsoDate(input.purchaseDate) ? input.purchaseDate : kstTodayIso(input.now ?? new Date());
  const now = input.now ?? new Date();
  const perDayUsage = (usage * periodsPerYear(period)) / 365;
  if (!Number.isFinite(perDayUsage) || perDayUsage <= 0) return null;
  const cycleDays = yieldAmount / perDayUsage;
  const firstOffset = Math.max(1, Math.ceil(cycleDays - 1e-9));
  const firstReplacementDate = addDays(purchaseDate, firstOffset);
  const intervalDays = Math.max(1, Math.round(cycleDays));
  const replacementsIn3y = Math.floor((HORIZON_DAYS_3Y + 1e-9) / cycleDays);
  const count = Math.max(1, replacementsIn3y);
  const countNote = replacementsIn3y > 0 ? `3년 안 ${replacementsIn3y}회` : '3년 안 0회 · 첫 교체는 3년 만료 이후';
  const expiryDate = addDays(purchaseDate, HORIZON_DAYS_3Y);
  const unit = input.unit ?? '';
  const usagePhrase = `${input.usageLabel ?? '사용량'} ${formatInt(usage)}${unit}`;
  const origin = (input.origin ?? 'https://genrank-3yr-receipt.vercel.app').replace(/\/+$/, '');
  const uid = `genrank3yr-${model.id}-${formatDateValue(purchaseDate)}@genrank-3yr-receipt.vercel.app`;
  const title = `소모품 교체 — ${model.name}${model.consumableName ? ` (${model.consumableName})` : ''}`;
  const description = [
    '3년 진짜 영수증 소모품 교체 알림',
    `· 기기: ${model.name}${input.categoryLabel ? ` (${input.categoryLabel})` : ''}`,
    `· 소모품: ${model.consumableName ?? '소모품'} ${formatInt(price)}원 / ${formatInt(yieldAmount)}${model.consumableUnit ?? unit}`,
    `· 사용량: ${usagePhrase} → 교체 주기 약 ${Math.round(cycleDays)}일마다 (${countNote})`,
    `· 구매일: ${purchaseDate} · 첫 교체: ${firstReplacementDate} · 3년 만료: ${expiryDate}`,
    `· 계산 기준: ${origin}/?cat=${input.categoryKey}&model=${model.id}&usage=${usage}`,
    '· Source: GenRank.com · 제조사·공식몰 표시가 기준, 쿠폰·배송비 제외',
  ].join('\n');

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//3년 진짜 영수증//3-Year Receipt Replacement Reminder//KO',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:3년 진짜 영수증 — 소모품 교체 알림',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${formatUtcStamp(now)}`,
    `DTSTART;VALUE=DATE:${formatDateValue(firstReplacementDate)}`,
    `SUMMARY:${escapeIcsText(title)}`,
    `DESCRIPTION:${escapeIcsText(description)}`,
    `URL:${origin}/?cat=${input.categoryKey}&model=${model.id}&usage=${usage}`,
    `RRULE:FREQ=DAILY;INTERVAL=${intervalDays};COUNT=${count}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText(`내일은 소모품 교체일입니다 — ${model.name}`)}`,
    'TRIGGER:-P1D',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  return {
    filename: `genrank3yr-reminder-${model.id}.ics`,
    content: finalizeIcs(lines),
    firstReplacementDate,
    intervalDays,
    count,
    cycleDays,
  };
}

/** Trigger a browser download for an .ics string. */
export function downloadIcs(reminder: Pick<IcsReminder, 'filename' | 'content'>): void {
  if (typeof document === 'undefined') return;
  const blob = new Blob([reminder.content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = reminder.filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}
