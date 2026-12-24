import type { ConsumableModel, ConsumablesCategory, UsagePeriod } from './types';

export const DEFAULT_HORIZON_YEARS = 3;

export function periodsPerYear(period: UsagePeriod): number {
  switch (period) {
    case 'day':
      return 365;
    case 'month':
      return 12;
    case 'year':
    default:
      return 1;
  }
}

export function periodLabel(period: UsagePeriod): string {
  switch (period) {
    case 'day':
      return '하루';
    case 'month':
      return '월';
    case 'year':
    default:
      return '연';
  }
}

export interface ModelQuote {
  model: ConsumableModel;
  valid: boolean;
  invalidReason: string | null;
  /** Usage per year in the category's usage unit (e.g. 1,200장/년). */
  annualUsage: number;
  /** Total consumable purchases needed over the horizon. */
  totalUnits: number;
  /** Purchases in year 1, 2, 3 … (cumulative rounding, so they add up to totalUnits). */
  yearlyUnits: number[];
  yearlyConsumable: number[];
  /** Body + consumable for each year (year 1 includes the body). */
  yearlyTotal: number[];
  consumableTotal: number;
  bodyPrice: number;
  total: number;
  /** total / bodyPrice */
  ratio: number;
  /** consumableTotal / total */
  consumableShare: number;
}

/** Guard against floating-point overshoot (e.g. 3600 / 1200 = 3.0000000000000004). */
function ceilUnits(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.ceil(value - 1e-9);
}

export function quoteModel(
  model: ConsumableModel,
  usage: number,
  period: UsagePeriod,
  years: number = DEFAULT_HORIZON_YEARS,
): ModelQuote {
  const perYear = periodsPerYear(period);
  const safeUsage = Number.isFinite(usage) && usage > 0 ? usage : 0;
  const annualUsage = safeUsage * perYear;

  const bodyPrice = model.unitPrice;
  const consumablePrice = model.consumablePrice;
  const yieldAmount = model.consumableYield;

  let invalidReason: string | null = null;
  if (bodyPrice === null || !Number.isFinite(bodyPrice) || bodyPrice <= 0) {
    invalidReason = '본체 가격 미확인';
  } else if (consumablePrice === null || !Number.isFinite(consumablePrice) || consumablePrice < 0) {
    invalidReason = '소모품 가격 미확인';
  } else if (yieldAmount === null || !Number.isFinite(yieldAmount) || yieldAmount <= 0) {
    invalidReason = '소모품 수명 미확인';
  }

  if (invalidReason !== null || bodyPrice === null || consumablePrice === null || yieldAmount === null) {
    return {
      model,
      valid: false,
      invalidReason,
      annualUsage,
      totalUnits: 0,
      yearlyUnits: Array.from({ length: years }, () => 0),
      yearlyConsumable: Array.from({ length: years }, () => 0),
      yearlyTotal: Array.from({ length: years }, () => 0),
      consumableTotal: 0,
      bodyPrice: bodyPrice ?? 0,
      total: Number.POSITIVE_INFINITY,
      ratio: Number.NaN,
      consumableShare: Number.NaN,
    };
  }

  const cumulative = (n: number) => ceilUnits((annualUsage * n) / yieldAmount);
  const yearlyUnits: number[] = [];
  let prev = 0;
  for (let y = 1; y <= years; y += 1) {
    const c = cumulative(y);
    yearlyUnits.push(c - prev);
    prev = c;
  }
  const totalUnits = prev;
  const yearlyConsumable = yearlyUnits.map((u) => u * consumablePrice);
  const consumableTotal = totalUnits * consumablePrice;
  const total = bodyPrice + consumableTotal;
  const yearlyTotal = yearlyConsumable.map((c, i) => (i === 0 ? bodyPrice + c : c));
  const ratio = bodyPrice > 0 ? total / bodyPrice : Number.NaN;
  const consumableShare = total > 0 ? consumableTotal / total : Number.NaN;

  return {
    model,
    valid: true,
    invalidReason: null,
    annualUsage,
    totalUnits,
    yearlyUnits,
    yearlyConsumable,
    yearlyTotal,
    consumableTotal,
    bodyPrice,
    total,
    ratio,
    consumableShare,
  };
}

export interface CategoryQuotes {
  quotes: ModelQuote[];
  validQuotes: ModelQuote[];
  cheapest: ModelQuote | null;
  priciest: ModelQuote | null;
}

export function quoteCategory(
  category: ConsumablesCategory,
  usage: number,
  period: UsagePeriod = category.usagePeriod ?? 'month',
  years: number = DEFAULT_HORIZON_YEARS,
): CategoryQuotes {
  const quotes = category.models.map((m) => quoteModel(m, usage, period, years));
  const validQuotes = quotes
    .filter((q) => q.valid && Number.isFinite(q.total))
    .slice()
    .sort((a, b) => a.total - b.total);
  return {
    quotes,
    validQuotes,
    cheapest: validQuotes[0] ?? null,
    priciest: validQuotes[validQuotes.length - 1] ?? null,
  };
}

export function clampUsage(category: Pick<ConsumablesCategory, 'usageMin' | 'usageMax'>, usage: number): number {
  if (!Number.isFinite(usage)) return category.usageMin;
  return Math.min(Math.max(usage, category.usageMin), category.usageMax);
}

/** Snap a usage value onto the category's slider grid (min + k × step) so the URL and slider agree. */
export function snapUsage(
  category: Pick<ConsumablesCategory, 'usageMin' | 'usageMax'> & { usageStep?: number | null },
  value: number,
): number {
  const clamped = clampUsage(category, value);
  const step = category.usageStep && category.usageStep > 0 ? category.usageStep : null;
  if (!step) return Math.round(clamped);
  const snapped = category.usageMin + Math.round((clamped - category.usageMin) / step) * step;
  return Math.min(Math.max(snapped, category.usageMin), category.usageMax);
}

export function parseUsageParam(
  raw: string | null | undefined,
  category: Pick<ConsumablesCategory, 'usageMin' | 'usageMax'> & { usageStep?: number | null },
): number | null {
  if (!raw) return null;
  const n = Number(String(raw).replace(/,/g, '').trim());
  if (!Number.isFinite(n)) return null;
  return snapUsage(category, n);
}

/** Names like "9.4배" for the stamp; the receipt prints one decimal. */
export function stampLabel(quote: ModelQuote): string {
  if (!quote.valid || !Number.isFinite(quote.ratio)) return '계산 대기';
  return `본체의 ${quote.ratio.toFixed(1)}배`;
}
