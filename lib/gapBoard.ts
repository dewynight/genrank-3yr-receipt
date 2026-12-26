import 'server-only';

import { computeBep, type BepResult } from './bep';
import { periodLabel, quoteModel } from './calc';
import { CATEGORY_CONFIGS } from './categories';
import { HORIZON_YEARS, getConsumablesCategory } from './consumables';
import { getRankingsSummary } from './data';
import { addDays, editionWeekLabel, kstTodayIso } from './dates';
import { buildGapBoard, computeGapForCategory, type GapBoard, type GapCategorySummary } from './gapIndex';
import { computeReversal, type ReversalMoment } from './reversal';
import { resolveUsage } from './ui-state';

export interface GapBoardRankRow {
  slug: string;
  name: string;
  rank: number;
  previousRank: number | null;
}

export interface GapBoardCategoryData {
  key: string;
  label: string;
  shortLabel: string;
  summary: GapCategorySummary;
  /** BEP at the category's default usage (all models, i.e. the default filter). */
  bep: BepResult;
  defaultUsageLabel: string;
  /** 역전 시점 for the category's GenRank #1 model at default usage (null when #1 is not a measured model). */
  reversal: ReversalMoment | null;
  /** Weekly rank movement source for this category (same order as the rankings API response). */
  rankings: GapBoardRankRow[];
  weekStart: string;
  weekLabel: string;
  previousWeek: string | null;
  previousWeekLabel: string | null;
  nextWeekStart: string | null;
  source: 'api' | 'snapshot';
}

export interface GapBoardData {
  categories: GapBoardCategoryData[];
  board: GapBoard;
  weekLabel: string;
  generatedAt: string;
  todayIso: string;
}

/**
 * Single source for the weekly AI 착각 지수 board — used by the home page and GET /api/gap-index.
 * Every number comes from computeGapForCategory(): GenRank API v2 rankings (rank · score, with the
 * same-week snapshot fallback) joined with official-mall price quotes.
 */
export async function loadGapBoard(): Promise<GapBoardData> {
  const todayIso = kstTodayIso();
  const pairs = await Promise.all(
    CATEGORY_CONFIGS.map(async (config): Promise<GapBoardCategoryData | null> => {
      const category = getConsumablesCategory(config.key);
      const rankings = await getRankingsSummary(config.key);
      if (!category || !rankings) return null;
      const period = category.usagePeriod ?? config.period;
      const usage = resolveUsage(category, null);
      const summary = computeGapForCategory({
        config,
        category,
        rankings: rankings.rankings,
        usage,
        period,
        years: HORIZON_YEARS,
        meta: {
          weekLabel: rankings.weekLabel,
          weekStart: rankings.weekStart,
          previousWeek: rankings.previousWeek,
          source: rankings.source,
          partialDegraded: false,
          fetchedAt: rankings.fetchedAt,
          nextRefreshAt: rankings.nextRefreshAt,
        },
      });
      const quotes = category.models.map((m) => quoteModel(m, usage, period, HORIZON_YEARS));
      const bep = computeBep({ quotes, usage, period, todayIso, horizonDays: HORIZON_YEARS * 365 });
      const reversal = computeReversal(quotes, summary.aiTopRow?.modelId ?? null, usage, period, HORIZON_YEARS);
      return {
        key: config.key,
        label: config.fullLabel,
        shortLabel: config.tabLabel,
        summary,
        bep,
        defaultUsageLabel: `${periodLabel(period)} ${usage}${category.usageUnit ?? ''}`,
        reversal,
        rankings: rankings.rankings.map((r) => ({
          slug: r.slug,
          name: r.name,
          rank: r.rank,
          previousRank: r.previousRank ?? null,
        })),
        weekStart: rankings.weekStart,
        weekLabel: rankings.weekLabel,
        previousWeek: rankings.previousWeek,
        previousWeekLabel: rankings.previousWeek ? editionWeekLabel(rankings.previousWeek) : null,
        nextWeekStart: rankings.weekStart ? addDays(rankings.weekStart, 7) : null,
        source: rankings.source,
      };
    }),
  );
  const categories = pairs.filter((v): v is GapBoardCategoryData => v !== null);
  const board = buildGapBoard(categories.map((c) => c.summary));
  return {
    categories,
    board,
    weekLabel: categories[0]?.weekLabel ?? '—',
    generatedAt: new Date().toISOString(),
    todayIso,
  };
}
