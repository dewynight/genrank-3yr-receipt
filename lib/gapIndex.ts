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
import { genrankCategoryUrl, genrankEntityUrl } from './urls';

export interface GapRankingRow {
  slug: string;
  name: string;
  rank: number;
  score: number;
  /** Rank in the previous kept GenRank edition (rankings[].previous_rank). Null when new / not comparable. */
  previousRank?: number | null;
}

export interface GapSourceMeta {
  weekLabel: string;
  weekStart: string;
  /** week_start of the previous kept edition (API previous_week); null for the snapshot fallback. */
  previousWeek?: string | null;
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
  /** Previous kept edition's rank (API rankings[].previous_rank). null = new / not comparable / snapshot. */
  previousRank: number | null;
  /** previousRank − genrankRank (positive = ▲ moved up). null when previousRank is null. */
  rankDelta: number | null;
  /** 3년 실측 유지비 순위 (1 = 가장 저렴). */
  costRank: number;
  costTotal: number;
  /** costRank − genrankRank. */
  gap: number | null;
  /** 0–100, capped. */
  gapIndex: number | null;
  /**
   * AI 추천 점수당 3년 비용 = 3년 총액 ÷ GenRank 점수 (원/점, 낮을수록 효율적).
   * GenRank API 의 응답 score 없이는 산출되지 않는 1차 지표. 미매칭이면 null.
   */
  costPerScore: number | null;
  /** GenRank.com 원문 엔티티 페이지 URL (/ko-kr/e/<slug>). 미매칭이면 null. */
  genrankUrl: string | null;
  matched: boolean;
  /** AI 종합 상위 3위인데 3년 유지비 순위가 2계단 이상 낮은(무거운) 모델. */
  isAlert: boolean;
  /** AI 종합 1위인데 3년 유지비가 가장 무거운 모델. */
  isAiTopHeaviest: boolean;
}

export interface GapAiTop {
  slug: string;
  name: string;
  rank: number;
  score: number;
}

export interface GapCategorySummary {
  categoryKey: string;
  categoryLabel: string;
  shortLabel: string;
  meta: GapSourceMeta;
  /** GenRank.com 원문 카테고리 페이지 URL. */
  genrankUrl: string;
  validCount: number;
  matchedCount: number;
  unmatched: string[];
  /** Matched models' gap index average (0–100). null = no matched model. */
  index: number | null;
  rows: GapModelRow[];
  topAlert: GapModelRow | null;
  aiTopHeaviest: boolean;
  /** GenRank 종합 1위 (API/스냅샷, 실측 매칭 여부와 무관). */
  aiTop: GapAiTop | null;
  /** GenRank 종합 1위 엔티티가 실측 모델로 매칭된 경우 그 행. */
  aiTopRow: GapModelRow | null;
  /** GenRank 순위가 가장 높은 매칭 모델(실측 표본 안에서의 AI 최상위). */
  aiTopMeasured: GapModelRow | null;
  /** 3년 총액 최저(실측 최선 선택) 행. */
  cheapest: GapModelRow | null;
  /**
   * 추천 1위 대비 실측 최선 선택의 3년 절감액 = GenRank 종합 1위 모델의 3년 총액 − 3년 총액 최저.
   * GenRank 순위 1위 응답이 실측 모델로 매칭될 때만 산출된다(아니면 null — 지어내지 않음).
   */
  savingsVsAiTop: number | null;
  /** GenRank 최상위 매칭 모델 대비 3년 절감액 (AI 1위가 실측 대상이 아닐 때의 정직한 대체 지표). */
  savingsVsTopMatched: number | null;
  /** 'ai-first' = AI 1위가 실측 모델 / 'top-matched' = 매칭 모델 중 GenRank 최상위 기준. */
  savingsBasis: 'ai-first' | 'top-matched' | null;
  /** AI 점수당 3년 비용이 가장 낮은(효율 최고) 매칭 모델. */
  bestCostPerScore: GapModelRow | null;
  /** AI 점수당 3년 비용이 가장 높은(효율 최저) 매칭 모델. */
  worstCostPerScore: GapModelRow | null;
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
        previousRank: null,
        rankDelta: null,
        costRank,
        costTotal: q.total,
        gap: null,
        gapIndex: null,
        costPerScore: null,
        genrankUrl: null,
        matched: false,
        isAlert: false,
        isAiTopHeaviest: false,
      };
    }
    const gap = costRank - matched.rank;
    const previousRank = matched.previousRank ?? null;
    const rankDelta = previousRank === null ? null : previousRank - matched.rank;
    const denom = Math.max(1, N - 1);
    const gapIndex = Math.round(Math.min(100, (Math.abs(gap) / denom) * 100));
    const isAlert = matched.rank <= 3 && gap >= 2;
    // Primary GenRank-API-dependent metric: 3-year cost per GenRank score point.
    const costPerScore =
      typeof matched.score === 'number' && Number.isFinite(matched.score) && matched.score > 0
        ? Math.round(q.total / matched.score)
        : null;
    return {
      modelId: q.model.id,
      modelName: q.model.name,
      modelType: q.model.type,
      genrankRank: matched.rank,
      genrankScore: matched.score,
      genrankSlug: matched.slug,
      genrankName: matched.name,
      previousRank,
      rankDelta,
      costRank,
      costTotal: q.total,
      gap,
      gapIndex,
      costPerScore,
      genrankUrl: genrankEntityUrl(matched.slug),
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

  // GenRank 종합 1위 (실측 매칭과 무관하게 API/스냅샷 응답의 rank 1).
  const topRanking = input.rankings.find((r) => r.rank === 1) ?? null;
  const aiTop: GapAiTop | null = topRanking
    ? { slug: topRanking.slug, name: topRanking.name, rank: topRanking.rank, score: topRanking.score }
    : null;
  const aiTopRow = matchedRows.find((r) => r.genrankRank === 1) ?? null;
  const aiTopMeasured = matchedRows.slice().sort((a, b) => (a.genrankRank ?? 999) - (b.genrankRank ?? 999))[0] ?? null;
  const cheapest = rows.find((r) => r.costRank === 1) ?? null;

  // 추천 1위 대비 실측 최선 선택의 3년 절감액 — AI 1위 모델의 3년 총액이 실측으로 확인될 때만.
  const savingsVsAiTop = aiTopRow && cheapest ? Math.max(0, aiTopRow.costTotal - cheapest.costTotal) : null;
  const savingsVsTopMatched =
    aiTopMeasured && cheapest ? Math.max(0, aiTopMeasured.costTotal - cheapest.costTotal) : null;
  const savingsBasis: GapCategorySummary['savingsBasis'] = aiTopRow
    ? 'ai-first'
    : aiTopMeasured
      ? 'top-matched'
      : null;

  const withScore = matchedRows.filter((r) => r.costPerScore !== null);
  const sortedByCostPerScore = withScore
    .slice()
    .sort((a, b) => (a.costPerScore ?? Infinity) - (b.costPerScore ?? Infinity));
  const bestCostPerScore = sortedByCostPerScore[0] ?? null;
  const worstCostPerScore = sortedByCostPerScore[sortedByCostPerScore.length - 1] ?? null;

  return {
    categoryKey: input.config.key,
    categoryLabel: input.config.fullLabel,
    shortLabel: input.config.tabLabel,
    meta: input.meta,
    genrankUrl: genrankCategoryUrl(input.config.key),
    validCount: N,
    matchedCount: matchedRows.length,
    unmatched,
    index,
    rows,
    topAlert: alerts[0] ?? null,
    aiTopHeaviest: rows.some((r) => r.isAiTopHeaviest),
    aiTop,
    aiTopRow,
    aiTopMeasured,
    cheapest,
    savingsVsAiTop,
    savingsVsTopMatched,
    savingsBasis,
    bestCostPerScore,
    worstCostPerScore,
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
  /** Sum of savingsVsAiTop across categories where the AI #1 model is measured. */
  savingsVsAiTopTotal: number;
  /** Categories where savingsVsAiTop is defined. */
  savingsVsAiTopCategories: string[];
  /** Sum of savingsVsTopMatched across the remaining categories (AI #1 not measured). */
  savingsVsTopMatchedTotal: number;
  /** Number of categories with a matched GenRank #1 model. */
  aiTopMatchedCount: number;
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
    savingsVsAiTopTotal: summaries.reduce((n, s) => n + (s.savingsVsAiTop ?? 0), 0),
    savingsVsAiTopCategories: summaries.filter((s) => s.savingsBasis === 'ai-first').map((s) => s.categoryKey),
    savingsVsTopMatchedTotal: summaries
      .filter((s) => s.savingsBasis === 'top-matched')
      .reduce((n, s) => n + (s.savingsVsTopMatched ?? 0), 0),
    aiTopMatchedCount: summaries.filter((s) => s.savingsBasis === 'ai-first').length,
  };
}

export function formatGapSigned(gap: number | null | undefined): string {
  if (gap === null || gap === undefined || !Number.isFinite(gap)) return '—';
  if (gap > 0) return `+${gap}`;
  if (gap < 0) return `−${Math.abs(gap)}`;
  return '0';
}

/** GenRank 점수(실수)를 최대 4자리까지 보여 — "3년 총액 ÷ 점수" 계산을 그대로 재현할 수 있게. */
export function formatScorePrecise(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const rounded = Number(value.toFixed(4));
  return rounded.toLocaleString('en-US', { maximumFractionDigits: 4 });
}

/** "22,646원/점" — AI 추천 점수당 3년 비용. */
export function formatWonPerScore(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return `${Math.round(value).toLocaleString('ko-KR')}원/점`;
}

/** ReceiptPaper 에 출력하는 AI 착각 지표 (GenRank API rank·score 의존 1차 출력). */
export interface GapReceiptMetricsData {
  matched: boolean;
  genrankRank: number | null;
  genrankScore: number | null;
  costRank: number | null;
  totalCount: number | null;
  gap: number | null;
  gapIndex: number | null;
  costPerScore: number | null;
  savings: number | null;
  savingsLabel: string | null;
  savingsNote: string | null;
  weekLabel: string | null;
}

export function receiptGapMetricsFor(summary: GapCategorySummary, modelId: string): GapReceiptMetricsData {
  const row = summary.rows.find((r) => r.modelId === modelId) ?? null;
  const matched = Boolean(row && row.matched);
  let savings: number | null = null;
  let savingsLabel: string | null = null;
  let savingsNote: string | null = null;
  const cheapest = summary.cheapest;
  const aiTopRow = summary.aiTopRow;
  const aiTopMeasured = summary.aiTopMeasured;
  if (summary.savingsBasis === 'ai-first' && summary.savingsVsAiTop !== null && aiTopRow && cheapest) {
    savings = summary.savingsVsAiTop;
    savingsLabel = 'AI 1위 대비 절감액';
    savingsNote = `AI 1위 ${aiTopRow.modelName} ${formatWonShort(aiTopRow.costTotal)} − 실측 최저 ${cheapest.modelName} ${formatWonShort(cheapest.costTotal)}`;
  } else if (summary.savingsBasis === 'top-matched' && summary.savingsVsTopMatched !== null && aiTopMeasured && cheapest) {
    savings = summary.savingsVsTopMatched;
    savingsLabel = '최상위 매칭 대비 절감액';
    savingsNote = `${aiTopMeasured.modelName} ${formatWonShort(aiTopMeasured.costTotal)} − 실측 최저 ${cheapest.modelName} ${formatWonShort(cheapest.costTotal)}${
      summary.aiTop ? ` (AI 1위 ${summary.aiTop.name}는 실측 표본 없음)` : ''
    }`;
  }
  return {
    matched,
    genrankRank: row?.genrankRank ?? null,
    genrankScore: row?.genrankScore ?? null,
    costRank: row?.costRank ?? null,
    totalCount: summary.validCount,
    gap: row?.gap ?? null,
    gapIndex: row?.gapIndex ?? null,
    costPerScore: row?.costPerScore ?? null,
    savings,
    savingsLabel,
    savingsNote,
    weekLabel: summary.meta.weekLabel,
  };
}

function formatWonShort(value: number): string {
  return `${value.toLocaleString('ko-KR')}원`;
}
