/**
 * AI 착각 지수 (AI-Cost Gap Index) — a weekly index that pairs the live GenRank.com API v2
 * rankings (score/rank) with the measured 3-year total cost ranking of the same models.
 *
 * Formula (shown verbatim on the page):
 *   괴리(gap)        = 3년 유지비 순위 − GenRank 종합 순위   (양수: AI 순위가 유지비 순위보다 높음)
 *   AI 괴리 지수      = min(100, |괴리| ÷ (비교 모델 수 − 1) × 100)   (0 = 순위 일치, 100 = 최대 괴리)
 *   카테고리 지수     = 매칭된 모델의 AI 괴리 지수 평균 (반올림)
 *
 * Neutral, data-only wording is used everywhere: "AI 추천 순위 대비 유지비 순위 괴리", "3년 총액 기준".
 */
import { quoteModel, type ModelQuote } from './calc';
import type { CategoryConfig } from './categories';
import { findRankingForModel } from './match';
import type { ConsumablesCategory, UsagePeriod } from './types';

export interface GapRankingRow {
  slug: string;
  name: string;
  rank: number;
  score: number;
}

export interface GapSourceMeta {
  weekLabel: string;
  weekStart: string;
  source: 'api' | 'snapshot';
  partialDegraded: boolean;
  fetchedAt: string | null;
  nextRefreshAt: string | null;
}

export interface GapModelRow {
  modelId: string;
  modelName: string;
  modelType: string | null;
  /** GenRank 종합 순위 (API/스냅샷). null = 미매칭. */
  genrankRank: number | null;
  genrankScore: number | null;
  genrankSlug: string | null;
  genrankName: string | null;
  /** 3년 실측 유지비 순위 (1 = 가장 저렴). */
  costRank: number;
  costTotal: number;
  /** costRank − genrankRank. */
  gap: number | null;
  /** 0–100, capped. */
  gapIndex: number | null;
  matched: boolean;
  /** AI 종합 상위 3위인데 3년 유지비 순위가 2계단 이상 낮은(무거운) 모델. */
  isAlert: boolean;
  /** AI 종합 1위인데 3년 유지비가 가장 무거운 모델. */
  isAiTopHeaviest: boolean;
}

export interface GapCategorySummary {
  categoryKey: string;
  categoryLabel: string;
  shortLabel: string;
  meta: GapSourceMeta;
  validCount: number;
  matchedCount: number;
  unmatched: string[];
  /** Matched models' gap index average (0–100). null = no matched model. */
  index: number | null;
  rows: GapModelRow[];
  topAlert: GapModelRow | null;
  aiTopHeaviest: boolean;
}

export interface ComputeGapInput {
  config: Pick<CategoryConfig, 'key' | 'fullLabel' | 'tabLabel'>;
  category: ConsumablesCategory;
  rankings: GapRankingRow[];
  usage: number;
  period?: UsagePeriod;
  years?: number;
  meta: GapSourceMeta;
}

export function computeGapForCategory(input: ComputeGapInput): GapCategorySummary {
  const period = input.period ?? input.category.usagePeriod ?? 'month';
  const years = input.years ?? 3;
  const quotes: ModelQuote[] = input.category.models.map((m) => quoteModel(m, input.usage, period, years));
  const valid = quotes
    .filter((q) => q.valid && Number.isFinite(q.total))
    .slice()
    .sort((a, b) => a.total - b.total);
  const N = valid.length;

  const rows: GapModelRow[] = valid.map((q, i) => {
    const costRank = i + 1;
    const matched = findRankingForModel(q.model, input.rankings);
    if (!matched) {
      return {
        modelId: q.model.id,
        modelName: q.model.name,
        modelType: q.model.type,
        genrankRank: null,
        genrankScore: null,
        genrankSlug: null,
        genrankName: null,
        costRank,
        costTotal: q.total,
        gap: null,
        gapIndex: null,
        matched: false,
        isAlert: false,
        isAiTopHeaviest: false,
      };
    }
    const gap = costRank - matched.rank;
    const denom = Math.max(1, N - 1);
    const gapIndex = Math.round(Math.min(100, (Math.abs(gap) / denom) * 100));
    const isAlert = matched.rank <= 3 && gap >= 2;
    return {
      modelId: q.model.id,
      modelName: q.model.name,
      modelType: q.model.type,
      genrankRank: matched.rank,
      genrankScore: matched.score,
      genrankSlug: matched.slug,
      genrankName: matched.name,
      costRank,
      costTotal: q.total,
      gap,
      gapIndex,
      matched: true,
      isAlert,
      isAiTopHeaviest: matched.rank === 1 && costRank === N,
    };
  });

  const matchedRows = rows.filter((r) => r.matched && r.gapIndex !== null);
  const index =
    matchedRows.length > 0
      ? Math.round(matchedRows.reduce((sum, r) => sum + (r.gapIndex ?? 0), 0) / matchedRows.length)
      : null;
  const alerts = matchedRows.filter((r) => r.isAlert).sort((a, b) => (b.gap ?? 0) - (a.gap ?? 0));
  const unmatched = rows.filter((r) => !r.matched).map((r) => r.modelName);

  return {
    categoryKey: input.config.key,
    categoryLabel: input.config.fullLabel,
    shortLabel: input.config.tabLabel,
    meta: input.meta,
    validCount: N,
    matchedCount: matchedRows.length,
    unmatched,
    index,
    rows,
    topAlert: alerts[0] ?? null,
    aiTopHeaviest: rows.some((r) => r.isAiTopHeaviest),
  };
}

export interface GapBoardAlert extends GapModelRow {
  categoryKey: string;
  categoryLabel: string;
  shortLabel: string;
  weekLabel: string;
  source: 'api' | 'snapshot';
  /** Number of valid models in that category (for '최고액' / 'N종 중' wording). */
  validCount: number;
}

export interface GapBoard {
  alerts: GapBoardAlert[];
  /** Categories where AI's overall #1 is the most expensive 3-year total. */
  aiTopHeaviestCategories: string[];
  totalMatched: number;
  totalValid: number;
  sourceCounts: { api: number; snapshot: number };
  /** Most recent fetchedAt across API-backed categories. */
  latestFetchedAt: string | null;
  latestNextRefreshAt: string | null;
}

export function buildGapBoard(summaries: GapCategorySummary[]): GapBoard {
  const alerts: GapBoardAlert[] = [];
  for (const s of summaries) {
    for (const row of s.rows) {
      if (!row.isAlert) continue;
      alerts.push({
        ...row,
        categoryKey: s.categoryKey,
        categoryLabel: s.categoryLabel,
        shortLabel: s.shortLabel,
        weekLabel: s.meta.weekLabel,
        source: s.meta.source,
        validCount: s.validCount,
      });
    }
  }
  alerts.sort((a, b) => (b.gap ?? 0) - (a.gap ?? 0) || (b.gapIndex ?? 0) - (a.gapIndex ?? 0));

  const apiFetched = summaries
    .map((s) => (s.meta.source === 'api' ? s.meta.fetchedAt : null))
    .filter((v): v is string => Boolean(v))
    .sort();

  return {
    alerts,
    aiTopHeaviestCategories: summaries.filter((s) => s.aiTopHeaviest).map((s) => s.categoryKey),
    totalMatched: summaries.reduce((n, s) => n + s.matchedCount, 0),
    totalValid: summaries.reduce((n, s) => n + s.validCount, 0),
    sourceCounts: {
      api: summaries.filter((s) => s.meta.source === 'api').length,
      snapshot: summaries.filter((s) => s.meta.source === 'snapshot').length,
    },
    latestFetchedAt: apiFetched.length > 0 ? apiFetched[apiFetched.length - 1] : null,
    latestNextRefreshAt: summaries
      .map((s) => (s.meta.source === 'api' ? s.meta.nextRefreshAt : null))
      .filter((v): v is string => Boolean(v))
      .sort()
      .pop() ?? null,
  };
}

export function formatGapSigned(gap: number | null | undefined): string {
  if (gap === null || gap === undefined || !Number.isFinite(gap)) return '—';
  if (gap > 0) return `+${gap}`;
  if (gap < 0) return `−${Math.abs(gap)}`;
  return '0';
}
