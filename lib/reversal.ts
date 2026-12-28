/**
 * 역전 시점 (Reversal Moment) — a continuous-usage view of when the money flips.
 *
 * Uses the same continuous basis as the BEP panel (lib/bep.ts):
 *   하루 소모품비 = 연 사용량 ÷ 소모품 1회 분량(yield) × 소모품 단가 ÷ 365
 *   누적 총액(d) = 본체 가격 + 하루 소모품비 × d
 *
 * Two moments are derived from the currently selected model and usage:
 *   1) 본체값 회수 (body payback): 본체 가격 ÷ 하루 소모품비 — when cumulative consumable spend
 *      exceeds the body price (e.g. "5.5개월째").
 *   2) 대안 역전 (crossover with the lowest 3-year-total alternative, 실측 최선 선택):
 *      (대안 본체 − 선택 본체) ÷ (선택 하루 소모품비 − 대안 하루 소모품비) — when the pricier-body,
 *      cheaper-to-run alternative overtakes the selected model on cumulative total
 *      (e.g. "1.8개월째에 브라더 DCP-T536DW에 총액 역전").
 *
 * Both change live with the usage slider. Beyond the 3-year horizon they are reported as
 * "3년 내 없음" instead of a fabricated date. Discrete 3-year totals (purchase count rounded up)
 * can differ from this continuous line by one consumable purchase; the receipt says so.
 */
import { periodsPerYear, type ModelQuote } from './calc';
import { withEulReul, withIga } from './josa';
import type { UsagePeriod } from './types';

export const REVERSAL_HORIZON_YEARS = 3;
export const REVERSAL_HORIZON_MONTHS = REVERSAL_HORIZON_YEARS * 12;
const DAYS_PER_MONTH = 365 / 12;

export type AlternativeStatus =
  | 'cross'
  | 'cross-beyond-3y'
  | 'selected-overtakes'
  | 'selected-overtakes-beyond-3y'
  | 'already-cheaper'
  | 'no-crossover'
  | 'self-cheapest'
  | 'no-alternative';

export interface ReversalAlternative {
  modelId: string;
  modelName: string;
  bodyPrice: number;
  total3y: number;
  dailyCost: number;
  status: AlternativeStatus;
  /** Days from purchase to the crossover (continuous basis), when one exists. */
  crossDays: number | null;
  crossMonths: number | null;
}

export interface ReversalMoment {
  selectedModelId: string;
  selectedModelName: string;
  usage: number;
  period: UsagePeriod;
  /** Won per calendar day at the current usage (continuous basis). */
  dailyCost: number;
  /** Won per 30.4-day month at the current usage. */
  monthlyCost: number;
  bodyPaybackDays: number | null;
  bodyPaybackMonths: number | null;
  bodyPaybackWithinHorizon: boolean;
  /** Lowest 3-year-total alternative among the other valid quotes (null when none). */
  alternative: ReversalAlternative | null;
  horizonMonths: number;
}

/** Won per day on the continuous basis (same formula as lib/bep.ts). */
export function dailyConsumableCost(quote: ModelQuote, usage: number, period: UsagePeriod): number {
  if (!quote.valid) return 0;
  const price = quote.model.consumablePrice;
  const yieldAmount = quote.model.consumableYield;
  if (price === null || yieldAmount === null || !Number.isFinite(yieldAmount) || yieldAmount <= 0) return 0;
  const safeUsage = Number.isFinite(usage) && usage > 0 ? usage : 0;
  return ((safeUsage * periodsPerYear(period)) / yieldAmount) * price / 365;
}

function toMonths(days: number): number {
  return days / DAYS_PER_MONTH;
}

export function computeReversal(
  quotes: ModelQuote[],
  selectedModelId: string | null | undefined,
  usage: number,
  period: UsagePeriod,
  years: number = REVERSAL_HORIZON_YEARS,
): ReversalMoment | null {
  if (!selectedModelId) return null;
  const selected = quotes.find((q) => q.model.id === selectedModelId) ?? null;
  if (!selected || !selected.valid || !Number.isFinite(selected.total)) return null;

  const horizonMonths = years * 12;
  const dailyCost = dailyConsumableCost(selected, usage, period);
  const monthlyCost = dailyCost * DAYS_PER_MONTH;
  const bodyPaybackDays = dailyCost > 0 ? selected.bodyPrice / dailyCost : null;
  const bodyPaybackMonths = bodyPaybackDays === null ? null : toMonths(bodyPaybackDays);

  const others = quotes
    .filter((q) => q.valid && Number.isFinite(q.total) && q.model.id !== selected.model.id)
    .slice()
    .sort((a, b) => a.total - b.total || a.model.name.localeCompare(b.model.name));
  const altQuote = others[0] ?? null;

  let alternative: ReversalAlternative | null = null;
  if (!altQuote) {
    alternative = null;
  } else {
    const altDaily = dailyConsumableCost(altQuote, usage, period);
    const diffDaily = dailyCost - altDaily; // > 0: selected burns more per day → alternative catches up
    const diffBody = altQuote.bodyPrice - selected.bodyPrice; // > 0: alternative costs more up front
    let status: AlternativeStatus = 'no-crossover';
    let crossDays: number | null = null;
    if (diffDaily > 0 && diffBody > 0) {
      crossDays = diffBody / diffDaily;
      status = toMonths(crossDays) <= horizonMonths ? 'cross' : 'cross-beyond-3y';
    } else if (diffDaily < 0 && diffBody < 0) {
      // Selected has the cheaper body but burns more per day → selected overtakes the alternative.
      crossDays = -diffBody / -diffDaily;
      status = toMonths(crossDays) <= horizonMonths ? 'selected-overtakes' : 'selected-overtakes-beyond-3y';
    } else if (diffBody <= 0 && altDaily <= dailyCost) {
      status = 'already-cheaper';
    } else {
      status = 'no-crossover';
    }
    alternative = {
      modelId: altQuote.model.id,
      modelName: altQuote.model.name,
      bodyPrice: altQuote.bodyPrice,
      total3y: altQuote.total,
      dailyCost: altDaily,
      status,
      crossDays,
      crossMonths: crossDays === null ? null : toMonths(crossDays),
    };
  }

  return {
    selectedModelId: selected.model.id,
    selectedModelName: selected.model.name,
    usage,
    period,
    dailyCost,
    monthlyCost,
    bodyPaybackDays,
    bodyPaybackMonths,
    bodyPaybackWithinHorizon: bodyPaybackMonths !== null && bodyPaybackMonths <= horizonMonths,
    alternative,
    horizonMonths,
  };
}

/** "5.5개월" (one decimal under 3 years) or "41개월" beyond. */
export function formatReversalMonths(months: number | null | undefined): string {
  if (months === null || months === undefined || !Number.isFinite(months)) return '—';
  if (months <= 0) return '0개월';
  if (months < REVERSAL_HORIZON_MONTHS) return `${months.toFixed(1)}개월`;
  return `${Math.round(months)}개월`;
}

/** "본체값 회수 5.5개월" / "본체값 회수 3년 내 없음 (약 41개월)" / "사용량 0 — 회수 없음". */
export function bodyPaybackPhrase(moment: ReversalMoment): string {
  if (moment.dailyCost <= 0 || moment.bodyPaybackMonths === null) return '사용량 0라 본체값 회수 없음';
  if (moment.bodyPaybackWithinHorizon) return `본체값 회수 ${formatReversalMonths(moment.bodyPaybackMonths)}`;
  return `본체값 회수 3년 밖 (약 ${formatReversalMonths(moment.bodyPaybackMonths)})`;
}

/** Short line for the alternative crossover. */
export function alternativePhrase(moment: ReversalMoment): string {
  const alt = moment.alternative;
  if (!alt) return '비교할 대안 없음';
  switch (alt.status) {
    case 'cross':
      return `${formatReversalMonths(alt.crossMonths)}째 ${alt.modelName}에 총액 역전`;
    case 'cross-beyond-3y':
      return `3년 내 ${alt.modelName} 역전 없음 (약 ${formatReversalMonths(alt.crossMonths)}째 예상)`;
    case 'selected-overtakes':
      return `${formatReversalMonths(alt.crossMonths)}째 ${withEulReul(alt.modelName)} 추월`;
    case 'selected-overtakes-beyond-3y':
      return `3년 내 ${alt.modelName} 추월 없음 (약 ${formatReversalMonths(alt.crossMonths)}째 예상)`;
    case 'already-cheaper':
      return `${withIga(alt.modelName)} 처음부터 더 저렴`;
    case 'no-crossover':
      return `${alt.modelName} 대비 3년 내 역전 없음`;
    default:
      return '비교할 대안 없음';
  }
}

export interface ReversalText {
  payback: string;
  alternative: string;
  /** "본체값 회수 5.5개월 · 1.8개월째 브라더 DCP-T536DW에 총액 역전" */
  line: string;
  /** Position 0–100 (%) of the body-payback marker on the 36-month timeline (null when beyond/no payback). */
  paybackPct: number | null;
  /** Position 0–100 (%) of the alternative crossover marker when it falls inside the horizon. */
  crossPct: number | null;
}

export function reversalText(moment: ReversalMoment): ReversalText {
  const payback = bodyPaybackPhrase(moment);
  const alternative = alternativePhrase(moment);
  const alt = moment.alternative;
  const crossInside =
    alt &&
    alt.crossMonths !== null &&
    alt.crossMonths > 0 &&
    alt.crossMonths <= moment.horizonMonths &&
    (alt.status === 'cross' || alt.status === 'selected-overtakes')
      ? alt.crossMonths
      : null;
  const clampPct = (months: number) => Math.max(0, Math.min(100, (months / moment.horizonMonths) * 100));
  return {
    payback,
    alternative,
    line: `${payback} · ${alternative}`,
    paybackPct:
      moment.bodyPaybackMonths !== null && moment.bodyPaybackWithinHorizon ? clampPct(moment.bodyPaybackMonths) : null,
    crossPct: crossInside === null ? null : clampPct(crossInside),
  };
}
