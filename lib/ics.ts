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

function buildReplacementEvent(input: IcsReminderInput): {
  lines: string[];
  firstReplacementDate: string;
  intervalDays: number;
  count: number;
  cycleDays: number;
} | null {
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
  ];

  return { lines, firstReplacementDate, intervalDays, count, cycleDays };
}

export function buildReplacementIcs(input: IcsReminderInput): IcsReminder | null {
  const event = buildReplacementEvent(input);
  if (!event) return null;
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//3년 진짜 영수증//3-Year Receipt Replacement Reminder//KO',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:3년 진짜 영수증 — 소모품 교체 알림',
    ...event.lines,
    'END:VCALENDAR',
  ];
  return {
    filename: `genrank3yr-reminder-${input.model.id}.ics`,
    content: finalizeIcs(lines),
    firstReplacementDate: event.firstReplacementDate,
    intervalDays: event.intervalDays,
    count: event.count,
    cycleDays: event.cycleDays,
  };
}

export interface ReversalIcsInput extends IcsReminderInput {
  /** 1-based month of the reversal (e.g. 2개월째). */
  reversalMonth: number;
  /** Calendar date of the reversal crossover, YYYY-MM-DD. */
  reversalDate: string;
  /** The cheaper-at-3-years alternative model name. */
  alternativeName: string | null;
  /** One-line reversal sentence, e.g. "1.8개월째 브라더 DCP-T536DW에 총액 역전". */
  reversalLine?: string;
}

export interface ReversalIcsResult extends IcsReminder {
  reversalDate: string;
  reversalMonth: number;
  /** Number of recurring replacement reminders bundled in the same calendar file (0 when none). */
  replacementCount: number;
}

/**
 * v8 — the existing replacement reminder calendar plus a 「역전 월」 all-day event on the crossover
 * date (DTSTART = reversalDate, VALARM -P1D). Built 100% on the client like buildReplacementIcs.
 */
export function buildReversalIcs(input: ReversalIcsInput): ReversalIcsResult | null {
  const { model, usage, period } = input;
  if (!isValidIsoDate(input.reversalDate)) return null;
  if (!Number.isFinite(usage) || usage <= 0) return null;
  if (!Number.isFinite(input.reversalMonth) || input.reversalMonth < 1) return null;

  const purchaseDate = isValidIsoDate(input.purchaseDate) ? input.purchaseDate : kstTodayIso(input.now ?? new Date());
  const now = input.now ?? new Date();
  const origin = (input.origin ?? 'https://genrank-3yr-receipt.vercel.app').replace(/\/+$/, '');
  const unit = input.unit ?? '';
  const usagePhrase = `${input.usageLabel ?? '사용량'} ${formatInt(usage)}${unit}`;
  const altName = input.alternativeName ?? '3년 총액 최저 대안';
  const title = `역전 월 — ${altName}가 ${input.reversalMonth}개월째 더 저렴해집니다`;
  const description = [
    '3년 진짜 영수증 역전 월 알림 (실제 통장 아님 · 공식 가격 실측 계산)',
    `· 지금 모델: ${model.name}${input.categoryLabel ? ` (${input.categoryLabel})` : ''}`,
    `· 비교 대안: ${altName}`,
    `· 기준: ${usagePhrase} · 구매일 ${purchaseDate}`,
    `· ${input.reversalLine ?? `${input.reversalMonth}개월째부터 ${altName} 누적이 더 적습니다`}`,
    `· 계산 기준: ${origin}/?cat=${input.categoryKey}&model=${model.id}&usage=${usage}`,
    '· Source: GenRank.com · 가격은 제조사·공식몰 표시가 기준, 쿠폰·배송비 제외',
  ].join('\n');
  const reversalEvent = [
    'BEGIN:VEVENT',
    `UID:genrank3yr-reversal-${model.id}-${formatDateValue(purchaseDate)}@genrank-3yr-receipt.vercel.app`,
    `DTSTAMP:${formatUtcStamp(now)}`,
    `DTSTART;VALUE=DATE:${formatDateValue(input.reversalDate)}`,
    `SUMMARY:${escapeIcsText(title)}`,
    `DESCRIPTION:${escapeIcsText(description)}`,
    `URL:${origin}/?cat=${input.categoryKey}&model=${model.id}&usage=${usage}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText(`내일은 역전 월입니다 — ${input.reversalMonth}개월째부터 ${altName}가 더 저렴합니다`)}`,
    'TRIGGER:-P1D',
    'END:VALARM',
    'END:VEVENT',
  ];
  const replacement = buildReplacementEvent({ ...input, purchaseDate, now });
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//3년 진짜 영수증//3-Year Receipt Reversal & Replacement Reminder//KO',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:3년 진짜 영수증 — 역전 월 · 소모품 교체 알림',
    ...reversalEvent,
    ...(replacement ? replacement.lines : []),
    'END:VCALENDAR',
  ];
  return {
    filename: `genrank3yr-reversal-${model.id}.ics`,
    content: finalizeIcs(lines),
    firstReplacementDate: input.reversalDate,
    intervalDays: replacement?.intervalDays ?? 0,
    count: replacement?.count ?? 0,
    cycleDays: replacement?.cycleDays ?? 0,
    reversalDate: input.reversalDate,
    reversalMonth: input.reversalMonth,
    replacementCount: replacement?.count ?? 0,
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
