import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { JsonLd } from '@/components/JsonLd';
import { LinkifiedText } from '@/components/LinkifiedText';
import { ReceiptCalculator, type CategoryBundle } from '@/components/ReceiptCalculator';
import { quoteCategory, quoteModel, periodLabel } from '@/lib/calc';
import { CATEGORY_CONFIGS, getCategoryConfig } from '@/lib/categories';
import { PRICE_BASIS_LABEL } from '@/lib/copy';
import { CONSUMABLES, HORIZON_YEARS, getConsumablesCategory, isPlaceholderData } from '@/lib/consumables';
import { curatedMatchesForCategory, getCategoryView } from '@/lib/data';
import { editionWeekLabel, formatKstDateTime, formatKstTime } from '@/lib/dates';
import { formatInt, formatScore, formatWon } from '@/lib/format';
import { computeGapForCategory, formatGapSigned, formatWonPerScore } from '@/lib/gapIndex';
import { buildReceiptDescription } from '@/lib/receipt-text';
import { siteOrigin } from '@/lib/site';
import { findSnapshotBrand } from '@/lib/snapshot';
import {
  GENRANK_ATTRIBUTION,
  GENRANK_METHODOLOGY_URL,
  genrankCategoryUrl,
  genrankEntityUrl,
  genrankQuestionUrl,
  genrankWeekUrl,
} from '@/lib/urls';
import { buildOgReceiptUrl, resolveModelId, resolveUsage } from '@/lib/ui-state';
import { summarizeWeekly } from '@/lib/weekly';

export const revalidate = 3600;
export const dynamicParams = false;

interface PageProps {
  params: Promise<{ key: string }>;
}

export function generateStaticParams() {
  return CATEGORY_CONFIGS.map((c) => ({ key: c.key }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { key } = await params;
  const config = getCategoryConfig(key);
  const category = getConsumablesCategory(key);
  const view = await getCategoryView(key);
  if (!config || !category || !view) return { title: '카테고리를 찾을 수 없습니다' };

  const matches = curatedMatchesForCategory(key);
  const usage = resolveUsage(category, null);
  const modelId = resolveModelId(category, view, matches, null);
  const model = category.models.find((m) => m.id === modelId) ?? category.models[0];
  const quote = model ? quoteModel(model, usage, category.usagePeriod ?? config.period, HORIZON_YEARS) : null;

  const title = `${config.fullLabel} 3년 소모품 영수증 — ${category.models.length}개 모델 3년 총액 비교`;
  const description = quote
    ? buildReceiptDescription({ config, category, quote, usage, view })
    : config.description;
  const og = modelId ? buildOgReceiptUrl(key, modelId, usage) : `/api/og?mode=receipt&cat=${key}`;

  return {
    title,
    description,
    alternates: { canonical: `/c/${key}` },
    openGraph: {
      type: 'website',
      locale: 'ko_KR',
      siteName: '3년 진짜 영수증',
      url: `/c/${key}`,
      title,
      description,
      images: [{ url: og, width: 1200, height: 630, alt: `${config.fullLabel} 3년 진짜 영수증` }],
    },
    twitter: { card: 'summary_large_image', title, description, images: [og] },
  };
}

function deltaLabel(rank: number, previous: number | null): string | null {
  if (previous === null || previous === undefined) return null;
  if (previous === rank) return '—';
  if (previous > rank) return `▲ ${previous - rank}`;
  return `▼ ${rank - previous}`;
}

export default async function CategoryPage({ params }: PageProps) {
  const { key } = await params;
  const config = getCategoryConfig(key);
  const category = getConsumablesCategory(key);
  const view = await getCategoryView(key);
  if (!config || !category || !view) notFound();

  const matches = curatedMatchesForCategory(key);
  const period = category.usagePeriod ?? config.period;
  const usage = resolveUsage(category, null);
  const modelId = resolveModelId(category, view, matches, null);
  const quotesInfo = quoteCategory(category, usage, period, HORIZON_YEARS);
  const placeholder = isPlaceholderData();
  const origin = siteOrigin();

  const tabs = CATEGORY_CONFIGS.map((c) => ({ key: c.key, tabLabel: c.tabLabel }));
  const bundles: Record<string, CategoryBundle> = {};
  for (const c of CATEGORY_CONFIGS) {
    const consumables = getConsumablesCategory(c.key);
    if (!consumables) continue;
    bundles[c.key] = {
      config: c,
      consumables,
      view: c.key === key ? view : null,
      matches: curatedMatchesForCategory(c.key),
    };
  }

  const rankBySlug = new Map(view.rankings.map((r) => [r.slug, r] as const));

  const knownSlugs = new Set<string>(view.rankings.map((r) => r.slug));
  for (const r of view.questions.flatMap((q) => q.top)) knownSlugs.add(r.slug);
  const hasBrandPage = (slug: string) => knownSlugs.has(slug) || findSnapshotBrand(slug) !== null;

  const topRankings = view.rankings.slice(0, 10);
  const sortedQuotes = quotesInfo.validQuotes;
  const excludedQuotes = quotesInfo.quotes.filter((q) => !q.valid);
  const cheapest = quotesInfo.cheapest;
  const defaultModel = category.models.find((m) => m.id === modelId) ?? null;
  const defaultQuote = quotesInfo.quotes.find((q) => q.model.id === modelId) ?? null;
  const notedModels = quotesInfo.quotes.filter((q) => Boolean(q.model.note));
  const gap = computeGapForCategory({
    config,
    category,
    rankings: view.rankings,
    usage,
    period,
    years: HORIZON_YEARS,
    meta: {
      weekLabel: view.weekLabel,
      weekStart: view.weekStart,
      source: view.rankingsSource,
      partialDegraded: view.partialDegraded,
      fetchedAt: view.fetchedAt,
      nextRefreshAt: view.nextRefreshAt,
    },
  });

  // v7 — weekly rank movement (only real API previous_rank; honest baseline for snapshot).
  const weekly = summarizeWeekly({
    rankings: view.rankings.map((r) => ({ slug: r.slug, name: r.name, rank: r.rank, previousRank: r.previousRank })),
    weekLabel: view.weekLabel,
    weekStart: view.weekStart,
    previousWeekLabel: editionWeekLabel(view.previousWeek),
    source: view.rankingsSource,
    matchedSlugs: gap.rows.map((r) => r.genrankSlug).filter((v): v is string => Boolean(v)),
  });

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': `${origin}/c/${key}`,
        url: `${origin}/c/${key}`,
        name: `${config.fullLabel} 3년 소모품 영수증`,
        description: config.description,
        inLanguage: 'ko',
        isPartOf: { '@type': 'WebSite', name: '3년 진짜 영수증', url: `${origin}/` },
        about: { '@type': 'Thing', name: `${config.fullLabel} 3년 총비용 (본체 + 소모품)` },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: '홈', item: `${origin}/` },
          { '@type': 'ListItem', position: 2, name: config.fullLabel, item: `${origin}/c/${key}` },
        ],
      },
      {
        '@type': 'ItemList',
        name: `${config.fullLabel} 3년 총액 비교`,
        itemListElement: sortedQuotes.map((q, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          name: q.model.name,
          ...(q.model.verified
            ? {
                item: {
                  '@type': 'Product',
                  name: q.model.name,
                  brand: { '@type': 'Brand', name: q.model.brand },
                  // No Offer here: the 3-year total is a computed TCO figure, not a sale price.
                  ...(q.model.unitPriceSourceUrl ? { url: q.model.unitPriceSourceUrl } : {}),
                },
              }
            : {}),
        })),
      },
    ],
  };

  return (
    <>
      <JsonLd data={jsonLd} />

      <section className="page-hero">
        <nav className="breadcrumb" aria-label="경로">
          <Link href="/">홈</Link>
          <span className="sep">/</span>
          <Link href="/#categories">카테고리</Link>
          <span className="sep">/</span>
          <span>{config.fullLabel}</span>
        </nav>
        <p className="page-kicker">{config.english} · 3-Year Receipt</p>
        <h1 className="page-title">{config.fullLabel} 3년 진짜 영수증</h1>
        <p className="page-lede">{config.description}</p>
        <ul className="page-chips" aria-label="데이터 기준">
          <li>
            GenRank {view.weekLabel} · {view.weekStart} 에디션 · v{view.methodologyVersion}
          </li>
          <li>{formatInt(view.totalBrands)}곳 중 상위 순위</li>
          <li>Source: GenRank.com</li>
          <li>
            <a href={genrankCategoryUrl(key)} target="_blank" rel="noopener noreferrer">
              GenRank.com 카테고리 원문 ↗
            </a>
          </li>
        </ul>
      </section>

      <ReceiptCalculator
        tabs={tabs}
        bundles={bundles}
        initialCategoryKey={key}
        initialModelId={modelId}
        initialUsage={usage}
        horizonYears={HORIZON_YEARS}
        datasetPlaceholder={placeholder}
        issuedOn={CONSUMABLES.generatedAt}
        mode="category"
      />

      <section className="page-section" id="compare" aria-labelledby="compare-title">
        <div className="page-section-head">
          <h2 className="page-section-title" id="compare-title">
            전체 모델 {HORIZON_YEARS}년 총액 비교
          </h2>
          <span className="page-section-tag">
            기본 가정 {periodLabel(period)} {formatInt(usage)}
            {category.usageUnit ?? ''} · {HORIZON_YEARS}년 · 수집일 {CONSUMABLES.generatedAt}
          </span>
        </div>
        <p className="page-section-note">
          위 계산기에서 사용량을 바꾸면 모델별 3년 총액과 순위가 다시 계산됩니다. 아래 표는 기본 사용량 기준이며, 모든
          가격은 {PRICE_BASIS_LABEL} 기준으로 쿠폰·카드 할인·배송비를 제외했습니다.
        </p>

        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">총액 순위</th>
                <th scope="col">모델</th>
                <th scope="col" className="num">
                  본체
                </th>
                <th scope="col" className="num">
                  {HORIZON_YEARS}년 소모품
                </th>
                <th scope="col" className="num">
                  {HORIZON_YEARS}년 총액
                </th>
                <th scope="col" className="num">
                  본체 대비
                </th>
                <th scope="col">출처</th>
              </tr>
            </thead>
            <tbody>
              {sortedQuotes.map((q, i) => (
                <tr key={q.model.id} className={q.model.id === modelId ? 'is-selected' : undefined}>
                  <td className={`rank-cell ${i === 0 ? 'top' : ''}`}>{i + 1}</td>
                  <td className="model-cell">
                    <strong>
                      {q.model.name}
                      {q.model.verified === false ? <em className="tag-demo">가격 미확인</em> : null}
                    </strong>
                    <span>
                      {q.model.brand}
                      {q.model.type ? ` · ${q.model.type}` : ''} · {q.model.consumableName ?? '소모품'} (
                      {q.model.consumableYield ? `${formatInt(q.model.consumableYield)}${q.model.consumableUnit ?? ''}당` : '—'},{' '}
                      {formatInt(q.totalUnits)}회)
                      {matches[q.model.id] && rankBySlug.get(matches[q.model.id]) ? (
                        <a
                          className="row-origin-link"
                          href={genrankEntityUrl(matches[q.model.id])}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          GenRank {rankBySlug.get(matches[q.model.id])!.rank}위 원문 ↗
                          <span className="row-week-tag">· {view.weekLabel}</span>
                        </a>
                      ) : null}
                    </span>
                  </td>
                  <td className="num">{formatWon(q.bodyPrice)}</td>
                  <td className="num">{formatWon(q.consumableTotal)}</td>
                  <td className="num">
                    <strong>{formatWon(q.total)}</strong>
                  </td>
                  <td className="num">
                    <span className={`pill ${q.ratio >= 1.5 ? 'pill-red' : 'pill-green'}`}>본체의 {q.ratio.toFixed(1)}배</span>
                  </td>
                  <td className="src-cell">
                    {q.model.unitPriceSourceUrl ? (
                      <a href={q.model.unitPriceSourceUrl} target="_blank" rel="noopener noreferrer">
                        본체 ↗
                      </a>
                    ) : (
                      <span>본체 검증 대기</span>
                    )}
                    {' · '}
                    {q.model.consumableSourceUrl ? (
                      <a href={q.model.consumableSourceUrl} target="_blank" rel="noopener noreferrer">
                        소모품 ↗
                      </a>
                    ) : (
                      <span>소모품 검증 대기</span>
                    )}
                  </td>
                </tr>
              ))}
              {excludedQuotes.map((q) => (
                <tr key={q.model.id}>
                  <td className="rank-cell">—</td>
                  <td className="model-cell">
                    <strong>
                      {q.model.name}
                      <em className="tag-demo">가격 미확인</em>
                    </strong>
                    <span>
                      {q.model.brand}
                      {q.model.type ? ` · ${q.model.type}` : ''} · {q.invalidReason ?? '가격 미확인'} — 3년 총액 계산에서 제외
                    </span>
                  </td>
                  <td className="num">{formatWon(q.bodyPrice)}</td>
                  <td className="num">소모품 가격 미확인</td>
                  <td className="num">계산 제외</td>
                  <td className="num">—</td>
                  <td className="src-cell">
                    {q.model.unitPriceSourceUrl ? (
                      <a href={q.model.unitPriceSourceUrl} target="_blank" rel="noopener noreferrer">
                        본체 ↗
                      </a>
                    ) : (
                      <span>본체 검증 대기</span>
                    )}
                    {' · '}
                    <span>소모품 미확인</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {cheapest && defaultModel ? (
          <p className="page-section-note">
            3년 총액 최저는 <strong>{cheapest.model.name}</strong> ({formatWon(cheapest.total)}), 기본 선택 모델은{' '}
            <strong>{defaultModel.name}</strong>
            {defaultQuote && defaultQuote.valid ? ` (${formatWon(defaultQuote.total)} · 본체의 ${defaultQuote.ratio.toFixed(1)}배)` : ''}
            입니다. 기본 선택은 본체 대비 3년 총액 배수가 가장 큰 모델입니다.{' '}
            {excludedQuotes.length > 0
              ? `소모품 가격을 확인할 수 없는 ${excludedQuotes.length}개 모델(${excludedQuotes.map((q) => q.model.name).join(', ')})은 가짜 숫자를 넣지 않고 계산에서 제외했습니다.`
              : ''}
          </p>
        ) : null}

        {notedModels.length > 0 ? (
          <div className="model-notes">
            <h3 className="model-notes-title">모델별 안내 · 대체 기준</h3>
            <ul>
              {notedModels.map((q) => (
                <li key={q.model.id}>
                  <strong>{q.model.name}</strong>
                  <div>
                    <LinkifiedText text={q.model.note ?? ''} />
                    {q.model.collectionNote ? (
                      <details className="note-collection">
                        <summary>수집 기준 상세</summary>
                        <span>{q.model.collectionNote}</span>
                      </details>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </section>

      <section className="page-section" id="genrank" aria-labelledby="genrank-title">
        <div className="page-section-head">
          <h2 className="page-section-title" id="genrank-title">
            GenRank.com 순위와 질문
          </h2>
          <span className="page-section-tag">
            {view.weekLabel} · {view.weekStart} 에디션 · v{view.methodologyVersion} · {GENRANK_ATTRIBUTION}
          </span>
        </div>
        {weekly.headline ? <p className="weekly-line">{weekly.headline}</p> : null}
        {view.degraded && view.notice ? (
          <p className="notice-line" role="status">
            {view.notice}
          </p>
        ) : null}

        <div className="two-col">
          <div>
            <h3 className="panel-title">종합 순위 상위 10</h3>
            <p className="page-section-note">
              이 카테고리의 모든 질문에 대한 언급 점수를 합산한 순위입니다. 품질·판매 순위가 아닙니다.
            </p>
            <ol className="rank-list">
              {topRankings.map((row) => {
                const delta = deltaLabel(row.rank, row.previousRank);
                return (
                  <li key={row.slug} className={row.rank <= 3 ? 'top' : undefined}>
                    <span className="r-no">{row.rank}</span>
                    <span className="r-name">
                      {hasBrandPage(row.slug) ? <Link href={`/b/${row.slug}`}>{row.name}</Link> : row.name}
                    </span>
                    <span className="r-meta">
                      {formatScore(row.score)}점{delta ? ` · ${delta}` : ''}
                      <a
                        className="row-origin-link"
                        href={genrankEntityUrl(row.slug)}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        GenRank 원문 보기 ↗
                        <span className="row-week-tag">· {view.weekLabel} 측정</span>
                      </a>
                    </span>
                  </li>
                );
              })}
            </ol>
            <p className="inline-links">
              <a href={genrankCategoryUrl(key)} target="_blank" rel="noopener noreferrer">
                GenRank.com 카테고리 페이지 <span aria-hidden="true">↗</span>
              </a>
              <a href={genrankWeekUrl(view.weekStart, key)} target="_blank" rel="noopener noreferrer">
                이 주차 에디션 <span aria-hidden="true">↗</span>
              </a>
            </p>
          </div>

          <div>
            <h3 className="panel-title">이 지수에 들어가는 질문</h3>
            <p className="page-section-note">
              질문마다 상위 3개 브랜드를 보여 줍니다. 강조된 질문은 이 카테고리에서 &#8216;다른 답&#8217;을 보여 주는
              유지비·가성비 질문입니다.
            </p>
            <ul className="question-list">
              {view.questions.map((q) => (
                <li key={q.slug} className={`question-item ${q.isValue ? 'is-value' : ''}`}>
                  <div className="q-head">
                    {q.isValue ? <span className="q-badge">{config.valueTag}</span> : null}
                    <span className="q-text">
                      <Link href={`/q/${q.slug}`} className="q-page-link">
                        {q.text} <span aria-hidden="true">→</span>
                      </Link>
                    </span>
                    {q.score !== null ? (
                      <span className="q-meta">
                        질문 랭킹 점수 {formatInt(q.score)} · 브랜드 {formatInt(q.brands ?? 0)}곳
                      </span>
                    ) : null}
                    <a
                      className="row-origin-link"
                      href={genrankQuestionUrl(q.slug)}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      GenRank 원문 보기 ↗
                      <span className="row-week-tag">· {view.weekLabel} 측정</span>
                    </a>
                  </div>
                  {q.top.length > 0 ? (
                    <ol className="q-top">
                      {q.top.map((t) => (
                        <li key={`${q.slug}-${t.slug}`}>
                          <span className="q-rank">{t.rank}</span>
                          <span className="q-topname">
                            {hasBrandPage(t.slug) ? <Link href={`/b/${t.slug}`}>{t.name}</Link> : t.name}
                          </span>
                          {t.live ? <span className="q-live">API v2</span> : null}
                          <a
                            className="row-origin-link"
                            href={genrankEntityUrl(t.slug)}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`${t.name} GenRank 원문 보기`}
                          >
                            원문 ↗
                          </a>
                        </li>
                      ))}
                    </ol>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="gap-cat-panel" id="gap" aria-labelledby="gap-title">
          <div className="page-section-head">
            <h3 className="panel-title" id="gap-title">
              AI 착각 지수 — GenRank 종합 순위 vs 3년 실측 유지비 순위
            </h3>
            <span className="page-section-tag">
              {view.rankingsSource === 'api' ? 'API v2' : '스냅샷'} · {view.weekLabel} · 기본 {periodLabel(period)} {formatInt(usage)}
              {category.usageUnit ?? ''}
              {view.fetchedAt ? ` · 캐시 갱신 ${formatKstDateTime(view.fetchedAt)}` : ''}
              {view.nextRefreshAt ? ` · 다음 갱신 ${formatKstTime(view.nextRefreshAt)} KST` : ''}
            </span>
          </div>
          <p className="page-section-note">
            괴리 = 3년 유지비 순위(낮을수록 저렴) − GenRank 종합 순위(낮을수록 AI 상위). AI 괴리 지수 = min(100, |괴리| ÷ (비교 모델 수 −
            1) × 100). 0이면 순위가 일치하고, 100이면 모델 수 안에서 가능한 최대 괴리입니다.
            {gap.index !== null ? ` 이 카테고리의 지수는 ${gap.index}입니다.` : ''}
            {gap.unmatched.length > 0
              ? ` GenRank 순위와 매칭되지 않은 모델(${gap.unmatched.join(', ')})은 지수에서 제외했습니다.`
              : ''}
          </p>
          <div className="gap-summary-strip">
            <div>
              <span className="k">AI 착각 지수 · 측정 주 {view.weekLabel}</span>
              <strong>{gap.index ?? '—'}</strong>
              <small>
                매칭 {gap.matchedCount}/{gap.validCount}종 평균 · 0 = 순위 일치, 100 = 최대 괴리 ·{' '}
                <a href={genrankCategoryUrl(key)} target="_blank" rel="noopener noreferrer">
                  GenRank 원문 보기 ↗
                </a>
              </small>
            </div>
            <div>
              <span className="k">
                {gap.savingsBasis === 'ai-first'
                  ? 'AI 1위 대비 실측 최선 선택 3년 절감액'
                  : 'GenRank 최상위 매칭 대비 3년 절감액'}
              </span>
              <strong>
                {gap.savingsBasis === 'ai-first'
                  ? formatWon(gap.savingsVsAiTop)
                  : gap.savingsBasis === 'top-matched'
                    ? formatWon(gap.savingsVsTopMatched)
                    : '—'}
              </strong>
              <small>
                {gap.savingsBasis === 'ai-first' && gap.aiTopRow && gap.cheapest
                  ? `AI 1위 ${gap.aiTopRow.modelName} ${formatWon(gap.aiTopRow.costTotal)} − 실측 최선 ${gap.cheapest.modelName} ${formatWon(gap.cheapest.costTotal)}`
                  : gap.savingsBasis === 'top-matched' && gap.aiTopMeasured && gap.cheapest
                    ? `최상위 매칭 ${gap.aiTopMeasured.modelName} ${formatWon(gap.aiTopMeasured.costTotal)} − 실측 최선 ${gap.cheapest.modelName} ${formatWon(gap.cheapest.costTotal)} (AI 1위 ${gap.aiTop?.name ?? '—'}는 실측 표본 없음)`
                    : '매칭 모델이 없어 산출하지 않습니다'}
              </small>
            </div>
            <div>
              <span className="k">AI 점수당 3년 비용 최저</span>
              <strong>{gap.bestCostPerScore ? formatWonPerScore(gap.bestCostPerScore.costPerScore) : '—'}</strong>
              <small>
                {gap.bestCostPerScore
                  ? `${gap.bestCostPerScore.modelName} · GenRank ${gap.bestCostPerScore.genrankRank}위 ${formatScore(gap.bestCostPerScore.genrankScore)}점`
                  : 'GenRank와 매칭된 모델 없음'}
              </small>
            </div>
          </div>
          <div className="table-scroll">
            <table className="data-table gap-table">
              <thead>
                <tr>
                  <th scope="col">유지비 순위</th>
                  <th scope="col">모델</th>
                  <th scope="col" className="num">
                    3년 총액
                  </th>
                  <th scope="col" className="num">
                    GenRank 종합
                  </th>
                  <th scope="col" className="num">
                    괴리
                  </th>
                  <th scope="col" className="num">
                    AI 착각 지수
                  </th>
                  <th scope="col" className="num">
                    AI 점수당 3년 비용
                  </th>
                  <th scope="col">GenRank 원문 · 측정 주</th>
                </tr>
              </thead>
              <tbody>
                {gap.rows.map((row) => (
                  <tr key={row.modelId} className={row.isAlert ? 'is-alert' : undefined}>
                    <td className={`rank-cell ${row.costRank === 1 ? 'top' : ''}`}>{row.costRank}</td>
                    <td className="model-cell">
                      <strong>{row.modelName}</strong>
                      {row.isAiTopHeaviest ? (
                        <em className="tag-demo">AI 1위 · 유지비 최고액</em>
                      ) : row.isAlert ? (
                        <em className="tag-demo">AI 상위권 · 괴리 경보</em>
                      ) : null}
                      <span>
                        {row.matched
                          ? `GenRank ${row.genrankName ?? ''} ${row.genrankRank}위 · ${formatScore(row.genrankScore)}점`
                          : 'GenRank 상위 30위 밖(매칭 없음)'}
                      </span>
                    </td>
                    <td className="num">{formatWon(row.costTotal)}</td>
                    <td className="num">{row.matched ? `${row.genrankRank}위 · ${formatScore(row.genrankScore)}점` : '—'}</td>
                    <td className="num">{formatGapSigned(row.gap)}</td>
                    <td className="num">{row.gapIndex ?? '—'}</td>
                    <td className="num">{row.matched ? formatWonPerScore(row.costPerScore) : '—'}</td>
                    <td className="src-cell">
                      {row.genrankUrl ? (
                        <a href={row.genrankUrl} target="_blank" rel="noopener noreferrer">
                          GenRank 원문 보기 ↗
                          <span className="row-week-tag">· {view.weekLabel} 측정</span>
                        </a>
                      ) : (
                        <a href={genrankCategoryUrl(key)} target="_blank" rel="noopener noreferrer">
                          카테고리 원문 ↗
                          <span className="row-week-tag">· {view.weekLabel} 측정</span>
                        </a>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="page-section" id="method" aria-labelledby="method-title">
        <div className="page-section-head">
          <h2 className="page-section-title" id="method-title">
            계산 방법과 면책
          </h2>
          <span className="page-section-tag">{GENRANK_ATTRIBUTION}</span>
        </div>
        <div className="two-col">
          <div>
            <ul className="method-steps">
              <li>
                <span className="step-no">01</span>
                <span>
                  <strong>연 사용량</strong> = {periodLabel(period)} {formatInt(usage)}
                  {category.usageUnit ?? ''} × {period === 'day' ? '365일' : period === 'month' ? '12개월' : '1년'} ×{' '}
                  {HORIZON_YEARS}년
                </span>
              </li>
              <li>
                <span className="step-no">02</span>
                <span>
                  <strong>{HORIZON_YEARS}년 소모품 구매 횟수</strong> = ⌈연 사용량 × {HORIZON_YEARS} ÷ 소모품 1회 분량⌉.
                  1·2·3년차 금액은 누적 반올림으로 나눕니다.
                </span>
              </li>
              <li>
                <span className="step-no">03</span>
                <span>
                  <strong>{HORIZON_YEARS}년 총액</strong> = 본체 가격 + 소모품 단가 × 구매 횟수. 모든 모델에 같은 사용량
                  가정을 적용합니다.
                </span>
              </li>
            </ul>
          </div>
          <aside className="method-aside">
            <h3>면책</h3>
            <ul>
              <li>특정 브랜드의 의도나 품질을 평가하지 않습니다. 3년 총비용을 사실대로 계산한 것입니다.</li>
              <li>가격은 {PRICE_BASIS_LABEL} 기준으로 쿠폰·카드 할인·배송비를 제외했으며 변동될 수 있습니다.</li>
              <li>소모품 교체 주기와 사용량은 표준 가정이며 실제 사용 습관에 따라 달라집니다.</li>
              <li>GenRank.com 순위는 AI 답변에서의 언급 기준이며 품질·판매 순위가 아닙니다.</li>
              <li>
                <a href={GENRANK_METHODOLOGY_URL} target="_blank" rel="noopener noreferrer">
                  GenRank.com 방법론 <span aria-hidden="true">↗</span>
                </a>
              </li>
            </ul>
            <p className="aside-source">
              가격 수집일 {CONSUMABLES.generatedAt}
              {placeholder ? ' · 현재 예시(검증 대기) 데이터' : ''} · {CONSUMABLES.currency}
            </p>
          </aside>
        </div>

        <p className="inline-links">
          <Link href="/#categories">다른 카테고리 3년 영수증 보기 →</Link>
        </p>
      </section>
    </>
  );
}
