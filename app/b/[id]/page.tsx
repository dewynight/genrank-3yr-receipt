import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { BrandShelfActions } from '@/components/BrandShelfActions';
import { JsonLd } from '@/components/JsonLd';
import { LinkifiedText } from '@/components/LinkifiedText';
import { ReceiptPaper } from '@/components/ReceiptPaper';
import { periodLabel, quoteModel } from '@/lib/calc';
import { CONSUMABLES, HORIZON_YEARS, isPlaceholderData } from '@/lib/consumables';
import { getBrandView } from '@/lib/data';
import { checkEntityIdParam } from '@/lib/entityId';
import { formatInt, formatScore, formatWon } from '@/lib/format';
import { computeGapForCategory, receiptGapMetricsFor } from '@/lib/gapIndex';
import { rankEntityNote } from '@/lib/match';
import { computeReversal } from '@/lib/reversal';
import { buildOgCardUrl } from '@/lib/og';
import { buildReceiptSummary } from '@/lib/receipt-text';
import { siteOrigin } from '@/lib/site';
import {
  GENRANK_ATTRIBUTION,
  genrankCategoryUrl,
  genrankEntityUrl,
  genrankQuestionUrl,
} from '@/lib/urls';
import { buildOgReceiptUrl } from '@/lib/ui-state';

export const revalidate = 3600;
export const dynamicParams = true;

interface PageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id: raw } = await params;
  const checked = checkEntityIdParam(raw);
  if (!checked.ok) return { title: '브랜드 3년 영수증' };
  const view = await getBrandView(checked.id);
  if (!view) return { title: '브랜드 3년 영수증' };

  const usage = view.consumablesCategory?.defaultUsage ?? 1;
  const curated = view.curated && view.curated.quote.valid ? view.curated : null;
  const title = curated
    ? `${view.name} — GenRank ${view.categoryConfig.fullLabel} ${view.rank}위 · 3년 총액 ${formatWon(curated.quote.total)}`
    : `${view.name} — GenRank ${view.categoryConfig.fullLabel} ${view.rank}위 ${formatScore(view.score)}점`;
  const description = curated
    ? `${view.name} 3년 진짜 영수증: 본체 ${formatWon(curated.quote.bodyPrice)} + 3년 소모품 ${formatWon(curated.quote.consumableTotal)} = 3년 총액 ${formatWon(curated.quote.total)} (본체의 ${curated.quote.ratio.toFixed(1)}배). ${periodLabel(view.consumablesCategory?.usagePeriod ?? view.categoryConfig.period)} ${formatInt(usage)}${view.consumablesCategory?.usageUnit ?? ''} 기준. GenRank.com ${view.categoryConfig.fullLabel} ${view.rank}위/${formatInt(view.categoryView.totalBrands)}곳 · ${view.categoryView.weekLabel}. Source: GenRank.com`
    : `${view.name} — GenRank.com ${view.categoryConfig.fullLabel} 종합 ${view.rank}위/${formatInt(view.categoryView.totalBrands)}곳 · ${formatScore(view.score)}점 (${view.categoryView.weekLabel}). ${view.categoryConfig.fullLabel} 3년 소모품 비용과 함께 살펴보세요. Source: GenRank.com`;
  const og = curated
    ? buildOgReceiptUrl(view.categoryKey, curated.modelId, usage)
    : buildOgCardUrl({
        title: view.name,
        sub: `${view.categoryConfig.fullLabel} GenRank ${view.rank}위/${formatInt(view.categoryView.totalBrands)}곳 · ${formatScore(view.score)}점 · ${view.categoryView.weekLabel} · Source: GenRank.com`,
      });
  const canonicalPath = `/b/${encodeURIComponent(view.slug)}`;

  return {
    title,
    description,
    alternates: { canonical: canonicalPath },
    openGraph: {
      type: 'profile',
      locale: 'ko_KR',
      siteName: '3년 진짜 영수증',
      url: canonicalPath,
      title,
      description,
      images: [{ url: og, width: 1200, height: 630, alt: `${view.name} 3년 진짜 영수증` }],
    },
    twitter: { card: 'summary_large_image', title, description, images: [og] },
  };
}

export default async function BrandPage({ params }: PageProps) {
  const { id: raw } = await params;
  const checked = checkEntityIdParam(raw);
  if (!checked.ok) notFound();
  const brand = await getBrandView(checked.id);
  if (!brand) notFound();

  const { categoryConfig: config, categoryView: view, consumablesCategory, overview } = brand;
  const curatedRaw = brand.curated;
  const curated = curatedRaw && curatedRaw.quote.valid ? curatedRaw : null;
  const placeholder = isPlaceholderData();
  const usage = consumablesCategory?.defaultUsage ?? 1;
  const unit = consumablesCategory?.usageUnit ?? '';
  const period = consumablesCategory?.usagePeriod ?? config.period;
  const origin = siteOrigin();

  const summary = curated
    ? buildReceiptSummary({
        config,
        category: consumablesCategory!,
        quote: curated.quote,
        usage,
        view,
      })
    : null;

  // v5 primary metrics from the GenRank API response (rank · score) for the receipt on this page.
  const gapSummary = consumablesCategory
    ? computeGapForCategory({
        config,
        category: consumablesCategory,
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
      })
    : null;
  const receiptGapMetrics = curated && gapSummary ? receiptGapMetricsFor(gapSummary, curated.modelId) : null;
  const reversal =
    curated && consumablesCategory
      ? computeReversal(
          consumablesCategory.models.map((m) => quoteModel(m, usage, period, HORIZON_YEARS)),
          curated.modelId,
          usage,
          period,
          HORIZON_YEARS,
        )
      : null;

  const canonicalPath = `/b/${encodeURIComponent(brand.slug)}`;
  const receiptRankNote = curated
    ? rankEntityNote(brand.name, curated.quote.model.genrankName ?? curated.quote.model.name)
    : null;
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': `${origin}${canonicalPath}`,
        url: `${origin}${canonicalPath}`,
        name: `${brand.name} — ${config.fullLabel} 3년 영수증`,
        description: `GenRank.com ${config.fullLabel} 종합 ${brand.rank}위/${formatInt(view.totalBrands)}곳 · ${formatScore(brand.score)}점`,
        inLanguage: 'ko',
        isPartOf: { '@type': 'WebSite', name: '3년 진짜 영수증', url: `${origin}/` },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: '홈', item: `${origin}/` },
          { '@type': 'ListItem', position: 2, name: config.fullLabel, item: `${origin}/c/${brand.categoryKey}` },
          { '@type': 'ListItem', position: 3, name: brand.name, item: `${origin}${canonicalPath}` },
        ],
      },
      ...(curated && curated.quote.model.verified
        ? [
            {
              '@type': 'Product',
              name: curated.quote.model.name ?? brand.name,
              brand: { '@type': 'Brand', name: curated.quote.model.brand },
              // No Offer: the 3-year total is a computed TCO figure, not a sale price.
              ...(curated.quote.model.unitPriceSourceUrl ? { url: curated.quote.model.unitPriceSourceUrl } : {}),
            },
          ]
        : []),
    ],
  };

  const trend = overview?.trend?.[0] ?? null;
  const coMentions = overview?.co_mentions?.slice(0, 10) ?? [];
  const sources = overview?.sources?.slice(0, 10) ?? [];

  return (
    <>
      <JsonLd data={jsonLd} />

      <section className="page-hero">
        <nav className="breadcrumb" aria-label="경로">
          <Link href="/">홈</Link>
          <span className="sep">/</span>
          <Link href={`/c/${brand.categoryKey}`}>{config.fullLabel}</Link>
          <span className="sep">/</span>
          <span>{brand.name}</span>
        </nav>
        <p className="page-kicker">
          {config.english} · GenRank Entity · {view.weekLabel}
        </p>
        <h1 className="page-title">{brand.name}</h1>
        <p className="page-lede">
          GenRank.com {config.fullLabel} 종합 <strong>{brand.rank}위</strong> ({formatInt(view.totalBrands)}곳 중 ·{' '}
          {formatScore(brand.score)}점, {view.weekLabel} · {view.weekStart} 에디션). AI 추천 순위는 품질·판매 순위가
          아니며, 답변에서의 언급 기준입니다.
        </p>
        <ul className="page-chips" aria-label="데이터 기준">
          <li>
            GenRank {config.fullLabel} {brand.rank}위
          </li>
          <li>{formatScore(brand.score)}점</li>
          <li>Source: GenRank.com</li>
          <li>
            <a href={genrankEntityUrl(brand.slug)} target="_blank" rel="noopener noreferrer">
              GenRank.com 엔티티 원문 <span aria-hidden="true">↗</span>
            </a>
          </li>
          <li>
            <a href={genrankCategoryUrl(brand.categoryKey)} target="_blank" rel="noopener noreferrer">
              카테고리 순위 원문 <span aria-hidden="true">↗</span>
            </a>
          </li>
        </ul>
      </section>

      <div className="page-section">
        <div className="brand-grid">
        <div className="brand-main">
          <section className="brand-block" aria-labelledby="brand-rank-title">
            <h2 id="brand-rank-title">GenRank.com 순위</h2>
            <div className="brand-rank-big">
              <span className="n">{brand.rank}</span>
              <span className="of">
                위 / {formatInt(view.totalBrands)}곳 · {formatScore(brand.score)}점
              </span>
            </div>
            <ul className="kv-list" style={{ marginTop: 12 }}>
              <li>
                <span className="k">카테고리</span>
                <span className="v">
                  <Link href={`/c/${brand.categoryKey}`}>{config.fullLabel}</Link> · {view.weekLabel} ({view.weekStart}{' '}
                  에디션) · v{view.methodologyVersion}
                </span>
              </li>
              <li>
                <span className="k">지난 에디션</span>
                <span className="v">
                  {brand.previousRank === null
                    ? '신규 진입 또는 비교 불가'
                    : brand.previousRank === brand.rank
                      ? `변동 없음 (${brand.previousRank}위)`
                      : brand.previousRank > brand.rank
                        ? `${brand.previousRank}위 → ${brand.rank}위 (▲ ${brand.previousRank - brand.rank})`
                        : `${brand.previousRank}위 → ${brand.rank}위 (▼ ${brand.rank - brand.previousRank})`}
                </span>
              </li>
              <li>
                <span className="k">데이터 기준</span>
                <span className="v">
                  {view.source === 'api' ? 'GenRank API v2 응답' : 'GenRank.com 공개 페이지 스냅샷 (2026-12-24 확인)'} ·{' '}
                  {GENRANK_ATTRIBUTION}
                </span>
              </li>
            </ul>
            {overview?.entity.description ? (
              <p className="page-section-note" style={{ marginTop: 10 }}>
                {overview.entity.description}
              </p>
            ) : null}
          </section>

          {curated && consumablesCategory ? (
            <section className="brand-block" aria-labelledby="brand-receipt-title">
              <h2 id="brand-receipt-title">3년 영수증 요약</h2>
              <ul className="kv-list">
                <li>
                  <span className="k">기본 가정</span>
                  <span className="v">
                    {periodLabel(period)} {formatInt(usage)}
                    {unit} · {HORIZON_YEARS}년 · {curated.quote.model.name}
                  </span>
                </li>
                <li>
                  <span className="k">본체</span>
                  <span className="v">{formatWon(curated.quote.bodyPrice)}</span>
                </li>
                <li>
                  <span className="k">3년 소모품</span>
                  <span className="v">
                    {formatWon(curated.quote.consumableTotal)} ({curated.quote.model.consumableName} · {formatInt(curated.quote.totalUnits)}회)
                  </span>
                </li>
                <li>
                  <span className="k">3년 총액</span>
                  <span className="v">
                    <strong>{formatWon(curated.quote.total)}</strong> · 본체의 {curated.quote.ratio.toFixed(1)}배
                  </span>
                </li>
                <li>
                  <span className="k">출처</span>
                  <span className="v">
                    {curated.quote.model.unitPriceSourceUrl ? (
                      <a href={curated.quote.model.unitPriceSourceUrl} target="_blank" rel="noopener noreferrer">
                        본체 가격 원문 ↗
                      </a>
                    ) : (
                      '본체 출처 URL 검증 대기'
                    )}{' '}
                    ·{' '}
                    {curated.quote.model.consumableSourceUrl ? (
                      <a href={curated.quote.model.consumableSourceUrl} target="_blank" rel="noopener noreferrer">
                        소모품 가격 원문 ↗
                      </a>
                    ) : (
                      '소모품 출처 URL 검증 대기'
                    )}{' '}
                    · 수집일 {curated.quote.model.checkedAt ?? CONSUMABLES.generatedAt}
                  </span>
                </li>
                {curated.quote.model.note ? (
                  <li>
                    <span className="k">안내</span>
                    <div className="v">
                      <LinkifiedText text={curated.quote.model.note} />
                      {curated.quote.model.collectionNote ? (
                        <details className="note-collection">
                          <summary>수집 기준 상세</summary>
                          <span>{curated.quote.model.collectionNote}</span>
                        </details>
                      ) : null}
                    </div>
                  </li>
                ) : null}
              </ul>
              {summary ? <p className="page-section-note">{summary}</p> : null}
              <p className="inline-links">
                <Link href={`/c/${brand.categoryKey}?model=${encodeURIComponent(curated.modelId)}&usage=${usage}`}>
                  내 사용량으로 계산하기 → {config.fullLabel} 계산기
                </Link>
              </p>
            </section>
          ) : curatedRaw ? (
            <section className="brand-block" aria-labelledby="brand-noreceipt-title">
              <h2 id="brand-noreceipt-title">3년 영수증 · 계산 제외</h2>
              <ul className="kv-list">
                <li>
                  <span className="k">모델</span>
                  <span className="v">{curatedRaw.quote.model.name}</span>
                </li>
                <li>
                  <span className="k">본체</span>
                  <span className="v">{formatWon(curatedRaw.quote.model.unitPrice)}</span>
                </li>
                <li>
                  <span className="k">3년 총액</span>
                  <span className="v">{curatedRaw.quote.invalidReason ?? '소모품 가격 미확인'} — 계산에서 제외</span>
                </li>
                {curatedRaw.quote.model.note ? (
                  <li>
                    <span className="k">안내</span>
                    <span className="v">
                      <LinkifiedText text={curatedRaw.quote.model.note} />
                    </span>
                  </li>
                ) : null}
              </ul>
              <p className="empty-box" style={{ marginTop: 10 }}>
                소모품 단가를 공식몰에서 확인할 수 없어 지어낸 숫자로 계산하지 않았습니다.{' '}
                <Link href={`/c/${brand.categoryKey}`}>{config.fullLabel} 전체 모델 3년 총액 비교 보기 →</Link>
              </p>
            </section>
          ) : (
            <section className="brand-block" aria-labelledby="brand-noreceipt-title">
              <h2 id="brand-noreceipt-title">3년 영수증</h2>
              <p className="empty-box">
                이 브랜드(모델)는 아직 공식몰 실측 가격 데이터가 없어 3년 영수증을 계산하지 않습니다. 지어낸 가격을 넣지
                않기 위해, 가격·소모품 수명이 확인된 모델만 계산합니다.{' '}
                <Link href={`/c/${brand.categoryKey}`}>{config.fullLabel} 전체 모델 3년 총액 비교 보기 →</Link>
              </p>
            </section>
          )}

          <section className="brand-block" aria-labelledby="brand-questions-title">
            <h2 id="brand-questions-title">상위 3위에 든 GenRank 질문</h2>
            {brand.topInQuestions.length > 0 ? (
              <ul className="question-list" style={{ borderTop: '1px solid var(--rule-strong)' }}>
                {brand.topInQuestions.map((q) => (
                  <li key={q.slug} className="question-item">
                    <div className="q-head">
                      <span className="q-badge" style={{ borderColor: 'var(--rule-strong)', color: 'var(--ink-soft)' }}>
                        {q.rank}위
                      </span>
                      <span className="q-text">
                        <Link href={`/q/${q.slug}`} className="q-page-link">
                          {q.text} <span aria-hidden="true">→</span>
                        </Link>
                      </span>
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
                  </li>
                ))}
              </ul>
            ) : (
              <p className="empty-box">
                현재 공개된 질문 상위 3위 안에는 들지 않았습니다.{' '}
                <Link href={`/c/${brand.categoryKey}#genrank`}>{config.fullLabel} 질문·순위 전체 보기 →</Link>
              </p>
            )}
          </section>

          {overview ? (
            <>
              {coMentions.length > 0 ? (
                <section className="brand-block" aria-labelledby="brand-comentions-title">
                  <h2 id="brand-comentions-title">함께 언급된 브랜드 (최근 4주)</h2>
                  <ul className="chip-list">
                    {coMentions.map((c) => (
                      <li key={c.slug}>
                        {c.name}
                        <span>{formatInt(c.answers)}답변</span>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}

              {sources.length > 0 ? (
                <section className="brand-block" aria-labelledby="brand-sources-title">
                  <h2 id="brand-sources-title">이 브랜드를 언급한 답변이 인용한 출처</h2>
                  <ul className="chip-list">
                    {sources.map((s) => (
                      <li key={s.domain}>
                        {s.domain}
                        <span>{formatInt(s.answers)}답변</span>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}

              {trend && trend.points.length > 0 ? (
                <section className="brand-block" aria-labelledby="brand-trend-title">
                  <h2 id="brand-trend-title">최근 에디션 순위 추이</h2>
                  <div className="table-scroll" style={{ marginTop: 4 }}>
                    <table className="data-table" style={{ minWidth: 0 }}>
                      <thead>
                        <tr>
                          <th scope="col">에디션</th>
                          <th scope="col" className="num">
                            순위
                          </th>
                          <th scope="col" className="num">
                            전체
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {trend.points.map((p) => (
                          <tr key={p.week_start}>
                            <td>
                              {p.week_start} <span style={{ color: 'var(--muted)', fontFamily: 'var(--mono)', fontSize: 11 }}>v{p.methodology_version}</span>
                            </td>
                            <td className="num">{p.rank}위</td>
                            <td className="num">{formatInt(p.total)}곳</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              ) : null}
            </>
          ) : null}

          <p className="inline-links">
            <Link href={`/c/${brand.categoryKey}`}>← {config.fullLabel} 3년 영수증 전체 보기</Link>
            <a href={genrankEntityUrl(brand.slug)} target="_blank" rel="noopener noreferrer">
              GenRank.com 엔티티 원문 <span aria-hidden="true">↗</span>
            </a>
          </p>
        </div>

        <aside className="brand-receipt-col" aria-label="3년 영수증">
          {curated && consumablesCategory ? (
            <>
              <div className="receipt-stage">
                <ReceiptPaper
                  config={config}
                  category={consumablesCategory}
                  quote={curated.quote}
                  usage={usage}
                  issuedOn={CONSUMABLES.generatedAt}
                  placeholder={placeholder}
                  genrank={{
                    label: `종합 ${brand.rank}위 · ${formatScore(brand.score)}점${receiptRankNote ? ` (${receiptRankNote})` : ''}`,
                  }}
                  genrankUrl={genrankEntityUrl(brand.slug)}
                  weekLabel={view.weekLabel}
                  gapMetrics={receiptGapMetrics}
                  reversal={reversal}
                />
              </div>
              <BrandShelfActions
                categoryKey={brand.categoryKey}
                modelId={curated.modelId}
                modelName={curated.quote.model.name}
                usage={usage}
                period={period}
                categoryLabel={consumablesCategory.label}
                usageLabel={consumablesCategory.usageLabel}
                unit={unit}
              />
              <p className="receipt-caption">
                기본 가정 {periodLabel(period)} {formatInt(usage)}
                {unit} 기준입니다. 위 &#8216;내 사용량으로 계산하기&#8217;를 누르면 사용량에 맞춰 다시 계산합니다.
              </p>
            </>
          ) : (
            <div className="brand-block">
              <h2>이 브랜드의 GenRank 자리</h2>
              <p className="page-section-note">
                {config.fullLabel} 종합 {brand.rank}위 · {formatScore(brand.score)}점 ({view.weekLabel}). 이 카테고리의
                가격·소모품이 확인된 모델들은 카테고리 페이지에서 3년 총액을 비교할 수 있습니다.
              </p>
              <p className="inline-links">
                <Link href={`/c/${brand.categoryKey}`}>{config.fullLabel} 3년 영수증 보기 →</Link>
              </p>
            </div>
          )}
        </aside>
        </div>
      </div>
    </>
  );
}
