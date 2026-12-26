import 'server-only';

import { quoteModel, type ModelQuote } from './calc';
import { getCategoryConfig, type CategoryConfig } from './categories';
import { HORIZON_YEARS, getConsumablesCategory } from './consumables';
import { findRankingForModel } from './match';
import { computeReversal, reversalText } from './reversal';
import { SNAPSHOT, findSnapshotBrand } from './snapshot';
import { genrankCategoryUrl, genrankEntityUrl, genrankQuestionUrl, genrankWeekUrl } from './urls';

/**
 * Static data for a dedicated GenRank question page (/q/[slug]).
 *
 * Source: the 2026-52주 public-page snapshot (data/genrank-snapshot.json — 43 questions across the
 * 6 categories, captured 2026-12-24 from genrank.com/ko-kr/c/<key>) joined with the measured
 * consumables prices (data/consumables.json). Every number here is real data from those two files;
 * nothing is fetched from the API at build time, so all 43 pages are fully static SSR HTML.
 */

export interface QuestionTopRow {
  rank: number;
  slug: string;
  name: string;
  genrankUrl: string;
  entityRank: number | null;
  entityScore: number | null;
  hasBrandPage: boolean;
  modelId: string | null;
  modelName: string | null;
  modelTotal: number | null;
  modelRatio: number | null;
  reversalLine: string | null;
}

export interface QuestionModelRow {
  modelId: string;
  modelName: string;
  type: string | null;
  total: number;
  ratio: number;
  bodyPrice: number;
  consumableTotal: number;
  genrankRank: number | null;
  genrankScore: number | null;
  genrankUrl: string | null;
  /** Rank of this model in the question's top 3 (null when it is not one of them). */
  questionTopRank: number | null;
  reversalLine: string;
}

export interface QuestionSibling {
  slug: string;
  text: string;
  score: number | null;
  isValue: boolean;
}

export interface QuestionPageData {
  slug: string;
  text: string;
  categoryKey: string;
  config: CategoryConfig;
  categoryName: string;
  totalBrands: number;
  questionScore: number | null;
  brands: number | null;
  weekLabel: string;
  weekStart: string;
  methodologyVersion: string;
  capturedAt: string;
  top: QuestionTopRow[];
  models: QuestionModelRow[];
  siblings: QuestionSibling[];
  questionUrl: string;
  categoryUrl: string;
  weekUrl: string;
  defaultUsage: number;
  usageLabel: string;
  usageUnit: string;
  top1ModelId: string | null;
}

export function listQuestionSlugs(): string[] {
  const out: string[] = [];
  for (const category of SNAPSHOT.categories) {
    for (const q of category.questions) out.push(q.slug);
  }
  return out;
}

export function getQuestionPageData(slug: string): QuestionPageData | null {
  for (const category of SNAPSHOT.categories) {
    const question = category.questions.find((q) => q.slug === slug);
    if (!question) continue;
    const config = getCategoryConfig(category.key);
    const consumables = getConsumablesCategory(category.key);
    if (!config || !consumables) return null;

    const period = consumables.usagePeriod ?? config.period;
    const usage = consumables.defaultUsage;
    const rankings = category.rankings.map((r) => ({ ...r, previousRank: null as number | null }));
    const rankBySlug = new Map(rankings.map((r) => [r.slug, r] as const));
    const quotes: ModelQuote[] = consumables.models.map((m) => quoteModel(m, usage, period, HORIZON_YEARS));

    const modelBySlug = new Map<string, ModelQuote>();
    for (const quote of quotes) {
      const match = findRankingForModel(quote.model, rankings);
      if (match && quote.valid) modelBySlug.set(match.slug, quote);
    }

    const top: QuestionTopRow[] = question.top.map((t) => {
      const quote = modelBySlug.get(t.slug) ?? null;
      const moment = quote ? computeReversal(quotes, quote.model.id, usage, period, HORIZON_YEARS) : null;
      const rankingRow = rankBySlug.get(t.slug) ?? null;
      const hasBrandPage = Boolean(findSnapshotBrand(t.slug) || rankingRow);
      return {
        rank: t.rank,
        slug: t.slug,
        name: t.name,
        genrankUrl: genrankEntityUrl(t.slug),
        entityRank: rankingRow?.rank ?? null,
        entityScore: rankingRow?.score ?? null,
        hasBrandPage,
        modelId: quote ? quote.model.id : null,
        modelName: quote ? quote.model.name : null,
        modelTotal: quote ? quote.total : null,
        modelRatio: quote ? quote.ratio : null,
        reversalLine: moment ? reversalText(moment).line : null,
      };
    });

    const topRankBySlug = new Map(question.top.map((t) => [t.slug, t.rank] as const));
    const models: QuestionModelRow[] = quotes
      .filter((q) => q.valid && Number.isFinite(q.total))
      .slice()
      .sort((a, b) => a.total - b.total)
      .map((q) => {
        const matched = findRankingForModel(q.model, rankings);
        const moment = computeReversal(quotes, q.model.id, usage, period, HORIZON_YEARS);
        return {
          modelId: q.model.id,
          modelName: q.model.name,
          type: q.model.type,
          total: q.total,
          ratio: q.ratio,
          bodyPrice: q.bodyPrice,
          consumableTotal: q.consumableTotal,
          genrankRank: matched?.rank ?? null,
          genrankScore: matched?.score ?? null,
          genrankUrl: matched ? genrankEntityUrl(matched.slug) : null,
          questionTopRank: matched ? (topRankBySlug.get(matched.slug) ?? null) : null,
          reversalLine: moment ? reversalText(moment).line : '',
        };
      });

    const siblings: QuestionSibling[] = category.questions.map((q) => ({
      slug: q.slug,
      text: q.text,
      score: q.score ?? null,
      isValue: q.slug === config.valueQuestionSlug,
    }));

    return {
      slug,
      text: question.text,
      categoryKey: category.key,
      config,
      categoryName: category.name,
      totalBrands: category.totalBrands,
      questionScore: question.score ?? null,
      brands: question.brands ?? null,
      weekLabel: `${SNAPSHOT.edition.week}주`,
      weekStart: SNAPSHOT.edition.weekStart,
      methodologyVersion: SNAPSHOT.edition.methodologyVersion,
      capturedAt: SNAPSHOT.capturedAt,
      top,
      models,
      siblings,
      questionUrl: genrankQuestionUrl(slug),
      categoryUrl: genrankCategoryUrl(category.key),
      weekUrl: genrankWeekUrl(SNAPSHOT.edition.weekStart, category.key),
      defaultUsage: usage,
      usageLabel: consumables.usageLabel,
      usageUnit: consumables.usageUnit ?? '',
      top1ModelId: top[0]?.modelId ?? null,
    };
  }
  return null;
}
