import { quoteModel, clampUsage, parseUsageParam, snapUsage } from './calc';
import type { CategoryView } from './data';
import type { ConsumablesCategory, UsagePeriod } from './types';

export interface ShareBuildInput {
  configKey: string;
  modelId: string;
  usage: number;
  pathname: string;
}

export function buildReceiptQuery(catKey: string, modelId: string | null, usage: number, includeCat: boolean): string {
  const params = new URLSearchParams();
  if (includeCat) params.set('cat', catKey);
  if (modelId) params.set('model', modelId);
  params.set('usage', String(usage));
  return params.toString();
}

export function buildOgReceiptUrl(catKey: string, modelId: string | null, usage: number): string {
  const params = new URLSearchParams({ mode: 'receipt', cat: catKey });
  if (modelId) params.set('model', modelId);
  params.set('usage', String(usage));
  return `/api/og?${params.toString()}`;
}

/**
 * Default model for a category: the calculable model whose 3-year total is the largest multiple
 * of its body price ("본체의 X배" is the biggest). That makes the core finding of each category
 * — 본체값만 보면 안 보이는 소모품 비용 — visible on the very first receipt.
 * Models without verified prices (e.g. 소모품 가격 미확인) are never picked.
 */
export function pickDefaultModelId(
  category: ConsumablesCategory,
  _view?: CategoryView | null,
  _matches?: Record<string, string>,
): string | null {
  const period = category.usagePeriod ?? 'month';
  const quotes = category.models.map((m) => quoteModel(m, category.defaultUsage, period));
  const valid = quotes.filter((q) => q.valid && Number.isFinite(q.ratio));
  if (valid.length > 0) {
    return valid.slice().sort((a, b) => b.ratio - a.ratio || a.total - b.total)[0].model.id;
  }
  const calculable = quotes.filter((q) => q.valid).map((q) => q.model.id);
  return calculable[0] ?? category.models[0]?.id ?? null;
}

export function resolveModelId(
  category: ConsumablesCategory,
  view: CategoryView | null,
  matches: Record<string, string>,
  requested: string | null | undefined,
): string | null {
  if (requested) {
    const found = category.models.find((m) => m.id === requested);
    if (found) {
      const q = quoteModel(found, 1, category.usagePeriod ?? 'month');
      if (q.valid || category.models.every((m) => !quoteModel(m, 1, category.usagePeriod ?? 'month').valid)) {
        return found.id;
      }
    }
  }
  return pickDefaultModelId(category, view, matches);
}

export function resolveUsage(
  category: Pick<ConsumablesCategory, 'usageMin' | 'usageMax' | 'defaultUsage'> & { usageStep?: number | null },
  requested: string | number | null | undefined,
): number {
  if (requested === null || requested === undefined || requested === '') {
    return snapUsage(category, category.defaultUsage);
  }
  const raw = typeof requested === 'number' ? String(requested) : requested;
  const parsed = parseUsageParam(raw, category);
  return parsed === null ? snapUsage(category, category.defaultUsage) : parsed;
}

export function usagePresets(
  category: Pick<ConsumablesCategory, 'usageMin' | 'usageMax' | 'defaultUsage'> & { usageStep?: number | null },
): number[] {
  const { usageMin: min, usageMax: max, defaultUsage: def } = category;
  const step = category.usageStep && category.usageStep > 0 ? category.usageStep : 1;
  const snap = (v: number) => snapUsage({ usageMin: min, usageMax: max, usageStep: step }, v);
  const gridCount = Math.round((max - min) / step) + 1;
  // Small ranges (e.g. vacuum 1–4회/일) show every step as a preset.
  if (gridCount <= 5) {
    return Array.from({ length: gridCount }, (_, i) => min + i * step);
  }
  const mid = snap((def + max) / 2);
  const set = new Set<number>([min, snap(def), mid, max]);
  return Array.from(set)
    .filter((v) => v >= min && v <= max)
    .sort((a, b) => a - b);
}

export function periodWord(period: UsagePeriod): string {
  return period === 'day' ? '하루' : period === 'month' ? '월' : '연';
}
