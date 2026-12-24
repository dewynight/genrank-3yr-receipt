import consumablesJson from '@/data/consumables.json';

import { DEFAULT_CATEGORY_KEY, getCategoryConfig } from './categories';
import type {
  ConsumableModel,
  ConsumablesCategory,
  ConsumablesFile,
  UsagePeriod,
} from './types';

/**
 * Curated official-mall prices and consumable yields for the 6 categories.
 * Source file: data/consumables.json (same schema as downloads/genrank-3yr-receipt/data/consumables.json).
 * When the file still carries `placeholder: true`, every quote is flagged "예시 / 검증 대기".
 */
export const CONSUMABLES = consumablesJson as unknown as ConsumablesFile;

export const HORIZON_YEARS = CONSUMABLES.horizonYears || 3;

export function isPlaceholderData(): boolean {
  return CONSUMABLES.placeholder === true;
}

function inferPeriod(category: ConsumablesCategory, fallback: UsagePeriod): UsagePeriod {
  if (category.usagePeriod === 'day' || category.usagePeriod === 'month' || category.usagePeriod === 'year') {
    return category.usagePeriod;
  }
  const label = category.usageLabel ?? '';
  if (/(하루|매일|1일|일평균)/.test(label)) return 'day';
  if (/월|한 달/.test(label)) return 'month';
  if (/년|연간/.test(label)) return 'year';
  return fallback;
}

export function normalizeCategory(category: ConsumablesCategory): ConsumablesCategory {
  const config = getCategoryConfig(category.categoryKey);
  const fallbackPeriod: UsagePeriod = config?.period ?? 'month';
  const period = inferPeriod(category, fallbackPeriod);
  const min = Number.isFinite(category.usageMin) ? category.usageMin : 1;
  const max = Number.isFinite(category.usageMax) && category.usageMax > min ? category.usageMax : min + 10;
  const def = Number.isFinite(category.defaultUsage)
    ? Math.min(Math.max(category.defaultUsage, min), max)
    : min;
  return {
    ...category,
    usagePeriod: period,
    defaultUsage: def,
    usageMin: min,
    usageMax: max,
    usageStep: Number.isFinite(category.usageStep) && (category.usageStep ?? 0) > 0 ? category.usageStep : null,
    models: (category.models ?? []).map((m) => ({
      ...m,
      verified: m.verified === true,
      unitPrice: typeof m.unitPrice === 'number' ? m.unitPrice : null,
      consumablePrice: typeof m.consumablePrice === 'number' ? m.consumablePrice : null,
      consumableYield: typeof m.consumableYield === 'number' && m.consumableYield > 0 ? m.consumableYield : null,
    })),
  };
}

export function getConsumablesCategory(key: string): ConsumablesCategory | null {
  const found = CONSUMABLES.categories.find((c) => c.categoryKey === key);
  if (found) return normalizeCategory(found);
  // Every configured category still renders its GenRank data even when no price data is curated yet.
  if (getCategoryConfig(key)) {
    return {
      categoryKey: key,
      label: getCategoryConfig(key)?.fullLabel ?? key,
      usageLabel: getCategoryConfig(key)?.period === 'month' ? '월 사용량' : '하루 사용량',
      usageUnit: null,
      usagePeriod: getCategoryConfig(key)?.period ?? 'month',
      defaultUsage: 1,
      usageMin: 1,
      usageMax: 10,
      usageStep: null,
      note: null,
      models: [],
    };
  }
  return null;
}

export function getConsumablesModel(
  categoryKey: string,
  modelId: string,
): { category: ConsumablesCategory; model: ConsumableModel } | null {
  const category = getConsumablesCategory(categoryKey);
  if (!category) return null;
  const model = category.models.find((m) => m.id === modelId);
  if (!model) return null;
  return { category, model };
}

export function defaultCategoryKey(): string {
  const first = CONSUMABLES.categories[0]?.categoryKey;
  return first ?? DEFAULT_CATEGORY_KEY;
}

export function allConsumableCategoryKeys(): string[] {
  const keys = CONSUMABLES.categories.map((c) => c.categoryKey);
  return keys.length > 0 ? keys : [DEFAULT_CATEGORY_KEY];
}
