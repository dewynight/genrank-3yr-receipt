import { NextResponse } from 'next/server';

import { HORIZON_YEARS, getConsumablesCategory } from '@/lib/consumables';
import { getCategoryConfig } from '@/lib/categories';
import { getCategoryView } from '@/lib/data';
import { computeGapForCategory } from '@/lib/gapIndex';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(_request: Request, context: { params: Promise<{ key: string }> }) {
  const { key } = await context.params;
  const config = getCategoryConfig(key);
  if (!config) {
    return NextResponse.json(
      { error: 'unknown_category' },
      { status: 404, headers: { 'Cache-Control': 'no-store' } },
    );
  }
  const view = await getCategoryView(key);
  if (!view) {
    return NextResponse.json({ error: 'not_found' }, { status: 404, headers: { 'Cache-Control': 'no-store' } });
  }

  // v5 primary GenRank-API-dependent outputs (AI 착각 지수 · 점수당 3년 비용 · 추천 1위 대비 절감액)
  // at the category's default usage — the same engine the home board uses.
  const category = getConsumablesCategory(key);
  const gap = category
    ? computeGapForCategory({
        config,
        category,
        rankings: view.rankings,
        usage: category.defaultUsage,
        period: category.usagePeriod ?? config.period,
        years: HORIZON_YEARS,
        meta: {
          weekLabel: view.weekLabel,
          weekStart: view.weekStart,
          source: view.rankingsSource,
          partialDegraded: view.partialDegraded,
          fetchedAt: view.fetchedAt,
          nextRefreshAt: view.nextRefreshAt,
        },
      })
    : null;

  return NextResponse.json(
    {
      view,
      gap: gap
        ? {
            weekLabel: gap.meta.weekLabel,
            genrankUrl: gap.genrankUrl,
            aiGapIndex: gap.index,
            savingsVsAiTop: gap.savingsVsAiTop,
            savingsVsTopMatched: gap.savingsVsTopMatched,
            savingsBasis: gap.savingsBasis,
            bestCostPerScore: gap.bestCostPerScore,
            rows: gap.rows,
          }
        : null,
    },
    {
      headers: {
        'Cache-Control': 'public, max-age=0, s-maxage=3600, stale-while-revalidate=600',
        'X-Data-Source': 'GenRank.com',
      },
    },
  );
}
