/**
 * 손익분기 역전일 (BEP Crossover Day).
 *
 * Within one category (and within the currently visible filter — e.g. the printer "문서용만" toggle),
 * find the pair of "싼 본체" vs "비싼 본체" where the pricier body has the lower daily consumable
 * cost. Their cumulative cost is linear on a continuous (사용량 비례) basis:
 *
 *   누적 총액(d) = 본체 가격 + 하루 소모품비 × d
 *   하루 소모품비 = 연 사용량 ÷ 소모품 1회 분량(yield) × 소모품 단가 ÷ 365
 *   역전일 = (비싼 본체 − 싼 본체) ÷ (싼 본체의 하루 소모품비 − 비싼 본체의 하루 소모품비)
 *
 * If the crossover is beyond the 3-year (1,095일) horizon it is reported honestly as "3년 내 역전 없음".
 */
import { periodsPerYear, type ModelQuote } from './calc';
import { addDays } from './dates';

export const BEP_HORIZON_DAYS = 3 * 365;

export interface BepModel {
  modelId: string;
  modelName: string;
  modelType: string | null;
  brand: string;
  bodyPrice: number;
  /** Won per calendar day at the current usage. */
  dailyCost: number;
  total3y: number;
  /** Consumable purchases over the horizon rounded up (same basis as the receipt 3년 총액). */
  totalUnits: number;
  /** Continuous cumulative total at day d (본체 + 하루 소모품비 × d). */
  atDay: (day: number) => number;
}

export type BepStatus = 'cross' | 'no-cross-in-3y' | 'no-candidate' | 'insufficient';

export interface BepResult {
  status: BepStatus;
  cheap: BepModel | null;
  expensive: BepModel | null;
  bodyGap: number | null;
  dailyGap: number | null;
  /** Exact analytic crossover day (float). */
  exactDays: number | null;
  /** Rounded day label shown in the UI (≥ 1). */
  crossDay: number | null;
  /** Calendar date of the crossover given today as the purchase date. */
  crossDate: string | null;
  withinHorizon: boolean;
  horizonDays: number;
  candidateCount: number;
  consideredCount: number;
  /** true when the "문서용만" filter narrowed the visible set. */
  filtered: boolean;
}

export interface ComputeBepInput {
  /** Valid quotes of the currently visible models (doc-only filter already applied). */
  quotes: ModelQuote[];
  usage: number;
  period: 'day' | 'month' | 'year';
  /** Today's KST date (YYYY-MM-DD) — the assumed purchase date. */
  todayIso: string;
  horizonDays?: number;
  filtered?: boolean;
}

function toBepModel(quote: ModelQuote, usage: number, period: 'day' | 'month' | 'year'): BepModel | null {
  if (!quote.valid) return null;
  const { model } = quote;
  const price = model.consumablePrice;
  const yieldAmount = model.consumableYield;
  if (price === null || yieldAmount === null || yieldAmount <= 0) return null;
  const annualUsage = usage * periodsPerYear(period);
  const dailyCost = (annualUsage / yieldAmount) * price / 365;
  return {
    modelId: model.id,
    modelName: model.name,
    modelType: model.type,
    brand: model.brand,
    bodyPrice: quote.bodyPrice,
    dailyCost,
    total3y: quote.total,
    totalUnits: quote.totalUnits,
    atDay: (day: number) => quote.bodyPrice + dailyCost * day,
  };
}

export function computeBep(input: ComputeBepInput): BepResult {
  const horizonDays = input.horizonDays ?? BEP_HORIZON_DAYS;
  const filtered = input.filtered === true;
  const models = input.quotes
    .map((q) => toBepModel(q, input.usage, input.period))
    .filter((m): m is BepModel => m !== null);

  const base: BepResult = {
    status: 'insufficient',
    cheap: null,
    expensive: null,
    bodyGap: null,
    dailyGap: null,
    exactDays: null,
    crossDay: null,
    crossDate: null,
    withinHorizon: false,
    horizonDays,
    candidateCount: 0,
    consideredCount: models.length,
    filtered,
  };
  if (models.length < 2) return base;

  interface Candidate {
    cheap: BepModel;
    expensive: BepModel;
    bodyGap: number;
    dailyGap: number;
    exactDays: number;
  }
  const candidates: Candidate[] = [];
  for (const cheap of models) {
    for (const expensive of models) {
      if (expensive.bodyPrice <= cheap.bodyPrice) continue;
      if (expensive.dailyCost >= cheap.dailyCost) continue;
      const bodyGap = expensive.bodyPrice - cheap.bodyPrice;
      const dailyGap = cheap.dailyCost - expensive.dailyCost;
      const exactDays = bodyGap / dailyGap;
      if (!Number.isFinite(exactDays) || exactDays < 1) continue;
      candidates.push({ cheap, expensive, bodyGap, dailyGap, exactDays });
    }
  }

  const withResult = (status: BepStatus, c: Candidate): BepResult => {
    const crossDay = Math.max(1, Math.round(c.exactDays));
    return {
      ...base,
      status,
      cheap: c.cheap,
      expensive: c.expensive,
      bodyGap: c.bodyGap,
      dailyGap: c.dailyGap,
      exactDays: c.exactDays,
      crossDay,
      crossDate: addDays(input.todayIso, crossDay),
      withinHorizon: c.exactDays <= horizonDays,
      candidateCount: candidates.length,
    };
  };

  if (candidates.length === 0) {
    return { ...base, status: 'no-candidate' };
  }

  const within = candidates.filter((c) => c.exactDays <= horizonDays);
  if (within.length > 0) {
    // Most contrasting cheap vs expensive body pair that flips inside 3 years.
    within.sort((a, b) => b.bodyGap - a.bodyGap || a.exactDays - b.exactDays || a.cheap.modelName.localeCompare(b.cheap.modelName));
    return withResult('cross', within[0]);
  }

  // No crossover within 3 years: report the closest-to-crossing pair honestly.
  candidates.sort((a, b) => a.exactDays - b.exactDays || b.bodyGap - a.bodyGap);
  return withResult('no-cross-in-3y', candidates[0]);
}

/** Continuous cumulative totals for the inline SVG chart (day 0 → horizon). */
export function bepChartPoints(result: BepResult, samples = 24): {
  cheap: { day: number; total: number }[];
  expensive: { day: number; total: number }[];
} {
  const cheap: { day: number; total: number }[] = [];
  const expensive: { day: number; total: number }[] = [];
  if (!result.cheap || !result.expensive) return { cheap, expensive };
  const horizon = result.horizonDays;
  for (let i = 0; i <= samples; i += 1) {
    const day = (horizon * i) / samples;
    cheap.push({ day, total: result.cheap.atDay(day) });
    expensive.push({ day, total: result.expensive.atDay(day) });
  }
  return { cheap, expensive };
}
