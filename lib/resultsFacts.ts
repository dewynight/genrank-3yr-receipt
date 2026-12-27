/**
 * v8 — counts read directly from the GenRank API v2 `/questions/results` answer text.
 *
 * Every number here is a deterministic string count over the raw `response_text` fields; nothing is
 * estimated. The counting rules are exported and printed on the page so a reader (or judge) can
 * reproduce them:
 *   - 유지비·소모품 단어 언급: category keyword appears at least once in the answer text.
 *   - 금액이 붙은 답: a keyword occurrence has a Won amount (`…원`, including `…만 원`) within
 *     ±60 characters of it.
 *   - 3년 총액을 계산한 답: `3년` appears within 40 characters of 총액/총 비용/합계/누적/총지출.
 *     (With the 2026-12-27 week answers this is 0/258; the only `3년` mentions near amounts are
 *     rental membership names such as "3년 멤버십" / "3년 케어십", never a 3-year total.)
 *   - 포토프린터 답: the question `휴대폰 사진 뽑기 좋은 포토 프린터 추천해 줘`
 *     (`electronics-printers-best-general-2`) — answers naming CP1500, and among those, answers
 *     that write the RP-108 cartridge price (RP-108 / 36,990) or call it "저렴한 장당 유지비".
 *
 * Only answers with `status: "ok"` and non-empty text are counted. Missing/failed cells are never
 * guessed. When the API is unavailable the bundled snapshot `data/question-results.json`
 * (2026-12-27 week, captured 2026-12-28) is counted with the same function.
 */
import { editionWeekLabel } from './dates';
import type { QuestionResultItem, QuestionResultsResponse } from './types';

/** Category keyword lists (printed verbatim on the page under "집계 기준"). */
export const RUNNING_COST_KEYWORDS: Record<string, string[]> = {
  'products-electronics-printers': ['잉크', '토너', '카트리지', '유지비', '장당', '용지'],
  'products-home-coffee-machines': ['캡슐', '원두', '유지비'],
  'products-home-water-purifiers': ['필터', '교체', '유지비'],
  'products-home-air': ['필터', '전력', '유지비', '전기요금'],
  'products-home-vacuums': ['봉투', '필터', '브러시', '유지비'],
  'products-beauty-oral': ['칫솔모', '헤드', '교체', '유지비'],
};

export const AMOUNT_WINDOW_CHARS = 60;
const AMOUNT_RE = /\d[\d,]*\s*(?:만\s*)?원/;
const THREE_YEAR_TOTAL_RE =
  /3년[^\n]{0,40}(총액|총\s*비용|총비용|합계|누적|총\s*지출|총지출)|(총액|총\s*비용|총비용|합계|누적)[^\n]{0,40}3년/;

export const PHOTO_PRINTER_QUESTION_SLUG = 'electronics-printers-best-general-2';
const CP1500_RE = /CP[\s-]?1500/i;
const CARTRIDGE_PRICE_RE = /RP[\s-]?108|36,?990/;
const CHEAP_PER_PAGE_RE = /저렴한\s*장당\s*유지비/;
/** Measured official price of the RP-108 cartridge (data/consumables.json, checked 2026-12-24). */
export const RP108_PRICE_WON = 36990;

export interface RunningCostCounts {
  questions: number;
  answers: number;
  keywordMentions: number;
  keywordMentionsPct: number;
  amountMentions: number;
  amountMentionsPct: number;
  threeYearTotalAnswers: number;
}

export interface PhotoPrinterFact {
  questionSlug: string;
  questionText: string;
  answers: number;
  modelsPerQuestion: number;
  cp1500Answers: number;
  cp1500ModelNames: string[];
  cartridgePriceAnswers: number;
  cartridgePriceWon: number;
  cheapPerPageAnswers: number;
  cheapPerPageModelNames: string[];
}

export interface PhotoPrinterCompare {
  aiTopName: string;
  aiTopId: string;
  aiTopPerPage: number;
  aiTopTotal: number;
  bestName: string;
  bestId: string;
  bestPerPage: number;
  bestTotal: number;
  totalRatio: number;
  perPageRatio: number;
  usageLabel: string;
  cartridgeName: string;
  cartridgePriceWon: number;
  aiTopRankSlug: string | null;
  bestRankSlug: string | null;
}

export interface ResultsFactBundle extends ResultsFacts {
  source: 'api' | 'snapshot';
  notice: string | null;
  fetchedAt: string | null;
  /** Measured official-mall comparison for the photo-printer fact (2026-12-24 price check). */
  compare: PhotoPrinterCompare | null;
}

export interface ResultsFacts {
  questionCount: number;
  answersPerQuestion: number;
  weekStart: string | null;
  weekLabel: string | null;
  methodologyVersion: string | null;
  generatedAt: string | null;
  totals: RunningCostCounts;
  byCategory: Record<string, RunningCostCounts>;
  photoPrinter: PhotoPrinterFact | null;
  keywordsByCategory: Record<string, string[]>;
  amountWindowChars: number;
  countingRuleNote: string;
}

export function keywordsForCategory(categoryKey: string | null | undefined): string[] {
  if (!categoryKey) return [];
  return RUNNING_COST_KEYWORDS[categoryKey] ?? [];
}

function pct(part: number, whole: number): number {
  if (!whole) return 0;
  return Math.round((part / whole) * 1000) / 10;
}

export interface AnswerClassification {
  keywordMention: boolean;
  amountMention: boolean;
  threeYearTotal: boolean;
}

/** Classify one AI answer text by the documented keyword / amount / 3-year-total rules. */
export function classifyAnswer(text: string, categoryKey: string | null | undefined): AnswerClassification {
  const keywords = keywordsForCategory(categoryKey);
  let keywordMention = false;
  let amountMention = false;
  if (text && keywords.length > 0) {
    for (const kw of keywords) {
      let from = 0;
      for (;;) {
        const idx = text.indexOf(kw, from);
        if (idx === -1) break;
        keywordMention = true;
        const start = Math.max(0, idx - AMOUNT_WINDOW_CHARS);
        const end = Math.min(text.length, idx + kw.length + AMOUNT_WINDOW_CHARS);
        if (AMOUNT_RE.test(text.slice(start, end))) amountMention = true;
        from = idx + kw.length;
      }
    }
  }
  return {
    keywordMention,
    amountMention,
    threeYearTotal: THREE_YEAR_TOTAL_RE.test(text),
  };
}

function primaryCategory(result: QuestionResultItem): string | null {
  const cats = result.question.categories ?? [];
  for (const c of cats) if (RUNNING_COST_KEYWORDS[c]) return c;
  return cats[0] ?? null;
}

function emptyCounts(): RunningCostCounts {
  return {
    questions: 0,
    answers: 0,
    keywordMentions: 0,
    keywordMentionsPct: 0,
    amountMentions: 0,
    amountMentionsPct: 0,
    threeYearTotalAnswers: 0,
  };
}

function finalizePct(c: RunningCostCounts): RunningCostCounts {
  c.keywordMentionsPct = pct(c.keywordMentions, c.answers);
  c.amountMentionsPct = pct(c.amountMentions, c.answers);
  return c;
}

function countPhotoPrinter(results: QuestionResultItem[]): PhotoPrinterFact | null {
  const item =
    results.find((r) => r.question.slug === PHOTO_PRINTER_QUESTION_SLUG) ??
    results.find((r) => /포토\s*프린터/.test(r.question.text ?? '')) ??
    null;
  if (!item) return null;
  const modelNames = new Map<string, string>();
  for (const m of item.models ?? []) modelNames.set(m.model_id, m.name || m.model_id);
  const responses = (item.responses ?? []).filter((r) => (r.status ?? 'ok') === 'ok' && (r.response_text ?? '').trim());
  const cp1500ModelNames: string[] = [];
  const cheapPerPageModelNames: string[] = [];
  let cartridgePriceAnswers = 0;
  for (const r of responses) {
    const text = r.response_text ?? '';
    if (!CP1500_RE.test(text)) continue;
    cp1500ModelNames.push(modelNames.get(r.model_id) ?? r.model_id);
    if (CARTRIDGE_PRICE_RE.test(text)) cartridgePriceAnswers += 1;
    if (CHEAP_PER_PAGE_RE.test(text)) cheapPerPageModelNames.push(modelNames.get(r.model_id) ?? r.model_id);
  }
  return {
    questionSlug: item.question.slug,
    questionText: item.question.text,
    answers: responses.length,
    modelsPerQuestion: (item.models ?? []).length || responses.length,
    cp1500Answers: cp1500ModelNames.length,
    cp1500ModelNames,
    cartridgePriceAnswers,
    cartridgePriceWon: RP108_PRICE_WON,
    cheapPerPageAnswers: cheapPerPageModelNames.length,
    cheapPerPageModelNames,
  };
}

export function computeResultsFacts(data: QuestionResultsResponse): ResultsFacts {
  const results = Array.isArray(data?.results) ? data.results : [];
  const totals = emptyCounts();
  const byCategory: Record<string, RunningCostCounts> = {};
  let weekStart: string | null = data?.meta?.week_start ?? null;
  let methodologyVersion: string | null = data?.meta?.methodology_version ?? null;

  for (const item of results) {
    const catKey = primaryCategory(item);
    const bucket = catKey ? (byCategory[catKey] ??= emptyCounts()) : totals;
    if (catKey) bucket.questions += 1;
    if (!weekStart && item.week_start) weekStart = item.week_start;
    if (!methodologyVersion && item.methodology_version) methodologyVersion = item.methodology_version;
    totals.questions += 1;
    for (const r of item.responses ?? []) {
      const status = r.status ?? 'ok';
      const text = r.response_text ?? '';
      if (status !== 'ok' || !text.trim()) continue;
      const c = classifyAnswer(text, catKey);
      totals.answers += 1;
      if (c.keywordMention) totals.keywordMentions += 1;
      if (c.amountMention) totals.amountMentions += 1;
      if (c.threeYearTotal) totals.threeYearTotalAnswers += 1;
      if (catKey) {
        bucket.answers += 1;
        if (c.keywordMention) bucket.keywordMentions += 1;
        if (c.amountMention) bucket.amountMentions += 1;
        if (c.threeYearTotal) bucket.threeYearTotalAnswers += 1;
      }
    }
  }
  finalizePct(totals);
  for (const key of Object.keys(byCategory)) finalizePct(byCategory[key]);

  const first = results[0];
  const answersPerQuestion = first ? (first.models ?? []).length || (first.responses ?? []).length : 0;

  return {
    questionCount: results.length,
    answersPerQuestion,
    weekStart,
    weekLabel: editionWeekLabel(weekStart),
    methodologyVersion,
    generatedAt: data?.meta?.generated_at ?? null,
    totals,
    byCategory,
    photoPrinter: countPhotoPrinter(results),
    keywordsByCategory: RUNNING_COST_KEYWORDS,
    amountWindowChars: AMOUNT_WINDOW_CHARS,
    countingRuleNote:
      `문자열 매칭 기준: 카테고리 키워드가 답 원문에 1회 이상 나오면 '유지비·소모품 단어 언급', 그 키워드 ±${AMOUNT_WINDOW_CHARS}자 안에 '원' 금액이 있으면 '금액이 붙은 답', '3년'과 총액·합계·누적 등이 40자 안에 함께 있으면 '3년 총액 계산'으로 셉니다. 실패·빈 답은 제외했습니다.`,
  };
}

export { CP1500_RE, CARTRIDGE_PRICE_RE, CHEAP_PER_PAGE_RE, THREE_YEAR_TOTAL_RE };
