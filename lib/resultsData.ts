import 'server-only';

import { cache } from 'react';

import fallbackJson from '@/data/question-results.json';

import { HORIZON_YEARS, getConsumablesCategory } from './consumables';
import { quoteModel } from './calc';
import { curatedMatchesForCategory } from './data';
import { kstWeekStartIso } from './dates';
import { GenRankError, QUESTION_RESULTS_WEEKLY_REVALIDATE, getQuestionResults } from './genrank';
import { computeResultsFacts, type PhotoPrinterCompare, type ResultsFactBundle } from './resultsFacts';
import { listQuestionSlugs } from './questionPage';
import type { QuestionResultsResponse } from './types';

/**
 * v8 — live loader for the 5th GenRank API endpoint, GET /questions/results.
 *
 * - Calls the real API with the 43 question slugs and `language=ko` (1 request, 43 daily quota
 *   units). The call is cached per measurement week: `revalidate` is 7 days and the cache key
 *   carries the current KST week start, so a new GenRank week fetches fresh answers and the rest
 *   of the week makes no upstream call.
 * - If the API cannot answer (key missing, quota, cooldown, timeout, empty body) the bundled
 *   snapshot data/question-results.json (2026-12-27 week, captured 2026-12-28 from the same API)
 *   is counted with the exact same function and the page says so quietly.
 * - The key stays in the server environment only; this module is `server-only`.
 */
const FALLBACK_RESULTS = fallbackJson as unknown as QuestionResultsResponse;
export const FALLBACK_RESULTS_WEEK = '2026-12-27';

function buildPhotoPrinterCompare(): PhotoPrinterCompare | null {
  const category = getConsumablesCategory('products-electronics-printers');
  if (!category) return null;
  const period = category.usagePeriod ?? 'month';
  const usage = category.defaultUsage;
  const quotes = category.models.map((m) => quoteModel(m, usage, period, HORIZON_YEARS));
  const canon = quotes.find((q) => q.model.id === 'canon-selphy-cp1500');
  if (!canon || !canon.valid) return null;
  const best = quotes
    .filter((q) => q.valid && Number.isFinite(q.total) && q.model.id !== canon.model.id)
    .slice()
    .sort((a, b) => a.total - b.total || a.model.name.localeCompare(b.model.name))[0];
  if (!best) return null;
  const perPage = (q: typeof canon) => {
    const price = q.model.consumablePrice;
    const y = q.model.consumableYield;
    if (price === null || y === null || y <= 0) return 0;
    return price / y;
  };
  const aiTopPerPage = perPage(canon);
  const bestPerPage = perPage(best);
  const matches = curatedMatchesForCategory(category.categoryKey);
  return {
    aiTopName: canon.model.name,
    aiTopId: canon.model.id,
    aiTopPerPage: Math.round(aiTopPerPage * 10) / 10,
    aiTopTotal: canon.total,
    bestName: best.model.name,
    bestId: best.model.id,
    bestPerPage: Math.round(bestPerPage * 10) / 10,
    bestTotal: best.total,
    totalRatio: Math.round((canon.total / best.total) * 10) / 10,
    perPageRatio: bestPerPage > 0 ? Math.round((aiTopPerPage / bestPerPage) * 10) / 10 : 0,
    usageLabel: `월 ${usage}${category.usageUnit ?? ''}`,
    cartridgeName: canon.model.consumableName ?? '소모품',
    cartridgePriceWon: canon.model.consumablePrice ?? 0,
    aiTopRankSlug: matches[canon.model.id] ?? null,
    bestRankSlug: matches[best.model.id] ?? null,
  };
}

function snapshotNotice(error: unknown): string {
  if (error instanceof GenRankError) {
    if (error.code === 'RATE_LIMITED' || error.code === 'QUOTA_EXCEEDED') {
      return `GenRank API 답 원문 한도를 모두 사용해, 저장해 둔 ${FALLBACK_RESULTS_WEEK} 측정 원문으로 표시합니다.`;
    }
    if (error.code === 'API_KEY_MISSING' || error.code === 'UNAUTHORIZED' || error.code === 'FORBIDDEN') {
      return `서버의 GenRank API 키로 답 원문을 불러오지 못해, 저장해 둔 ${FALLBACK_RESULTS_WEEK} 측정 원문으로 표시합니다.`;
    }
  }
  return `GenRank API 답 원문에 일시적으로 연결하지 못해, 저장해 둔 ${FALLBACK_RESULTS_WEEK} 측정 원문으로 표시합니다.`;
}

async function loadResultsFactsRaw(): Promise<ResultsFactBundle> {
  const compare = buildPhotoPrinterCompare();
  const fallback = computeResultsFacts(FALLBACK_RESULTS);
  try {
    const result = await getQuestionResults(listQuestionSlugs(), {
      language: 'ko',
      revalidate: QUESTION_RESULTS_WEEKLY_REVALIDATE,
      cacheKeyExtra: `week:${kstWeekStartIso()}`,
    });
    const facts = computeResultsFacts(result.data);
    if (!facts.totals.answers) throw new Error('empty question results');
    return { ...facts, source: 'api', notice: null, fetchedAt: result.fetchedAt, compare };
  } catch (error) {
    return { ...fallback, source: 'snapshot', notice: snapshotNotice(error), fetchedAt: null, compare };
  }
}

/** One fact bundle per request, backed by the weekly-cached `/questions/results` fetch. */
export const loadResultsFacts = cache(loadResultsFactsRaw);
