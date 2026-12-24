import type { Metadata } from 'next';
import Link from 'next/link';

import { CategoryIcon } from '@/components/CategoryIcon';
import { GapIndexBoard, type GapBoardCategory } from '@/components/GapIndexBoard';
import { JsonLd } from '@/components/JsonLd';
import { ReceiptCalculator, type CategoryBundle } from '@/components/ReceiptCalculator';
import { ShelfSection } from '@/components/ShelfSection';
import { computeBep } from '@/lib/bep';
import { periodLabel, quoteModel } from '@/lib/calc';
import { CATEGORY_CONFIGS, DEFAULT_CATEGORY_KEY, getCategoryConfig, type CategoryConfig } from '@/lib/categories';
import { PRICE_BASIS_LABEL } from '@/lib/copy';
import { CONSUMABLES, HORIZON_YEARS, getConsumablesCategory, isPlaceholderData } from '@/lib/consumables';
import { kstTodayIso } from '@/lib/dates';
import { curatedMatchesForCategory, getCategoryView, getRankingsSummary, type CategoryView } from '@/lib/data';
import { buildGapBoard, computeGapForCategory } from '@/lib/gapIndex';
import { formatInt, formatWon } from '@/lib/format';
import { rankEntityNote, sameName } from '@/lib/match';
import { buildReceiptDescription, buildReceiptTitle } from '@/lib/receipt-text';
import { SNAPSHOT, getSnapshotCategory } from '@/lib/snapshot';
import { siteOrigin } from '@/lib/site';
import { buildOgReceiptUrl, buildReceiptQuery, pickDefaultModelId, resolveModelId, resolveUsage } from '@/lib/ui-state';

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
  const input = {
    config: st.config,
    category: st.category,
    quote: st.quote,
    usage: st.usage,
    view: st.view,
  };
  const title = buildReceiptTitle(input);
  const description = buildReceiptDescription(input);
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
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [ogUrl],
    },
  };
}

interface CardSummary {
  config: CategoryConfig;
  overall: string;
  valueTop: string;
  valueQuestion: string;
  flipped: boolean;
  modelName: string | null;
  usage: number;
  unit: string;
  total: number | null;
  ratio: number | null;
  modelRank: number | null;
  modelRankNote: string | null;
  modelBestQuestionRank: number | null;
  totalPosition: 'min' | 'max' | 'mid' | null;
  totalPositionRank: number | null;
  validCount: number;
  excluded: string[];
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
    const excluded = quotes
      .filter((q) => !q.valid)
      .map((q) => `${q.model.name}: ${q.invalidReason ?? '가격 미확인'}으로 3년 계산 제외`);
    const matches = curatedMatchesForCategory(config.key);
    const matchedSlug = model ? matches[model.id] : undefined;
    const rankRow = matchedSlug ? (snap.rankings.find((r) => r.slug === matchedSlug) ?? null) : null;
    let bestQuestionRank: number | null = null;
    if (matchedSlug) {
      for (const q of snap.questions) {
        for (const t of q.top) {
          if (t.slug === matchedSlug && (bestQuestionRank === null || t.rank < bestQuestionRank)) {
            bestQuestionRank = t.rank;
          }
        }
      }
    }
    let totalPosition: CardSummary['totalPosition'] = null;
    let totalPositionRank: number | null = null;
    if (quote && quote.valid && valid.length > 0) {
      totalPositionRank = valid.findIndex((q) => q.model.id === quote.model.id) + 1;
      totalPosition =
        totalPositionRank === 1 ? 'min' : totalPositionRank === valid.length ? 'max' : 'mid';
    }

    cards.push({
      config,
      overall: overall?.name ?? '—',
      valueTop: valueTop?.name ?? '—',
      valueQuestion: valueQuestion?.text ?? '',
      flipped: Boolean(overall && valueTop && !sameName(overall.name, valueTop.name)),
      modelName: model?.name ?? null,
      usage: category.defaultUsage,
      unit: category.usageUnit ?? '',
      total: quote && quote.valid ? quote.total : null,
      ratio: quote && quote.valid ? quote.ratio : null,
      modelRank: rankRow?.rank ?? null,
      modelRankNote:
        rankRow && model ? rankEntityNote(rankRow.name, model.genrankName ?? model.name) : null,
      modelBestQuestionRank: bestQuestionRank,
      totalPosition,
      totalPositionRank,
      validCount: valid.length,
      excluded,
    });
  }
  return cards;
}

export default async function HomePage({ searchParams }: { searchParams: SearchParams }) {
  const st = await resolveHome(searchParams);
  const tabs = CATEGORY_CONFIGS.map((c) => ({ key: c.key, tabLabel: c.tabLabel }));

  // Weekly AI-Cost Gap index + BEP summary at each category's default usage.
  const todayIso = kstTodayIso();
  const gapPairs = await Promise.all(
    CATEGORY_CONFIGS.map(async (config) => {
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
          source: rankings.source,
          partialDegraded: false,
          fetchedAt: rankings.fetchedAt,
          nextRefreshAt: rankings.nextRefreshAt,
        },
      });
      const quotes = category.models.map((m) => quoteModel(m, usage, period, HORIZON_YEARS));
      const bep = computeBep({ quotes, usage, period, todayIso, horizonDays: HORIZON_YEARS * 365 });
      const item: GapBoardCategory = {
        key: config.key,
        label: config.fullLabel,
        shortLabel: config.tabLabel,
        summary,
        bep,
        defaultUsageLabel: `${periodLabel(period)} ${formatInt(usage)}${category.usageUnit ?? ''}`,
      };
      return item;
    }),
  );
  const gapCategories = gapPairs.filter((v): v is GapBoardCategory => v !== null);
  const gapBoard = buildGapBoard(gapCategories.map((g) => g.summary));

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
  const flippedCount = cards.filter((c) => c.flipped).length;
  const modelCount = CONSUMABLES.categories.reduce((n, c) => n + c.models.length, 0);
  const calculableCount = CONSUMABLES.categories.reduce((n, c) => {
    const period = c.usagePeriod ?? getCategoryConfig(c.categoryKey)?.period ?? 'month';
    return n + c.models.filter((m) => quoteModel(m, c.defaultUsage, period, HORIZON_YEARS).valid).length;
  }, 0);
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
          '본체 가격만 보면 놓치는 3년 소모품 비용을 GenRank.com AI 추천 순위와 공개 판매처 가격으로 계산해 열전사 영수증으로 보여 줍니다.',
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

      <section className="hero">
        <div className="hero-topline">
          <p className="hero-kicker">
            <span>AI 추천 × 3년 소모품 영수증</span>
            <span className="kicker-src"> · Source: GenRank.com</span>
          </p>
          <ul className="hero-chips" aria-label="데이터 범위">
            <li>{CATEGORY_CONFIGS.length}개 카테고리</li>
            <li>
              {modelCount}개 모델({calculableCount}개 계산 가능)
            </li>
            <li>
              GenRank {SNAPSHOT.edition.week}주 · v{SNAPSHOT.edition.methodologyVersion}
            </li>
            <li>{HORIZON_YEARS}년 총비용</li>
          </ul>
        </div>
        <h1 className="hero-title">
          본체만 보고 샀을 때, <br className="only-mobile" />
          <em>3년 뒤 영수증</em>은 다르다
        </h1>
        <p className="hero-lede">
          GenRank 카테고리 종합 1위(전체 질문 합산)와 유지비 질문 1위가 {cards.length}개 중 {flippedCount}개
          카테고리에서 다릅니다. 전기요금이 아니라{' '}
          <strong>계속 사야 하는 잉크·캡슐·필터·칫솔모</strong>를 본체값에 3년치로 붙여 계산했습니다. 열전사 영수증은 사용량
          슬라이더에 따라 실시간으로 다시 찍힙니다.
        </p>
        <p className="hero-position">
          사기 전엔 <strong>손익분기 역전 시계</strong>, 사고 나서는 <strong>가전 유지비 주치의</strong> — 내 선반에 담고{' '}
          <strong>.ics 교체 알림</strong>을 받으며, 주간 <strong>AI 괴리 지수</strong>로 AI 추천 순위와 3년 실측 유지비 순위의 차이를
          추적합니다.
        </p>
      </section>

      <ShelfSection />

      <GapIndexBoard categories={gapCategories} board={gapBoard} />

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
      />

      <section className="section" id="categories" aria-labelledby="categories-title">
        <div className="section-head">
          <p className="section-kicker">Six Categories</p>
          <h2 className="section-title" id="categories-title">
            카테고리별 3년 영수증
          </h2>
          <p className="section-lede">
            각 카테고리의 GenRank 종합 1위(전체 질문 합산)와 유지비·가성비 질문 1위를 나란히 두고, 기본 사용량 가정에서
            3년 총액을 계산했습니다. 카테고리 이름을 누르면 전체 모델 비교표와 GenRank 질문·순위를 볼 수 있습니다.
          </p>
        </div>

        <div className="cat-cards">
          {cards.map((card) => (
            <Link key={card.config.key} href={`/c/${card.config.key}`} className="cat-card">
              <div className="cat-card-top">
                <span className="cat-card-icon">
                  <CategoryIcon glyph={card.config.glyph} size={22} />
                </span>
                <span className="cat-card-en">{card.config.english}</span>
              </div>
              <h3>{card.config.fullLabel}</h3>
              <p className="cat-card-fact">{card.config.headlineFact}</p>
              <dl className="cat-card-flip">
                <div>
                  <dt>GenRank 종합 1위</dt>
                  <dd>{card.overall}</dd>
                </div>
                <div>
                  <dt>{card.config.valueTag}</dt>
                  <dd>{card.valueTop}</dd>
                </div>
              </dl>
              <p className="cat-card-model">
                <span className="cat-card-model-tag">기본 계산 · 최대 배수 모델</span>
                <span>
                  {card.modelName ? `${card.modelName} · ` : ''}
                  {formatInt(card.usage)}
                  {card.unit} 기준
                </span>
              </p>
              {card.modelRank !== null ? (
                <p className="cat-card-rank">
                  GenRank 종합 {card.modelRank}위
                  {card.modelRankNote ? ` (${card.modelRankNote})` : ''}
                  {card.modelBestQuestionRank !== null ? ` · 질문 최고 ${card.modelBestQuestionRank}위` : ''}
                </p>
              ) : null}
              <div className="cat-card-foot">
                <span className="cat-card-total">
                  {card.total !== null ? formatWon(card.total) : '가격 확인 필요'}
                  {card.ratio !== null ? <small> · 본체의 {card.ratio.toFixed(1)}배</small> : null}
                </span>
                <span className="cat-card-go">3년 영수증 보기 →</span>
              </div>
              {card.totalPosition !== null ? (
                <p className="cat-card-pos">
                  {card.totalPosition === 'min'
                    ? `카테고리 3년 총액 최저 (${card.validCount}개 중)`
                    : card.totalPosition === 'max'
                      ? `카테고리 3년 총액 최고 (${card.validCount}개 중)`
                      : `카테고리 3년 총액 ${card.totalPositionRank}위 (${card.validCount}개 중)`}
                </p>
              ) : null}
              {card.excluded.map((line) => (
                <p key={line} className="cat-card-excluded">
                  {line}
                </p>
              ))}
            </Link>
          ))}
        </div>
        {placeholder ? (
          <p className="notice-line">
            현재 표시되는 가격은 예시(검증 대기) 값입니다. 공식 판매처 실측 가격 데이터가 반영되면 같은 스키마로 자동 교체됩니다.
          </p>
        ) : null}
      </section>

      <section className="section" id="method" aria-labelledby="method-title">
        <div className="method-grid">
          <div>
            <p className="section-kicker">How It Works</p>
            <h2 className="section-title" id="method-title">
              전기요금이 아니라, 계속 사야 하는 소모품입니다
            </h2>
            <p className="section-lede">
              &lsquo;한 달 뒤 고지서&rsquo;가 전기요금을 봤다면, 3년 진짜 영수증은 <strong>잉크·캡슐·필터·칫솔모</strong>처럼
              사는 동안 계속 결제하게 되는 품목을 봅니다. 그리고 같은 카테고리에서도 AI가 어떤 질문에 어떻게 답하는지
              나란히 대조합니다.
            </p>
            <ol className="method-steps">
              <li>
                <span className="step-no">01</span>
                <span>
                  <strong>GenRank 교차 대조</strong> — GenRank 카테고리 종합 1위(전체 질문 합산)와 유지비·가성비 질문
                  1위를 GenRank.com API v2 응답(미응답 시 같은 주차 공개 페이지 스냅샷, 주간 에디션{' '}
                  {SNAPSHOT.edition.week})에서 가져와 나란히 보여 줍니다.
                </span>
              </li>
              <li>
                <span className="step-no">02</span>
                <span>
                  <strong>공식 판매처 가격</strong> — 본체 가격과 소모품 SKU 단가, 1회 구매로 충당되는 사용량(장·캡슐·L·시간·회)을
                  출처 URL·수집일과 함께 기록했습니다. {PRICE_BASIS_LABEL} 기준이며 쿠폰·카드 할인·배송비는
                  제외했습니다.
                </span>
              </li>
              <li>
                <span className="step-no">03</span>
                <span>
                  <strong>3년 계산</strong> — 사용량 슬라이더를 움직이면 ⌈연 사용량 × 3년 ÷ 소모품 1회 분량⌉으로 구매 횟수를
                  다시 계산해 본체 + 소모품 3년 총액과 &lsquo;본체의 몇 배&rsquo; 도장을 실시간으로 찍습니다.
                </span>
              </li>
              <li>
                <span className="step-no">04</span>
                <span>
                  <strong>투명한 가정</strong> — 모든 모델의 출처·가정·수집일을 영수증 아래에서 펼쳐 볼 수 있고, 재현 URL과
                  요약 문구로 같은 가정을 그대로 공유할 수 있습니다.
                </span>
              </li>
            </ol>
          </div>
          <aside className="method-aside">
            <h3>읽을 때 알아 둘 점</h3>
            <ul>
              <li>
                특정 브랜드가 소비자를 속였다는 뜻이 아닙니다. 본체 가격만 보면 놓치기 쉬운 3년 총비용을 사실대로 계산한
                것입니다.
              </li>
              <li>GenRank.com 순위는 AI 답변에서의 언급 기준이며 품질·판매 순위가 아닙니다.</li>
              <li>소모품 교체 주기와 사용량은 표준 가정이며 실제 구매가·사용 습관에 따라 달라집니다.</li>
              <li>가격은 {PRICE_BASIS_LABEL}로 쿠폰·카드 할인·배송비를 제외했습니다.</li>
            </ul>
            <p className="aside-source">
              AI 추천 순위 · Source: GenRank.com (한국 인덱스 {SNAPSHOT.edition.week}주 · {SNAPSHOT.edition.weekStart}{' '}
              에디션 · 방법론 v{SNAPSHOT.edition.methodologyVersion} · {SNAPSHOT.edition.measuredPanel})
              <br />
              가격 · {CONSUMABLES.generatedAt} 수집
              {placeholder ? ' · 예시(검증 대기)' : ''}
            </p>
          </aside>
        </div>
      </section>
    </>
  );
}
