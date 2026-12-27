import type { Metadata } from 'next';
import Link from 'next/link';

import { JsonLd } from '@/components/JsonLd';
import { ReceiptCalculator, type CategoryBundle } from '@/components/ReceiptCalculator';
import { ReversalList } from '@/components/ReversalList';
import { ShelfSection, type ShelfWeeklyCategory } from '@/components/ShelfSection';
import { quoteModel } from '@/lib/calc';
import { CATEGORY_CONFIGS, DEFAULT_CATEGORY_KEY, getCategoryConfig, type CategoryConfig } from '@/lib/categories';
import { PRICE_BASIS_LABEL } from '@/lib/copy';
import { CONSUMABLES, HORIZON_YEARS, getConsumablesCategory, isPlaceholderData } from '@/lib/consumables';
import { curatedMatchesForCategory, getCategoryView, type CategoryView } from '@/lib/data';
import { loadGapBoard } from '@/lib/gapBoard';
import { loadResultsFacts } from '@/lib/resultsData';
import { formatInt, formatWon } from '@/lib/format';
import { rankEntityNote, sameName } from '@/lib/match';
import { buildReceiptDescription, buildReceiptTitle } from '@/lib/receipt-text';
import { SNAPSHOT, getSnapshotCategory } from '@/lib/snapshot';
import { siteOrigin } from '@/lib/site';
import { buildOgReceiptUrl, buildReceiptQuery, pickDefaultModelId, resolveModelId, resolveUsage } from '@/lib/ui-state';
import { genrankCategoryUrl } from '@/lib/urls';

export const dynamic = 'force-dynamic';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value;
}

async function resolveHome(searchParams: SearchParams) {
  const raw = await searchParams;
  const catParam = first(raw.cat);
  const catKey = catParam && getCategoryConfig(catParam) ? catParam : DEFAULT_CATEGORY_KEY;
  const config = getCategoryConfig(catKey) as CategoryConfig;
  const category = getConsumablesCategory(catKey);
  const view: CategoryView | null = await getCategoryView(catKey);
  const matches = curatedMatchesForCategory(catKey);

  if (!category || category.models.length === 0) {
    return {
      catKey,
      config,
      category,
      view,
      matches,
      usage: 0,
      modelId: null,
      quote: null,
    };
  }

  const usage = resolveUsage(category, first(raw.usage) ?? null);
  const modelId = resolveModelId(category, view, matches, first(raw.model) ?? null);
  const model = category.models.find((m) => m.id === modelId) ?? category.models[0];
  const quote = quoteModel(model, usage, category.usagePeriod ?? config.period, HORIZON_YEARS);
  return { catKey, config, category, view, matches, usage, modelId, quote };
}

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const st = await resolveHome(searchParams);
  if (!st.quote || !st.category) {
    return { title: '3년 진짜 영수증 — 본체만 보고 샀을 때, 3년 뒤 영수증은 다르다' };
  }
  const input = { config: st.config, category: st.category, quote: st.quote, usage: st.usage, view: st.view };
  const title = buildReceiptTitle(input);
  const facts = await loadResultsFacts();
  const factSuffix =
    facts.photoPrinter && facts.compare && st.modelId === facts.compare.aiTopId
      ? ` AI 답 ${facts.photoPrinter.answers}편 중 ${facts.photoPrinter.cp1500Answers}편이 이 제품을 추천했고 RP-108 가격(${formatInt(facts.photoPrinter.cartridgePriceWon)}원)을 적은 답은 ${facts.photoPrinter.cartridgePriceAnswers}편.`
      : '';
  const description = `${buildReceiptDescription(input)}${factSuffix}`;
  const query = buildReceiptQuery(st.catKey, st.modelId, st.usage, true);
  const ogUrl = buildOgReceiptUrl(st.catKey, st.modelId, st.usage);
  // Only non-default states (other category/model/usage) get a self-canonical URL; the default home is "/".
  const defaultCategory = getConsumablesCategory(DEFAULT_CATEGORY_KEY);
  const defaultModelId = defaultCategory ? pickDefaultModelId(defaultCategory) : null;
  const defaultUsage = defaultCategory ? resolveUsage(defaultCategory, null) : null;
  const isDefaultState =
    st.catKey === DEFAULT_CATEGORY_KEY && st.modelId === defaultModelId && st.usage === defaultUsage;
  const canonicalUrl = isDefaultState ? '/' : `/?${query}`;

  return {
    title,
    description,
    alternates: { canonical: canonicalUrl },
    openGraph: {
      type: 'website',
      locale: 'ko_KR',
      siteName: '3년 진짜 영수증',
      url: canonicalUrl,
      title,
      description,
      images: [
        {
          url: ogUrl,
          width: 1200,
          height: 630,
          alt: `${st.quote.model.name} 3년 진짜 영수증`,
        },
      ],
    },
    twitter: { card: 'summary_large_image', title, description, images: [ogUrl] },
  };
}

interface CardSummary {
  config: CategoryConfig;
  overall: string;
  valueTop: string;
  flipped: boolean;
  modelName: string | null;
  usage: number;
  unit: string;
  total: number | null;
  ratio: number | null;
  modelRank: number | null;
  modelRankNote: string | null;
  validCount: number;
  totalPositionRank: number | null;
}

function buildCardSummaries(): CardSummary[] {
  const cards: CardSummary[] = [];
  for (const config of CATEGORY_CONFIGS) {
    const snap = getSnapshotCategory(config.key);
    const category = getConsumablesCategory(config.key);
    if (!snap || !category) continue;
    const overall = snap.rankings[0];
    const valueQuestion = snap.questions.find((q) => q.slug === config.valueQuestionSlug) ?? null;
    const valueTop = valueQuestion?.top[0] ?? null;
    const defaultModelId = pickDefaultModelId(category);
    const model = category.models.find((m) => m.id === defaultModelId) ?? category.models[0] ?? null;
    const period = category.usagePeriod ?? config.period;
    const quotes = category.models.map((m) => quoteModel(m, category.defaultUsage, period, HORIZON_YEARS));
    const valid = quotes
      .filter((q) => q.valid && Number.isFinite(q.total))
      .slice()
      .sort((a, b) => a.total - b.total);
    const quote = model ? (quotes.find((q) => q.model.id === model.id) ?? null) : null;
    const matches = curatedMatchesForCategory(config.key);
    const matchedSlug = model ? matches[model.id] : undefined;
    const rankRow = matchedSlug ? (snap.rankings.find((r) => r.slug === matchedSlug) ?? null) : null;
    const totalPositionRank =
      quote && quote.valid ? valid.findIndex((q) => q.model.id === quote.model.id) + 1 : null;

    cards.push({
      config,
      overall: overall?.name ?? '—',
      valueTop: valueTop?.name ?? '—',
      flipped: Boolean(overall && valueTop && !sameName(overall.name, valueTop.name)),
      modelName: model?.name ?? null,
      usage: category.defaultUsage,
      unit: category.usageUnit ?? '',
      total: quote && quote.valid ? quote.total : null,
      ratio: quote && quote.valid ? quote.ratio : null,
      modelRank: rankRow?.rank ?? null,
      modelRankNote: rankRow && model ? rankEntityNote(rankRow.name, model.genrankName ?? model.name) : null,
      validCount: valid.length,
      totalPositionRank,
    });
  }
  return cards;
}

export default async function HomePage({ searchParams }: { searchParams: SearchParams }) {
  const st = await resolveHome(searchParams);
  const tabs = CATEGORY_CONFIGS.map((c) => ({ key: c.key, tabLabel: c.tabLabel }));

  // Weekly AI 착각 지수 board + BEP summary at each category's default usage (single source · lib/gapBoard.ts).
  const gapData = await loadGapBoard();
  // v8 — honest counts from the raw AI answers: 5th GenRank API endpoint GET /questions/results.
  const resultsFacts = await loadResultsFacts();
  const gapCategories = gapData.categories;
  const gapBoard = gapData.board;
  // v7 — weekly rank movement per category (real API previous_rank; honest baseline when snapshot).
  const shelfWeekly: Record<string, ShelfWeeklyCategory> = {};
  for (const c of gapCategories) {
    shelfWeekly[c.key] = {
      weekLabel: c.weekLabel,
      weekStart: c.weekStart,
      previousWeekLabel: c.previousWeekLabel,
      nextWeekStart: c.nextWeekStart,
      source: c.source,
      rankings: c.rankings,
    };
  }
  const questionGroups = SNAPSHOT.categories.map((c) => {
    const config = getCategoryConfig(c.key);
    return {
      key: c.key,
      label: config?.fullLabel ?? c.name,
      questions: c.questions.map((q) => ({
        slug: q.slug,
        text: q.text,
        isValue: q.slug === config?.valueQuestionSlug,
        top1: q.top[0]?.name ?? null,
      })),
    };
  });
  const totalQuestions = questionGroups.reduce((n, g) => n + g.questions.length, 0);

  const bundles: Record<string, CategoryBundle> = {};
  for (const c of CATEGORY_CONFIGS) {
    const consumables = getConsumablesCategory(c.key);
    if (!consumables) continue;
    bundles[c.key] = {
      config: c,
      consumables,
      view: c.key === st.catKey ? st.view : null,
      matches: curatedMatchesForCategory(c.key),
    };
  }

  const cards = buildCardSummaries();
  const placeholder = isPlaceholderData();
  const origin = siteOrigin();

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebApplication',
        '@id': `${origin}/#app`,
        name: '3년 진짜 영수증',
        url: `${origin}/`,
        applicationCategory: 'LifestyleApplication',
        operatingSystem: 'Web',
        inLanguage: 'ko',
        description:
          '본체 가격만 보면 놓치는 3년 소모품 비용을 GenRank.com AI 추천 순위와 공개 판매처 가격으로 계산해 열전사 영수증으로 보여 줍니다. 3년 뒤 내 통장에 찍힌 자동이체 문자 36개월 체험과 AI 답 원문 집계도 함께 보여 줍니다.',
        isBasedOn: {
          '@type': 'Dataset',
          name: 'GenRank.com AI 추천 지수 (한국 인덱스)',
          url: 'https://www.genrank.com',
        },
        publisher: { '@type': 'Organization', name: '3년 진짜 영수증' },
      },
      {
        '@type': 'ItemList',
        name: '3년 진짜 영수증 카테고리',
        itemListElement: CATEGORY_CONFIGS.map((c, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          name: `${c.fullLabel} 3년 소모품 영수증`,
          url: `${origin}/c/${c.key}`,
        })),
      },
    ],
  };

  return (
    <>
      <JsonLd data={jsonLd} />

      <ReceiptCalculator
        tabs={tabs}
        bundles={bundles}
        initialCategoryKey={st.catKey}
        initialModelId={st.modelId}
        initialUsage={st.usage}
        horizonYears={HORIZON_YEARS}
        datasetPlaceholder={placeholder}
        issuedOn={CONSUMABLES.generatedAt}
        mode="home"
        facts={resultsFacts}
      >
        <ReversalList categories={gapCategories} board={gapBoard} />
      </ReceiptCalculator>

      <ShelfSection weekly={shelfWeekly} />

      <section className="section" id="categories" aria-labelledby="categories-title">
        <div className="section-head">
          <h2 className="section-title" id="categories-title">
            카테고리별 3년 영수증
          </h2>
          <p className="section-lede">
            각 카테고리의 GenRank 종합 1위와 유지비·가성비 질문 1위를 나란히 두고, 기본 사용량 가정에서 3년 총액을 계산했습니다.
            카테고리 이름을 누르면 전체 모델 비교표와 GenRank 질문·순위를 볼 수 있습니다.
          </p>
        </div>

        <ul className="cat-list">
          {cards.map((card) => (
            <li key={card.config.key} className="cat-row">
              <div className="cat-row-main">
                <Link href={`/c/${card.config.key}`} className="cat-row-name">
                  {card.config.fullLabel}
                </Link>
                <span className="cat-row-total">
                  {card.total !== null ? formatWon(card.total) : '가격 확인 필요'}
                  {card.ratio !== null ? <small> · 본체의 {card.ratio.toFixed(1)}배</small> : null}
                </span>
              </div>
              <p className="cat-row-meta">
                GenRank 1위 <strong>{card.overall}</strong> · {card.config.valueTag} 1위 <strong>{card.valueTop}</strong>
                {card.totalPositionRank !== null ? ` · 3년 총액 ${card.totalPositionRank}위 (${card.validCount}개 중)` : ''}
              </p>
              <p className="cat-row-sub">
                <span>{card.config.headlineFact}</span>
                <span className="cat-row-links">
                  <Link href={`/c/${card.config.key}`}>3년 영수증 보기 →</Link>
                  <a href={genrankCategoryUrl(card.config.key)} target="_blank" rel="noopener noreferrer">
                    {SNAPSHOT.edition.week}주, GenRank.com 원문 <span aria-hidden="true">↗</span>
                  </a>
                </span>
              </p>
            </li>
          ))}
        </ul>
        {placeholder ? (
          <p className="notice-line">
            현재 표시되는 가격은 예시(검증 대기) 값입니다. 공식 판매처 실측 가격 데이터가 반영되면 같은 스키마로 자동 교체됩니다.
          </p>
        ) : null}
      </section>

      <section className="section q-index-section" id="questions" aria-labelledby="questions-title">
        <div className="section-head">
          <h2 className="section-title" id="questions-title">
            질문별 3년 영수증
          </h2>
          <p className="section-lede">
            GenRank.com 한국 인덱스 공개 페이지({SNAPSHOT.edition.week}주 · {SNAPSHOT.edition.weekStart} 에디션)에 실린 질문{' '}
            {totalQuestions}개마다 따로 열리는 페이지가 있습니다. 질문을 누르면 그 질문의 AI 상위 3곳과 해당 브랜드·모델의 3년
            영수증, GenRank.com 원문 링크를 함께 볼 수 있습니다.
          </p>
        </div>
        <div className="q-index">
          {questionGroups.map((g) => (
            <div className="q-index-group" key={g.key}>
              <h3 className="q-index-cat">
                <Link href={`/c/${g.key}`}>{g.label}</Link>
                <span className="q-index-count">{g.questions.length}개 질문</span>
              </h3>
              <ul className="q-index-list">
                {g.questions.map((q) => (
                  <li key={q.slug} className={q.isValue ? 'is-value' : undefined}>
                    <Link href={`/q/${q.slug}`}>{q.text}</Link>
                    {q.top1 ? <span className="q-index-top">{q.top1} 1위</span> : null}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section className="section method-section" id="method" aria-labelledby="method-title">
        <div className="section-head">
          <h2 className="section-title" id="method-title">
            계산 방법
          </h2>
          <p className="section-lede">
            전기요금이 아니라, 사는 동안 계속 결제하게 되는 잉크·캡슐·필터·칫솔모를 봅니다. GenRank.com AI 추천 순위와 공식몰
            실측 3년 총액을 같은 사용량 가정에서 나란히 비교합니다.
          </p>
        </div>
        <ol className="method-steps">
          <li>
            <span className="step-no">01</span>
            <span>
              <strong>GenRank 교차 대조</strong> — GenRank.com API v2 응답(미응답 시 같은 주차 공개 페이지 스냅샷, 주간 에디션{' '}
              {SNAPSHOT.edition.week})에서 카테고리 종합 1위와 유지비·가성비 질문 1위를 가져옵니다.
            </span>
          </li>
          <li>
            <span className="step-no">02</span>
            <span>
              <strong>공식 판매처 가격</strong> — 본체 가격과 소모품 단가, 1회 구매로 충당되는 사용량을 출처 URL·수집일과 함께
              기록했습니다. {PRICE_BASIS_LABEL} 기준이며 쿠폰·카드 할인·배송비는 제외했습니다.
            </span>
          </li>
          <li>
            <span className="step-no">03</span>
            <span>
              <strong>3년 계산</strong> — 사용량 슬라이더를 움직이면 ⌈연 사용량 × 3년 ÷ 소모품 1회 분량⌉으로 구매 횟수를 다시
              계산해 본체 + 소모품 3년 총액과 &lsquo;본체의 몇 배&rsquo;를 실시간으로 찍습니다.
            </span>
          </li>
          <li>
            <span className="step-no">04</span>
            <span>
              <strong>투명한 가정</strong> — 모든 모델의 출처·가정·수집일을 접어 둔 &lsquo;가격 출처 · 계산 가정&rsquo;에서 펼쳐
              볼 수 있고, 재현 URL과 요약 문구로 같은 가정을 공유할 수 있습니다.
            </span>
          </li>
          <li>
            <span className="step-no">05</span>
            <span>
              <strong>AI 답 원문 직접 집계</strong> — GenRank.com API v2 <code>GET /questions/results</code>(43개 질문 × AI{' '}
              {resultsFacts.answersPerQuestion || 6}곳 = {formatInt(resultsFacts.totals.answers)}편, 측정 주{' '}
              {resultsFacts.weekStart ?? '—'})의 답 원문에서 유지비·소모품 단어 {formatInt(resultsFacts.totals.keywordMentions)}편(
              {resultsFacts.totals.keywordMentionsPct}%), 금액 {formatInt(resultsFacts.totals.amountMentions)}편(
              {resultsFacts.totals.amountMentionsPct}%), 3년 총액 계산 {resultsFacts.totals.threeYearTotalAnswers}편을 문자열
              규칙으로 직접 셉니다. 모든 수치 옆에 GenRank.com 원문 링크와 측정 주를 답니다.
            </span>
          </li>
        </ol>
        <div className="method-notes">
          <p>
            특정 브랜드가 소비자를 속였다는 뜻이 아닙니다. 본체 가격만 보면 놓치기 쉬운 3년 총비용을 사실대로 계산한 것입니다.
            GenRank.com 순위는 AI 답변에서의 언급 기준이며 품질·판매 순위가 아닙니다. 소모품 교체 주기와 사용량은 표준
            가정이며 실제 구매가·사용 습관에 따라 달라집니다. 가격은 {PRICE_BASIS_LABEL}로 쿠폰·카드 할인·배송비를
            제외했습니다.
          </p>
          <p className="aside-source">
            AI 추천 순위 · Source: GenRank.com (한국 인덱스 {SNAPSHOT.edition.week}주 · {SNAPSHOT.edition.weekStart} 에디션 ·
            방법론 v{SNAPSHOT.edition.methodologyVersion} · {SNAPSHOT.edition.measuredPanel}) · 가격 {CONSUMABLES.generatedAt}{' '}
            수집{placeholder ? ' · 예시(검증 대기)' : ''} · {formatInt(CONSUMABLES.categories.reduce((n, c) => n + c.models.length, 0))}개
            모델
          </p>
        </div>
      </section>
    </>
  );
}
