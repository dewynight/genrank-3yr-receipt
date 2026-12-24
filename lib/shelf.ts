/**
 * 「내 가전 선반」 — client-side shelf of purchased appliances.
 *
 * Storage: localStorage (no server, no account). A shelf can be moved between browsers with the
 * serialized `?shelf=` token (base64url JSON stored in the URL, decoded on the client only).
 *
 * Cost model on the shelf (consistent with the .ics reminder):
 *  - The device is bought on `purchaseDate` and the first consumable is used first; a replacement
 *    purchase happens each time one full consumable yield has been consumed.
 *  - purchases by day d = floor(d × 하루 사용량 ÷ 1회 분량(yield))
 *  - The receipt's 3-year total uses ⌈연 사용량 × 3 ÷ yield⌉ (cumulative ceil). The two can differ
 *    by one purchase when the 3-year usage is not an exact multiple of the yield; the shelf shows
 *    its own formula and says so in the UI.
 */
import { clampUsage, periodsPerYear, quoteModel, snapUsage, type ModelQuote } from './calc';
import { CATEGORY_CONFIGS, getCategoryConfig } from './categories';
import { getConsumablesCategory } from './consumables';
import { addDays, diffDays, HORIZON_DAYS_3Y, isValidIsoDate, kstTodayIso } from './dates';
import type { ConsumableModel, ConsumablesCategory, UsagePeriod } from './types';

export const SHELF_STORAGE_KEY = 'genrank-3yr-shelf-v1';
export const SHELF_EVENT = 'genrank3yr-shelf-change';
export const SHELF_MAX_ITEMS = 24;

export interface ShelfItem {
  categoryKey: string;
  modelId: string;
  usage: number;
  /** YYYY-MM-DD (KST calendar date the user bought the appliance). */
  purchaseDate: string;
  /** ISO timestamp when the item was first added. */
  addedAt: string;
}

export interface ShelfInput {
  categoryKey: string;
  modelId: string;
  usage: number;
  purchaseDate: string;
}

export function shelfItemId(item: Pick<ShelfItem, 'categoryKey' | 'modelId'>): string {
  return `${item.categoryKey}::${item.modelId}`;
}

export function resolveCategoryModel(
  categoryKey: string,
  modelId: string,
): { category: ConsumablesCategory; model: ConsumableModel; period: UsagePeriod; unit: string } | null {
  if (!getCategoryConfig(categoryKey)) return null;
  const category = getConsumablesCategory(categoryKey);
  if (!category) return null;
  const model = category.models.find((m) => m.id === modelId);
  if (!model) return null;
  const config = getCategoryConfig(categoryKey);
  const period = category.usagePeriod ?? config?.period ?? 'month';
  return { category, model, period, unit: category.usageUnit ?? '' };
}

export function normalizeShelfInput(input: ShelfInput): ShelfInput | null {
  const resolved = resolveCategoryModel(input.categoryKey, input.modelId);
  if (!resolved) return null;
  const usage = snapUsage(resolved.category, clampUsage(resolved.category, Number(input.usage)));
  const purchaseDate = isValidIsoDate(input.purchaseDate) ? input.purchaseDate : kstTodayIso();
  return { categoryKey: input.categoryKey, modelId: input.modelId, usage, purchaseDate };
}

/* ---------------------------------- token codec ---------------------------------- */

function utf8ToBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
  const b64 = typeof btoa === 'function' ? btoa(binary) : '';
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToUtf8(token: string): string | null {
  try {
    const padded = token.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(token.length / 4) * 4, '=');
    const binary = typeof atob === 'function' ? atob(padded) : '';
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  } catch {
    return null;
  }
}

/**
 * Serialize the shelf into a short URL-safe token.
 * Compact tuple format: [[categoryIndex, modelId, usage, purchaseDate], …]
 */
export function encodeShelf(items: ShelfItem[]): string {
  const tuples = items.slice(0, SHELF_MAX_ITEMS).map((item) => [
    CATEGORY_CONFIGS.findIndex((c) => c.key === item.categoryKey),
    item.modelId,
    item.usage,
    item.purchaseDate,
  ]);
  return utf8ToBase64Url(JSON.stringify(tuples));
}

/** Parse a `?shelf=` token back into shelf items. Invalid entries are skipped, never guessed. */
export function decodeShelf(token: string | null | undefined): ShelfItem[] {
  if (!token) return [];
  const json = base64UrlToUtf8(token);
  if (!json) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  const nowIso = new Date().toISOString();
  const out: ShelfItem[] = [];
  const seen = new Set<string>();
  for (const entry of parsed) {
    if (!Array.isArray(entry) || entry.length < 4) continue;
    const catIndex = Number(entry[0]);
    const modelId = String(entry[1] ?? '');
    const usage = Number(entry[2]);
    const purchaseDate = String(entry[3] ?? '');
    const config = CATEGORY_CONFIGS[catIndex];
    if (!config) continue;
    const normalized = normalizeShelfInput({
      categoryKey: config.key,
      modelId,
      usage: Number.isFinite(usage) ? usage : 1,
      purchaseDate: isValidIsoDate(purchaseDate) ? purchaseDate : kstTodayIso(),
    });
    if (!normalized) continue;
    const id = shelfItemId(normalized);
    if (seen.has(id)) continue;
    seen.add(id);
    out.push({ ...normalized, addedAt: nowIso });
    if (out.length >= SHELF_MAX_ITEMS) break;
  }
  return out;
}

/* -------------------------------- localStorage io -------------------------------- */

export function readShelf(): ShelfItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(SHELF_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const out: ShelfItem[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const rec = item as Partial<ShelfItem>;
      const normalized = normalizeShelfInput({
        categoryKey: String(rec.categoryKey ?? ''),
        modelId: String(rec.modelId ?? ''),
        usage: Number(rec.usage),
        purchaseDate: String(rec.purchaseDate ?? ''),
      });
      if (!normalized) continue;
      out.push({ ...normalized, addedAt: typeof rec.addedAt === 'string' ? rec.addedAt : new Date().toISOString() });
    }
    return out;
  } catch {
    return [];
  }
}

/** Returns false when the browser storage is unavailable or full (e.g. private mode). */
export function writeShelf(items: ShelfItem[]): boolean {
  if (typeof window === 'undefined') return false;
  try {
    window.localStorage.setItem(SHELF_STORAGE_KEY, JSON.stringify(items.slice(0, SHELF_MAX_ITEMS)));
    window.dispatchEvent(new Event(SHELF_EVENT));
    return true;
  } catch {
    return false;
  }
}

export function upsertShelfItem(items: ShelfItem[], input: ShelfInput): ShelfItem[] {
  const normalized = normalizeShelfInput(input);
  if (!normalized) return items;
  const id = shelfItemId(normalized);
  const existing = items.find((i) => shelfItemId(i) === id);
  if (existing) {
    return items.map((i) =>
      shelfItemId(i) === id ? { ...i, usage: normalized.usage, purchaseDate: normalized.purchaseDate } : i,
    );
  }
  if (items.length >= SHELF_MAX_ITEMS) return items;
  return [...items, { ...normalized, addedAt: new Date().toISOString() }];
}

export function updateShelfItem(
  items: ShelfItem[],
  id: string,
  patch: Partial<Pick<ShelfItem, 'usage' | 'purchaseDate'>>,
): ShelfItem[] {
  return items.map((item) => {
    if (shelfItemId(item) !== id) return item;
    const normalized = normalizeShelfInput({
      categoryKey: item.categoryKey,
      modelId: item.modelId,
      usage: patch.usage ?? item.usage,
      purchaseDate: patch.purchaseDate ?? item.purchaseDate,
    });
    return normalized ? { ...item, usage: normalized.usage, purchaseDate: normalized.purchaseDate } : item;
  });
}

export function removeShelfItem(items: ShelfItem[], id: string): ShelfItem[] {
  return items.filter((item) => shelfItemId(item) !== id);
}

/** Merge an imported (shared) shelf into the local one. Returns the merged list and how many were new. */
export function mergeShelfItems(current: ShelfItem[], incoming: ShelfItem[]): { items: ShelfItem[]; added: number } {
  let items = current.slice();
  let added = 0;
  for (const inc of incoming) {
    const id = shelfItemId(inc);
    if (items.some((i) => shelfItemId(i) === id)) continue;
    if (items.length >= SHELF_MAX_ITEMS) break;
    items = [...items, inc];
    added += 1;
  }
  return { items, added };
}

/* ---------------------------------- shelf math ---------------------------------- */

export interface ShelfStatus {
  valid: boolean;
  reason: string | null;
  categoryKey: string;
  categoryLabel: string;
  tabLabel: string;
  modelId: string;
  modelName: string;
  model: ConsumableModel;
  usage: number;
  usageLabel: string;
  period: UsagePeriod;
  unit: string;
  quote: ModelQuote;
  /** Days since purchase (KST dates, ≥ 0). */
  daysElapsed: number;
  /** Usage per calendar day in the category's usage unit. */
  perDayUsage: number;
  /** Days one consumable purchase covers at this usage (float). */
  cycleDays: number;
  /** Whole consumable purchases completed by today. */
  completedPurchases: number;
  /** Cumulative consumable spend up to today (completed purchases × consumable price). */
  spentToDate: number;
  nextReplacementDate: string;
  /** Days from today to the next replacement (0 = today). */
  nextReplacementInDays: number;
  /** Purchase date + 3 years (1,095 days), matching the receipt's 3-year horizon. */
  expiryDate: string;
  daysLeftIn3y: number;
  expired: boolean;
  /** Replacements that fall inside the 3-year window at this usage. */
  replacementsIn3y: number;
}

export function computeShelfStatus(item: ShelfItem, todayIso: string): ShelfStatus | null {
  const resolved = resolveCategoryModel(item.categoryKey, item.modelId);
  if (!resolved) return null;
  const { category, model, period, unit } = resolved;
  const config = getCategoryConfig(item.categoryKey);
  const usage = snapUsage(category, clampUsage(category, item.usage));
  const quote = quoteModel(model, usage, period);
  const daysElapsed = Math.max(0, diffDays(item.purchaseDate, todayIso));
  const perDayUsage = (usage * periodsPerYear(period)) / 365;
  const yieldAmount = model.consumableYield;
  const price = model.consumablePrice;
  const cycleDays = yieldAmount && yieldAmount > 0 && perDayUsage > 0 ? yieldAmount / perDayUsage : Number.POSITIVE_INFINITY;
  const valid = quote.valid && Number.isFinite(cycleDays) && cycleDays > 0;
  const completedPurchases = valid ? Math.floor((daysElapsed * perDayUsage) / (yieldAmount as number) + 1e-9) : 0;
  const spentToDate = valid && price !== null ? completedPurchases * price : 0;
  const nextCycleIndex = completedPurchases + 1;
  const nextOffset = valid ? Math.ceil(nextCycleIndex * cycleDays - 1e-9) : 0;
  const nextReplacementDate = valid ? addDays(item.purchaseDate, nextOffset) : item.purchaseDate;
  const nextReplacementInDays = valid ? Math.max(0, diffDays(todayIso, nextReplacementDate)) : 0;
  const expiryDate = addDays(item.purchaseDate, HORIZON_DAYS_3Y);
  const daysLeftIn3y = Math.max(0, diffDays(todayIso, expiryDate));
  const replacementsIn3y = valid ? Math.floor((HORIZON_DAYS_3Y + 1e-9) / cycleDays) : 0;

  return {
    valid,
    reason: valid ? null : (quote.invalidReason ?? '가격·수명 확인 필요'),
    categoryKey: item.categoryKey,
    categoryLabel: category.label,
    tabLabel: config?.tabLabel ?? category.label,
    modelId: model.id,
    modelName: model.name,
    model,
    usage,
    usageLabel: category.usageLabel,
    period,
    unit,
    quote,
    daysElapsed,
    perDayUsage,
    cycleDays,
    completedPurchases,
    spentToDate,
    nextReplacementDate,
    nextReplacementInDays,
    expiryDate,
    daysLeftIn3y,
    expired: daysLeftIn3y <= 0,
    replacementsIn3y,
  };
}

export interface ShelfPreset {
  categoryKey: string;
  modelId: string;
  usage: number;
  label: string;
}

/** One-click examples for the empty shelf (models with verified prices). */
export const SHELF_PRESETS: ShelfPreset[] = [
  {
    categoryKey: 'products-electronics-printers',
    modelId: 'epson-ecotank-l3256',
    usage: 100,
    label: '프린터 · 엡손 에코탱크 L3256',
  },
  {
    categoryKey: 'products-home-coffee-machines',
    modelId: 'nespresso-essenza-mini',
    usage: 2,
    label: '커피머신 · 네스프레소 에센자 미니 C30',
  },
  {
    categoryKey: 'products-home-water-purifiers',
    modelId: 'brita-marella-cool-24l',
    usage: 5,
    label: '정수기 · 브리타 마렐라 쿨 2.4L',
  },
  {
    categoryKey: 'products-home-air',
    modelId: 'lg-puricare-360-hit-as156hwwc',
    usage: 12,
    label: '공기청정기 · LG 퓨리케어 360 Hit',
  },
  {
    categoryKey: 'products-home-vacuums',
    modelId: 'lg-cordzero-a5-as520wa',
    usage: 1,
    label: '청소기 · LG 코드제로 A5',
  },
  {
    categoryKey: 'products-beauty-oral',
    modelId: 'philips-sonicare-hx4047-43',
    usage: 2,
    label: '구강케어 · 필립스 소닉케어 2팩',
  },
];
