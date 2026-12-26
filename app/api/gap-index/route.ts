import { NextResponse } from 'next/server';

import { HORIZON_YEARS } from '@/lib/consumables';
import { loadGapBoard } from '@/lib/gapBoard';
import type { GapModelRow } from '@/lib/gapIndex';
import { reversalText } from '@/lib/reversal';
import { genrankEntityUrl } from '@/lib/urls';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function serializeRow(row: GapModelRow) {
  return {
    modelId: row.modelId,
    modelName: row.modelName,
    modelType: row.modelType,
    matched: row.matched,
    genrankName: row.genrankName,
    genrankSlug: row.genrankSlug,
    genrankRank: row.genrankRank,
    genrankScore: row.genrankScore,
    previousRank: row.previousRank,
    rankDelta: row.rankDelta,
    genrankUrl: row.genrankUrl,
    costRank: row.costRank,
    costTotal: row.costTotal,
    gap: row.gap,
    gapIndex: row.gapIndex,
    costPerScore: row.costPerScore,
    isAlert: row.isAlert,
    isAiTopHeaviest: row.isAiTopHeaviest,
  };
}

/**
 * GET /api/gap-index — the weekly AI 착각 지수 (AI-Cost Gap Index) as JSON.
 *
 * Primary output fields (all require the GenRank.com API v2 ranking rank/score — they cannot be
 * derived from the price dataset alone):
 *   · gapIndex      AI 착각 지수 = min(100, |3년 유지비 순위 − GenRank 순위| ÷ (비교 모델 수 − 1) × 100)
 *   · costPerScore  AI 추천 점수당 3년 비용 = 3년 총액 ÷ GenRank 점수 (원/점)
 *   · savingsVsAiTop  추천 1위 대비 실측 최선 선택의 3년 절감액 (AI 1위가 실측 모델일 때만)
 */
export async function GET() {
  const data = await loadGapBoard();
  const body = {
    schema: 'genrank-3yr-receipt.ai-gap-index.v7',
    generatedAt: data.generatedAt,
    weekLabel: data.weekLabel,
    horizonYears: HORIZON_YEARS,
    attribution: 'Source: GenRank.com',
    sources: {
      rankings: 'GenRank.com API v2 category rankings (rank · score) — same-week public-page snapshot fallback',
      prices: 'Official-mall / Costco Korea published prices (data/consumables.json)',
    },
    formulas: {
      gap: '3년 유지비 순위 − GenRank 종합 순위 (양수 = AI 순위가 유지비 순위보다 높음)',
      gapIndex: 'min(100, |gap| ÷ (비교 모델 수 − 1) × 100); 카테고리 지수 = 매칭 모델 지수 평균(반올림)',
      costPerScore: '3년 총액 ÷ GenRank 종합 점수 (원/점, 낮을수록 효율적)',
      savingsVsAiTop: 'GenRank 종합 1위 모델의 3년 총액 − 3년 총액 최저 모델의 3년 총액 (AI 1위가 실측 모델일 때만, 아니면 null)',
      savingsVsTopMatched: 'GenRank 최상위 매칭 모델의 3년 총액 − 3년 총액 최저 모델의 3년 총액 (AI 1위가 실측 표본에 없을 때)',
      bodyPayback: '본체 가격 ÷ 하루 소모품비 (연속 사용량 기준) — 누적 소모품비가 본체값을 추월하는 시점(개월)',
      alternativeCrossover: '(대안 본체 − 선택 본체) ÷ (선택 하루 소모품비 − 대안 하루 소모품비) — 실측 3년 총액 최저 대안이 선택 모델을 추월하는 시점(개월)',
      weeklyMovement: 'rankings[].previous_rank − rank (양수 ▲ 상승); previous_rank가 null이면 첫 측정 기준선(비교 주차 없음)',
    },
    summary: {
      categories: data.categories.length,
      aiTopHeaviestCategories: data.board.aiTopHeaviestCategories,
      aiTopHeaviestCategoryCount: data.board.aiTopHeaviestCategories.length,
      savingsVsAiTopTotal: data.board.savingsVsAiTopTotal,
      savingsVsAiTopCategories: data.board.savingsVsAiTopCategories,
      savingsVsTopMatchedTotal: data.board.savingsVsTopMatchedTotal,
      aiTopMatchedCount: data.board.aiTopMatchedCount,
      totalMatched: data.board.totalMatched,
      totalValid: data.board.totalValid,
      sourceCounts: data.board.sourceCounts,
      latestFetchedAt: data.board.latestFetchedAt,
      latestNextRefreshAt: data.board.latestNextRefreshAt,
    },
    categories: data.categories.map(({ key, label, shortLabel, summary, bep, defaultUsageLabel, reversal, weekLabel, weekStart, previousWeek, previousWeekLabel, nextWeekStart }) => ({
      key,
      label,
      shortLabel,
      defaultUsageLabel,
      weekLabel: summary.meta.weekLabel,
      weekStart: summary.meta.weekStart,
      previousWeek: summary.meta.previousWeek ?? null,
      previousWeekLabel,
      nextWeekStart,
      source: summary.meta.source,
      fetchedAt: summary.meta.fetchedAt,
      nextRefreshAt: summary.meta.nextRefreshAt,
      genrankUrl: summary.genrankUrl,
      aiGapIndex: summary.index,
      validCount: summary.validCount,
      matchedCount: summary.matchedCount,
      unmatched: summary.unmatched,
      aiTop: summary.aiTop
        ? { ...summary.aiTop, url: genrankEntityUrl(summary.aiTop.slug) }
        : null,
      aiTopMatched: Boolean(summary.aiTopRow),
      aiTopRow: summary.aiTopRow ? serializeRow(summary.aiTopRow) : null,
      aiTopMeasured: summary.aiTopMeasured ? serializeRow(summary.aiTopMeasured) : null,
      cheapest: summary.cheapest ? serializeRow(summary.cheapest) : null,
      savingsVsAiTop: summary.savingsVsAiTop,
      savingsVsTopMatched: summary.savingsVsTopMatched,
      savingsBasis: summary.savingsBasis,
      bestCostPerScore: summary.bestCostPerScore ? serializeRow(summary.bestCostPerScore) : null,
      worstCostPerScore: summary.worstCostPerScore ? serializeRow(summary.worstCostPerScore) : null,
      rows: summary.rows.map(serializeRow),
      reversal: reversal
        ? {
            modelId: reversal.selectedModelId,
            modelName: reversal.selectedModelName,
            dailyCost: Math.round(reversal.dailyCost * 100) / 100,
            monthlyCost: Math.round(reversal.monthlyCost),
            bodyPaybackDays: reversal.bodyPaybackDays === null ? null : Math.round(reversal.bodyPaybackDays * 10) / 10,
            bodyPaybackMonths: reversal.bodyPaybackMonths === null ? null : Math.round(reversal.bodyPaybackMonths * 100) / 100,
            alternative:
              reversal.alternative === null
                ? null
                : {
                    modelId: reversal.alternative.modelId,
                    modelName: reversal.alternative.modelName,
                    status: reversal.alternative.status,
                    crossDays: reversal.alternative.crossDays === null ? null : Math.round(reversal.alternative.crossDays * 10) / 10,
                    crossMonths:
                      reversal.alternative.crossMonths === null ? null : Math.round(reversal.alternative.crossMonths * 100) / 100,
                  },
            line: reversalText(reversal).line,
          }
        : null,
      bep: {
        status: bep.status,
        crossDay: bep.crossDay,
        crossDate: bep.crossDate,
        cheap: bep.cheap ? { modelId: bep.cheap.modelId, modelName: bep.cheap.modelName } : null,
        expensive: bep.expensive ? { modelId: bep.expensive.modelId, modelName: bep.expensive.modelName } : null,
      },
    })),
    alerts: data.board.alerts.map((a) => ({
      categoryKey: a.categoryKey,
      categoryLabel: a.categoryLabel,
      shortLabel: a.shortLabel,
      modelId: a.modelId,
      modelName: a.modelName,
      genrankRank: a.genrankRank,
      genrankScore: a.genrankScore,
      costRank: a.costRank,
      validCount: a.validCount,
      costTotal: a.costTotal,
      gap: a.gap,
      gapIndex: a.gapIndex,
      costPerScore: a.costPerScore,
      genrankUrl: a.genrankUrl,
      weekLabel: a.weekLabel,
      source: a.source,
    })),
  };

  return NextResponse.json(body, {
    headers: {
      'Cache-Control': 'public, max-age=0, s-maxage=3600, stale-while-revalidate=600',
      'X-Data-Source': 'GenRank.com',
    },
  });
}
