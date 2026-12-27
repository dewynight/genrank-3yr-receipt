/**
 * v8 — 「3년 뒤 내 통장에 찍힌 자동이체 문자」 36개월 통장 시뮬레이션.
 *
 * Uses the exact same 3-year quotes as the receipt (lib/calc.ts), so the 36-month total equals the
 * 3-year total printed on the receipt (본체 + 3년 소모품). The consumable total is spread evenly
 * over the 36 months with cumulative rounding:
 *   소모품 누적(m) = round(3년 소모품 총액 × m ÷ 36),  월 출금액(m) = 누적(m) − 누적(m−1)
 *   누적 출금액(m) = 본체 + 소모품 누적(m)
 * The reversal month is the first month where the cheaper-at-36-month model has the lower
 * cumulative withdrawal (for 캐논 SELPHY CP1500 vs 브라더 DCP-T536DW: month 2 — the continuous
 * crossover in lib/reversal.ts is 1.8 months).
 */
import type { ModelQuote } from './calc';
import type { UsagePeriod } from './types';

export type PassbookSide = 'selected' | 'alternative';

export type PassbookReversalKind = 'alternative-overtakes' | 'selected-overtakes';

export interface PassbookMonth {
  /** 1-based month from the purchase (1 … horizonMonths). */
  month: number;
  /** Selected model's consumable withdrawal this month (cumulative-rounded installment). */
  amount: number;
  /** Selected model's cumulative withdrawal including the body price. */
  cumulative: number;
  altAmount: number | null;
  altCumulative: number | null;
  /** Lower cumulative side at this month (null when tie / no alternative). */
  cheaper: PassbookSide | null;
  /** True at the reversal month (first month the cheaper-at-end side is cheaper). */
  isReversal: boolean;
}

export interface PassbookPlan {
  selectedModelId: string;
  selectedModelName: string;
  selectedBody: number;
  selectedConsumableTotal: number;
  selectedTotal: number;
  monthlySelected: number;
  altModelId: string | null;
  altModelName: string | null;
  altBody: number | null;
  altConsumableTotal: number | null;
  altTotal: number | null;
  monthlyAlt: number | null;
  horizonMonths: number;
  months: PassbookMonth[];
  cheaperAtStart: PassbookSide | null;
  cheaperAtEnd: PassbookSide | null;
  /** First month where the cumulative order flips to the cheaper-at-end side (null = never flips in 36). */
  reversalMonth: number | null;
  reversalKind: PassbookReversalKind | null;
  /** True when the alternative is already cheaper in month 1 without ever being dearer at month 0. */
  altCheaperFromStart: boolean;
}

function sideOf(a: number, b: number, aSide: PassbookSide, bSide: PassbookSide): PassbookSide | null {
  if (a < b) return aSide;
  if (b < a) return bSide;
  return null;
}

export function buildPassbookPlan(
  quotes: ModelQuote[],
  selectedModelId: string | null | undefined,
  usage: number,
  period: UsagePeriod,
  years: number = 3,
): PassbookPlan | null {
  if (!selectedModelId) return null;
  const selected = quotes.find((q) => q.model.id === selectedModelId) ?? null;
  if (!selected || !selected.valid || !Number.isFinite(selected.total)) return null;

  const horizonMonths = Math.max(1, Math.round(years * 12));
  const alt =
    quotes
      .filter((q) => q.valid && Number.isFinite(q.total) && q.model.id !== selected.model.id)
      .slice()
      .sort((a, b) => a.total - b.total || a.model.name.localeCompare(b.model.name))[0] ?? null;

  const cumSelected = (m: number) => selected.bodyPrice + Math.round((selected.consumableTotal * m) / horizonMonths);
  const cumAlt = alt ? (m: number) => alt.bodyPrice + Math.round((alt.consumableTotal * m) / horizonMonths) : null;

  const cheaperAtStart = alt
    ? sideOf(selected.bodyPrice, alt.bodyPrice, 'selected', 'alternative')
    : null;
  const cheaperAtEnd = alt ? sideOf(selected.total, alt.total, 'selected', 'alternative') : null;

  // A reversal is an actual flip: month-0 order (body price) differs from the month-36 order
  // (3-year total). If the same side is cheaper at both ends, nothing flips inside the horizon.
  let reversalMonth: number | null = null;
  let reversalKind: PassbookReversalKind | null = null;
  if (alt && cumAlt && cheaperAtStart && cheaperAtEnd && cheaperAtStart !== cheaperAtEnd) {
    for (let m = 1; m <= horizonMonths; m += 1) {
      const cheaperNow = sideOf(cumSelected(m), cumAlt(m), 'selected', 'alternative');
      if (cheaperNow === cheaperAtEnd) {
        reversalMonth = m;
        reversalKind = cheaperAtEnd === 'alternative' ? 'alternative-overtakes' : 'selected-overtakes';
        break;
      }
    }
  }

  const months: PassbookMonth[] = [];
  let prevSel = selected.bodyPrice;
  let prevAlt = alt ? alt.bodyPrice : null;
  for (let m = 1; m <= horizonMonths; m += 1) {
    const selCum = cumSelected(m);
    const amount = selCum - prevSel;
    let altAmount: number | null = null;
    let altCum: number | null = null;
    if (alt && cumAlt && prevAlt !== null) {
      altCum = cumAlt(m);
      altAmount = altCum - prevAlt;
    }
    months.push({
      month: m,
      amount,
      cumulative: selCum,
      altAmount,
      altCumulative: altCum,
      cheaper: altCum === null ? 'selected' : sideOf(selCum, altCum, 'selected', 'alternative'),
      isReversal: reversalMonth !== null && m === reversalMonth,
    });
    prevSel = selCum;
    prevAlt = altCum;
  }

  return {
    selectedModelId: selected.model.id,
    selectedModelName: selected.model.name,
    selectedBody: selected.bodyPrice,
    selectedConsumableTotal: selected.consumableTotal,
    selectedTotal: selected.total,
    monthlySelected: Math.round(selected.consumableTotal / horizonMonths),
    altModelId: alt?.model.id ?? null,
    altModelName: alt?.model.name ?? null,
    altBody: alt?.bodyPrice ?? null,
    altConsumableTotal: alt?.consumableTotal ?? null,
    altTotal: alt?.total ?? null,
    monthlyAlt: alt ? Math.round(alt.consumableTotal / horizonMonths) : null,
    horizonMonths,
    months,
    cheaperAtStart,
    cheaperAtEnd,
    reversalMonth,
    reversalKind,
    altCheaperFromStart: Boolean(
      alt && cheaperAtStart === 'alternative' && cheaperAtEnd === 'alternative',
    ),
  };
}

/** Short noun for the automatic-withdrawal messages, per category. */
export function withdrawalNoun(categoryKey: string): string {
  switch (categoryKey) {
    case 'products-electronics-printers':
      return '잉크값';
    case 'products-home-coffee-machines':
      return '캡슐값';
    case 'products-home-water-purifiers':
      return '필터값';
    case 'products-home-air':
      return '필터값';
    case 'products-home-vacuums':
      return '소모품값';
    case 'products-beauty-oral':
      return '칫솔모값';
    default:
      return '소모품값';
  }
}

/** 「2개월째」 */
export function monthLabel(month: number): string {
  return `${month}개월째`;
}
