import 'server-only';

import { cache } from 'react';

import {
  CONSUMABLES,
  HORIZON_YEARS,
  getConsumablesCategory,
  isPlaceholderData,
} from './consumables';
import { getCategoryConfig, type CategoryConfig } from './categories';
import {
  GenRankError,
  getCategoryQuestions,
  getCategoryRankings,
  getEntityOverview,
  getQuestionHistory,
  getCooldown,
} from './genrank';
import { editionWeekLabel } from './dates';
import { findRankingForModel, sameName } from './match';
import { SNAPSHOT, findSnapshotBrand, getSnapshotCategory } from './snapshot';
import { quoteModel, type ModelQuote } from './calc';
import type {
  CategoryRankingsResponse,
  ConsumablesCategory,
  EntityOverviewResponse,
  QuestionHistoryResponse,
  SnapshotCategory,
  SnapshotQuestion,
  UsagePeriod,
} from './types';

export interface RankingView {
  rank: number;
  id: string | null;
  slug: string;
  name: string;
  score: number;
  previousRank: number | null;
}

export interface QuestionTopView {
  rank: number;
  slug: string;
  name: string;
  live: boolean;
}

export interface QuestionView {
  slug: string;
  text: string;
  /** Search-demand score shown on the public category page (snapshot only). */
  score: number | null;
  brands: number | null;
  top: QuestionTopView[];
  topSource: 'api' | 'snapshot' | 'none';
  isValue: boolean;
}

export interface CategoryView {
  key: string;
  name: string;
  shortName: string;
  totalBrands: number;
  questionCount: number;
  weekStart: string;
  weekLabel: string;
  /** week_start of the previous kept edition (API previous_week); null for the snapshot fallback. */
  previousWeek: string | null;
  methodologyVersion: string;
  capturedAt: string;
  rankings: RankingView[];
  questions: QuestionView[];
  valueQuestionSlug: string;
  valueQuestion: QuestionView | null;
  overallTop: RankingView | null;
  valueTop: QuestionTopView | null;
  flipped: boolean;
  source: 'api' | 'snapshot';
  degraded: boolean;
  /** True when rankings are live but the questions or value-question history fell back to the snapshot. */
  partialDegraded: boolean;
  notice: string | null;
  /** 3-year total of the curated model behind each side of the flip card (default usage), when one exists. */
  overallQuote: FlipQuoteView | null;
  valueQuote: FlipQuoteView | null;
  overallQuoteReason: string | null;
  valueQuoteReason: string | null;
  /** Bigger ÷ smaller 3-year total across the two sides, when both are calculable. */
  flipTotalRatio: number | null;
  flipTotalDiff: number | null;
  flipCheaperSide: 'overall' | 'value' | null;
  /** Where the rankings came from (API v2 or the public-page snapshot). */
  rankingsSource: 'api' | 'snapshot';
  /** ISO time the API rankings response was actually fetched (null for snapshot fallback). */
  fetchedAt: string | null;
  /** fetchedAt + 1 hour — the next scheduled refresh (revalidate = 3600). */
  nextRefreshAt: string | null;
}

export interface FlipQuoteView {
  modelId: string;
  modelName: string;
  modelType: string | null;
  /** e.g. "엽서 1장=용지+잉크 기준" for photo printers, "문서 1장=잉크/토너만(종이값 제외) 기준" for the rest. */
  basisNote: string | null;
  total: number;
  ratio: number;
  /** True when the side's GenRank entity is brand-level and the curated model is the documented substitute. */
  substitute: boolean;
}

type FlipQuoteFields =
  | 'overallQuote'
  | 'valueQuote'
  | 'overallQuoteReason'
  | 'valueQuoteReason'
  | 'flipTotalRatio'
  | 'flipTotalDiff'
  | 'flipCheaperSide';

type CategoryViewBase = Omit<CategoryView, FlipQuoteFields>;

function flipBasisNote(categoryKey: string, type: string | null): string | null {
  if (categoryKey !== 'products-electronics-printers' || !type) return null;
  return type === '포토프린터' ? '엽서 1장=용지+잉크 기준' : '문서 1장=잉크/토너만(종이값 제외) 기준';
}

function resolveFlipSide(
  categoryKey: string,
  category: ConsumablesCategory,
  matches: Record<string, string>,
  side: { slug: string; name: string } | null,
): { quote: FlipQuoteView | null; reason: string | null } {
  if (!side) return { quote: null, reason: '질문 1위 데이터 없음' };
  let model = category.models.find((m) => matches[m.id] === side.slug) ?? null;
  let substitute = false;
  if (!model) {
    // Documented substitute (e.g. GenRank "브리타 마렐라XL" → curated "브리타 마렐라 쿨 2.4L" named in the model note).
    const byNote = category.models.find((m) => Boolean(m.note && side.name && m.note.includes(side.name))) ?? null;
    if (byNote) {
      model = byNote;
      substitute = true;
    }
  }
  if (!model) return { quote: null, reason: '공식 가격 실측 대상 모델 아님' };
  const quote = quoteModel(model, category.defaultUsage, category.usagePeriod ?? 'month', HORIZON_YEARS);
  if (!quote.valid) {
    return { quote: null, reason: `${quote.invalidReason ?? '가격 미확인'}으로 3년 계산 제외` };
  }
  return {
    quote: {
      modelId: model.id,
      modelName: model.name,
      modelType: model.type,
      basisNote: flipBasisNote(categoryKey, model.type),
      total: quote.total,
      ratio: quote.ratio,
      substitute,
    },
    reason: null,
  };
}

function withFlipQuotes(view: CategoryViewBase): CategoryView {
  const config = getCategoryConfig(view.key);
  const category = getConsumablesCategory(view.key);
  const empty: Pick<CategoryView, FlipQuoteFields> = {
    overallQuote: null,
    valueQuote: null,
    overallQuoteReason: null,
    valueQuoteReason: null,
    flipTotalRatio: null,
    flipTotalDiff: null,
    flipCheaperSide: null,
  };
  if (!config || !category) return { ...view, ...empty };
  const matches = curatedMatchesForCategory(view.key);
  const overall = resolveFlipSide(
    view.key,
    category,
    matches,
    view.overallTop ? { slug: view.overallTop.slug, name: view.overallTop.name } : null,
  );
  const value = resolveFlipSide(
    view.key,
    category,
    matches,
    view.valueTop ? { slug: view.valueTop.slug, name: view.valueTop.name } : null,
  );
  let flipTotalRatio: number | null = null;
  let flipTotalDiff: number | null = null;
  let flipCheaperSide: 'overall' | 'value' | null = null;
  if (overall.quote && value.quote) {
    const a = overall.quote.total;
    const b = value.quote.total;
    const hi = Math.max(a, b);
    const lo = Math.min(a, b);
    flipTotalDiff = hi - lo;
    flipTotalRatio = lo > 0 ? hi / lo : null;
    if (a !== b) flipCheaperSide = a < b ? 'overall' : 'value';
  }
  return {
    ...view,
    overallQuote: overall.quote,
    valueQuote: value.quote,
    overallQuoteReason: overall.reason,
    valueQuoteReason: value.reason,
    flipTotalRatio,
    flipTotalDiff,
    flipCheaperSide,
  };
}

function snapshotQuestionsToView(
  snap: SnapshotCategory,
  valueQuestionSlug: string,
): QuestionView[] {
  return snap.questions.map((q) => ({
    slug: q.slug,
    text: q.text,
    score: q.score,
    brands: q.brands,
    top: q.top.map((t) => ({ ...t, live: false })),
    topSource: q.top.length > 0 ? ('snapshot' as const) : ('none' as const),
    isValue: q.slug === valueQuestionSlug,
  }));
}

function snapshotView(key: string, reason: string): CategoryView | null {
  const snap = getSnapshotCategory(key);
  const config = getCategoryConfig(key);
  if (!snap || !config) return null;
  const rankings: RankingView[] = snap.rankings
    .slice()
    .sort((a, b) => a.rank - b.rank)
    .map((r) => ({ ...r, id: null, previousRank: null }));
  const questions = snapshotQuestionsToView(snap, config.valueQuestionSlug);
  const overallTop = rankings[0] ?? null;
  const valueQuestion = questions.find((q) => q.slug === config.valueQuestionSlug) ?? null;
  const valueTop = valueQuestion?.top[0] ?? null;
  return withFlipQuotes({
    key: snap.key,
    name: snap.name,
    shortName: snap.shortName,
    totalBrands: snap.totalBrands,
    questionCount: snap.questionCount,
    weekStart: SNAPSHOT.edition.weekStart,
    weekLabel: `${SNAPSHOT.edition.week}주`,
    previousWeek: null,
    methodologyVersion: SNAPSHOT.edition.methodologyVersion,
    capturedAt: SNAPSHOT.capturedAt,
    rankings,
    questions,
    valueQuestionSlug: config.valueQuestionSlug,
    valueQuestion,
    overallTop,
    valueTop,
    flipped: Boolean(overallTop && valueTop && !sameName(overallTop.name, valueTop.name)),
    source: 'snapshot',
    degraded: true,
    partialDegraded: false,
    notice: reason,
    rankingsSource: 'snapshot',
    fetchedAt: null,
    nextRefreshAt: null,
  });
}

export function weekLabelFor(weekStart: string | null | undefined): string {
  if (!weekStart) return `${SNAPSHOT.edition.week}주`;
  if (weekStart === SNAPSHOT.edition.weekStart) return `${SNAPSHOT.edition.week}주`;
  return editionWeekLabel(weekStart) ?? `${weekStart} 주차`;
}

function topFromHistory(history: QuestionHistoryResponse): QuestionTopView[] {
  const entities = Array.isArray(history.entities) ? history.entities : [];
  if (entities.length === 0) return [];

  const latestWeek = entities
    .flatMap((e) => (e.points ?? []).map((p) => p.week_start))
    .filter(Boolean)
    .sort()
    .pop();

  const rows = entities.map((e) => {
    const pts = (e.points ?? []).filter((p) => !latestWeek || p.week_start === latestWeek);
    const crossModel = pts.filter((p) => p.model_id == null && typeof p.rank === 'number' && p.rank > 0);
    const anyRank = pts.filter((p) => typeof p.rank === 'number' && p.rank > 0);
    const pool = crossModel.length > 0 ? crossModel : anyRank;
    const rank = pool.length > 0 ? Math.min(...pool.map((p) => p.rank as number)) : null;
    const mentions = pts.reduce((sum, p) => sum + (typeof p.mentions === 'number' ? p.mentions : 0), 0);
    const mentioned = pts.some((p) => p.mentioned === true) || rank !== null || mentions > 0;
    return { slug: e.slug, name: e.name, rank, mentions, mentioned };
  });

  const ranked = rows
    .filter((r) => r.mentioned)
    .sort((a, b) => {
      const ar = a.rank ?? Number.POSITIVE_INFINITY;
      const br = b.rank ?? Number.POSITIVE_INFINITY;
      if (ar !== br) return ar - br;
      if (b.mentions !== a.mentions) return b.mentions - a.mentions;
      return a.name.localeCompare(b.name);
    })
    .slice(0, 3);

  return ranked.map((r, i) => ({
    rank: r.rank ?? i + 1,
    slug: r.slug,
    name: r.name,
    live: true,
  }));
}

function mergeQuestions(
  snap: SnapshotCategory | null,
  apiQuestions: { slug: string; text: string }[] | null,
  valueQuestionSlug: string,
  liveValueTop: QuestionTopView[] | null,
): QuestionView[] {
  const snapQuestions: SnapshotQuestion[] = snap?.questions ?? [];
  const apiBySlug = new Map((apiQuestions ?? []).map((q) => [q.slug, q]));
  const merged: QuestionView[] = [];
  const seen = new Set<string>();

  for (const sq of snapQuestions) {
    const live = apiBySlug.get(sq.slug);
    const isValue = sq.slug === valueQuestionSlug;
    const useLiveTop = isValue && liveValueTop && liveValueTop.length > 0 ? liveValueTop : null;
    merged.push({
      slug: sq.slug,
      text: live?.text ?? sq.text,
      score: sq.score,
      brands: sq.brands,
      top: useLiveTop ?? sq.top.map((t) => ({ ...t, live: false })),
      topSource: useLiveTop ? 'api' : sq.top.length > 0 ? 'snapshot' : 'none',
      isValue,
    });
    seen.add(sq.slug);
  }

  if (apiQuestions) {
    for (const aq of apiQuestions) {
      if (seen.has(aq.slug)) continue;
      const isValue = aq.slug === valueQuestionSlug;
      const useLiveTop = isValue && liveValueTop && liveValueTop.length > 0 ? liveValueTop : null;
      merged.push({
        slug: aq.slug,
        text: aq.text,
        score: null,
        brands: null,
        top: useLiveTop ?? [],
        topSource: useLiveTop ? 'api' : 'none',
        isValue,
      });
    }
  }

  if (valueQuestionSlug && !merged.some((q) => q.slug === valueQuestionSlug) && liveValueTop) {
    merged.push({
      slug: valueQuestionSlug,
      text: '',
      score: null,
      brands: null,
      top: liveValueTop,
      topSource: 'api',
      isValue: true,
    });
  }
  return merged;
}

function noticeForError(error: unknown): string {
  const edition = `${SNAPSHOT.edition.week}주 · ${SNAPSHOT.edition.weekStart} 에디션 · v${SNAPSHOT.edition.methodologyVersion}`;
  if (error instanceof GenRankError) {
    if (error.code === 'RATE_LIMITED' || error.code === 'QUOTA_EXCEEDED') {
      return `GenRank API 일일 한도를 모두 사용해, ${SNAPSHOT.capturedAt}에 확인한 공개 페이지 스냅샷(${edition})으로 표시합니다. 한도는 매일 00:00 KST에 초기화됩니다.`;
    }
    if (error.code === 'API_KEY_MISSING') {
      return `서버에 GenRank API 키가 설정되지 않아 공개 페이지 스냅샷(${edition})으로 표시합니다.`;
    }
    if (error.code === 'UNAUTHORIZED' || error.code === 'FORBIDDEN') {
      return `GenRank API 키가 거부되어 공개 페이지 스냅샷(${edition})으로 표시합니다.`;
    }
  }
  return `GenRank API에 일시적으로 연결하지 못해 공개 페이지 스냅샷(${edition})으로 표시합니다.`;
}

async function loadCategoryView(key: string): Promise<CategoryView | null> {
  const config = getCategoryConfig(key);
  const snap = getSnapshotCategory(key);
  if (!config || !snap) return null;

  const cooldown = getCooldown();
  if (cooldown) {
    const reason =
      cooldown.code === 'RATE_LIMITED' || cooldown.code === 'QUOTA_EXCEEDED'
        ? noticeForError(new GenRankError(cooldown.code, cooldown.message, 429, { retryAt: cooldown.retryAt }))
        : noticeForError(new GenRankError(cooldown.code, cooldown.message, 503));
    return snapshotView(key, reason);
  }

  let rankingsRes: CategoryRankingsResponse | null = null;
  let rankingsFetchedAt: string | null = null;
  let rankingsNextRefreshAt: string | null = null;
  let error: unknown = null;

  try {
    const result = await getCategoryRankings(key, { language: 'ko', limit: 30 });
    rankingsRes = result.data;
    rankingsFetchedAt = result.fetchedAt;
    rankingsNextRefreshAt = result.nextRefreshAt;
  } catch (e) {
    error = e;
  }

  if (!rankingsRes) {
    return snapshotView(key, noticeForError(error));
  }

  let apiQuestions: { slug: string; text: string }[] | null = null;
  try {
    const qRes = await getCategoryQuestions(key, { language: 'ko', limit: 30 });
    apiQuestions = qRes.data.questions
      .filter((q) => q.status !== 'retired')
      .map((q) => ({ slug: q.slug, text: q.text }));
  } catch {
    apiQuestions = null;
  }

  let liveValueTop: QuestionTopView[] | null = null;
  try {
    const history = await getQuestionHistory(config.valueQuestionSlug, { language: 'ko', weeks: 1 });
    const top = topFromHistory(history.data);
    if (top.length > 0) liveValueTop = top;
  } catch {
    liveValueTop = null;
  }

  const rankings: RankingView[] = rankingsRes.rankings
    .slice()
    .sort((a, b) => a.rank - b.rank)
    .map((r) => ({
      rank: r.rank,
      id: r.id,
      slug: r.slug,
      name: r.name,
      score: r.score,
      previousRank: r.previous_rank,
    }));

  const questions = mergeQuestions(snap, apiQuestions, config.valueQuestionSlug, liveValueTop);
  const overallTop = rankings[0] ?? null;
  const valueQuestion = questions.find((q) => q.slug === config.valueQuestionSlug) ?? null;
  const valueTop = valueQuestion?.top[0] ?? null;
  // Rankings answered, but the questions list or the value-question history fell back to the
  // snapshot: say so instead of calling the whole card "API v2".
  const partialDegraded = apiQuestions === null || liveValueTop === null;

  return withFlipQuotes({
    key,
    name: snap.name,
    shortName: snap.shortName,
    totalBrands: rankingsRes.total || snap.totalBrands,
    questionCount: apiQuestions ? apiQuestions.length : snap.questionCount,
    weekStart: rankingsRes.week_start || SNAPSHOT.edition.weekStart,
    weekLabel: weekLabelFor(rankingsRes.week_start),
    previousWeek: rankingsRes.previous_week || null,
    methodologyVersion: rankingsRes.methodology_version || SNAPSHOT.edition.methodologyVersion,
    capturedAt: SNAPSHOT.capturedAt,
    rankings,
    questions,
    valueQuestionSlug: config.valueQuestionSlug,
    valueQuestion,
    overallTop,
    valueTop,
    flipped: Boolean(overallTop && valueTop && !sameName(overallTop.name, valueTop.name)),
    source: 'api',
    degraded: partialDegraded,
    partialDegraded,
    notice: partialDegraded
      ? 'GenRank API 일부 응답이 없어 해당 부분은 같은 주차 공개 페이지 스냅샷으로 표시합니다.'
      : null,
    rankingsSource: 'api',
    fetchedAt: rankingsFetchedAt,
    nextRefreshAt: rankingsNextRefreshAt,
  });
}

/** One category view per request (React cache), backed by the hour-cached GenRank API fetch. */
export const getCategoryView = cache(loadCategoryView);

/* ------------------------------ light rankings summary ------------------------------ */

export interface RankingsSummary {
  key: string;
  rankings: RankingView[];
  totalBrands: number;
  weekStart: string;
  weekLabel: string;
  previousWeek: string | null;
  methodologyVersion: string;
  source: 'api' | 'snapshot';
  fetchedAt: string | null;
  nextRefreshAt: string | null;
  notice: string | null;
}

function snapshotRankingsSummary(key: string, snap: SnapshotCategory, reason: string | null): RankingsSummary {
  return {
    key,
    rankings: snap.rankings
      .slice()
      .sort((a, b) => a.rank - b.rank)
      .map((r) => ({ ...r, id: null, previousRank: null })),
    totalBrands: snap.totalBrands,
    weekStart: SNAPSHOT.edition.weekStart,
    weekLabel: `${SNAPSHOT.edition.week}주`,
    previousWeek: null,
    methodologyVersion: SNAPSHOT.edition.methodologyVersion,
    source: 'snapshot',
    fetchedAt: null,
    nextRefreshAt: null,
    notice: reason,
  };
}

/**
 * Rankings only (rankings endpoint = same cached entry as getCategoryView, so no extra upstream
 * call when the category view is already loaded). Used by the home AI-Cost Gap board.
 */
async function loadRankingsSummary(key: string): Promise<RankingsSummary | null> {
  const config = getCategoryConfig(key);
  const snap = getSnapshotCategory(key);
  if (!config || !snap) return null;

  const cooldown = getCooldown();
  if (cooldown) {
    const err = new GenRankError(
      cooldown.code,
      cooldown.message,
      cooldown.code === 'RATE_LIMITED' || cooldown.code === 'QUOTA_EXCEEDED' ? 429 : 503,
      { retryAt: cooldown.retryAt },
    );
    return snapshotRankingsSummary(key, snap, noticeForError(err));
  }

  try {
    const result = await getCategoryRankings(key, { language: 'ko', limit: 30 });
    const data = result.data;
    return {
      key,
      rankings: data.rankings
        .slice()
        .sort((a, b) => a.rank - b.rank)
        .map((r) => ({
          rank: r.rank,
          id: r.id,
          slug: r.slug,
          name: r.name,
          score: r.score,
          previousRank: r.previous_rank,
        })),
      totalBrands: data.total || snap.totalBrands,
      weekStart: data.week_start || SNAPSHOT.edition.weekStart,
      weekLabel: weekLabelFor(data.week_start),
      previousWeek: data.previous_week || null,
      methodologyVersion: data.methodology_version || SNAPSHOT.edition.methodologyVersion,
      source: 'api',
      fetchedAt: result.fetchedAt,
      nextRefreshAt: result.nextRefreshAt,
      notice: null,
    };
  } catch (e) {
    return snapshotRankingsSummary(key, snap, noticeForError(e));
  }
}

export const getRankingsSummary = cache(loadRankingsSummary);

export function listCategoryKeys(): string[] {
  return SNAPSHOT.categories.map((c) => c.key);
}

export interface CuratedModelMatch {
  modelId: string;
  modelName: string;
  rankingSlug: string;
  quote: ModelQuote;
}

export interface BrandView {
  slug: string;
  name: string;
  rank: number;
  score: number;
  previousRank: number | null;
  categoryKey: string;
  categoryConfig: CategoryConfig;
  categoryView: CategoryView;
  snapshotCategory: SnapshotCategory | null;
  /** Curated TCO model when this brand/model is in the official-price dataset. */
  curated: CuratedModelMatch | null;
  consumablesCategory: ConsumablesCategory | null;
  /** Questions of the category where this brand appears in the top 3. */
  topInQuestions: { slug: string; text: string; rank: number }[];
  overview: EntityOverviewResponse | null;
  overviewSource: 'api' | 'snapshot';
}

async function loadBrandView(rawSlug: string): Promise<BrandView | null> {
  const slug = rawSlug.normalize('NFC');
  let catKey: string | null = null;
  const loc = findSnapshotBrand(slug);
  if (loc) catKey = loc.category.key;

  let overview: EntityOverviewResponse | null = null;
  try {
    const result = await getEntityOverview(slug, { language: 'ko' });
    overview = result.data;
  } catch {
    overview = null;
  }

  if (!catKey && overview) {
    const candidates = overview.categories
      .filter((c) => getCategoryConfig(c.key))
      .slice()
      .sort((a, b) => a.rank - b.rank);
    if (candidates[0]) catKey = candidates[0].key;
  }
  if (!catKey) return null;

  const config = getCategoryConfig(catKey);
  if (!config) return null;

  const categoryView = await getCategoryView(catKey);
  if (!categoryView) return null;

  let row: RankingView | null =
    categoryView.rankings.find((r) => r.slug === slug || (r.id !== null && r.id === slug)) ?? null;

  if (!row && overview) {
    const cat = overview.categories.find((c) => c.key === catKey);
    if (cat) {
      row = {
        rank: cat.rank,
        id: overview.entity.id,
        slug: overview.entity.slug,
        name: overview.entity.name,
        score: cat.score,
        previousRank: null,
      };
    }
  }
  if (!row && loc) {
    row = {
      rank: loc.ranking.rank,
      id: null,
      slug: loc.ranking.slug,
      name: loc.ranking.name,
      score: loc.ranking.score,
      previousRank: null,
    };
  }
  if (!row) return null;

  const consumablesCategory = getConsumablesCategory(catKey);
  let curated: CuratedModelMatch | null = null;
  if (consumablesCategory) {
    const model = consumablesCategory.models.find((m) => {
      const match = findRankingForModel(m, categoryView.rankings);
      return match ? match.slug === row!.slug : false;
    });
    if (model) {
      const quote = quoteModel(
        model,
        consumablesCategory.defaultUsage,
        consumablesCategory.usagePeriod ?? config.period,
        HORIZON_YEARS,
      );
      curated = { modelId: model.id, modelName: model.name, rankingSlug: row.slug, quote };
    }
  }

  const topInQuestions: { slug: string; text: string; rank: number }[] = [];
  for (const q of categoryView.questions) {
    const hit = q.top.find((t) => t.slug === row!.slug);
    if (hit) topInQuestions.push({ slug: q.slug, text: q.text, rank: hit.rank });
  }

  return {
    slug: row.slug,
    name: row.name,
    rank: row.rank,
    score: row.score,
    previousRank: row.previousRank,
    categoryKey: catKey,
    categoryConfig: config,
    categoryView,
    snapshotCategory: getSnapshotCategory(catKey),
    curated,
    consumablesCategory,
    topInQuestions,
    overview,
    overviewSource: overview ? 'api' : 'snapshot',
  };
}

export const getBrandView = cache(loadBrandView);

/** Slugs that should be statically generated / listed in the sitemap. */
export function sitemapBrandSlugs(): string[] {
  const slugs = new Set<string>();
  for (const cat of SNAPSHOT.categories) {
    const config = getCategoryConfig(cat.key);
    for (const r of cat.rankings.slice(0, 3)) slugs.add(r.slug);
    if (config) {
      const consumablesCategory = getConsumablesCategory(cat.key);
      if (consumablesCategory) {
        for (const m of consumablesCategory.models) {
          const match = findRankingForModel(m, cat.rankings);
          if (match) slugs.add(match.slug);
        }
      }
    }
  }
  return Array.from(slugs);
}

/** Curated model matched to its GenRank ranking, per category (used by the calculator + receipt). */
export function curatedMatchesForCategory(key: string): Record<string, string> {
  const cat = getSnapshotCategory(key);
  const consumablesCategory = getConsumablesCategory(key);
  const out: Record<string, string> = {};
  if (!cat || !consumablesCategory) return out;
  for (const m of consumablesCategory.models) {
    const match = findRankingForModel(m, cat.rankings);
    if (match) out[m.id] = match.slug;
  }
  return out;
}

export function dataState() {
  return {
    placeholder: isPlaceholderData(),
    generatedAt: CONSUMABLES.generatedAt,
    horizonYears: HORIZON_YEARS,
    currency: CONSUMABLES.currency,
    notes: CONSUMABLES.notes,
  };
}

export type { UsagePeriod };
