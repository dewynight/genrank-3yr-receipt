import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { JsonLd } from '@/components/JsonLd';
import { formatInt, formatScore, formatWon } from '@/lib/format';
import { buildOgCardUrl } from '@/lib/og';
import { getQuestionPageData, listQuestionSlugs } from '@/lib/questionPage';
import { siteOrigin } from '@/lib/site';
import { GENRANK_ATTRIBUTION, GENRANK_METHODOLOGY_URL } from '@/lib/urls';

export const dynamicParams = false;

interface PageProps {
  params: Promise<{ slug: string }>;
}

export function generateStaticParams() {
  return listQuestionSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const data = getQuestionPageData(slug);
  if (!data) return { title: 'GenRank 질문을 찾을 수 없습니다' };

  const topNames = data.top.map((t) => t.name).join(', ') || '상위 3곳 없음';
  const title = `${data.text} — ${data.config.fullLabel} GenRank 질문 상위 3`;
  const description = `GenRank.com ${data.weekLabel} 측정 — “${data.text}” 질문 상위 3곳: ${topNames}. ${data.config.fullLabel} 실측 모델의 3년 소모품 영수증과 함께 확인합니다. Source: GenRank.com`;
  const og = buildOgCardUrl({
    title: data.text,
    sub: `GenRank ${data.weekLabel} 질문 상위 3 · ${topNames} · Source: GenRank.com`,
  });
  const canonicalPath = `/q/${encodeURIComponent(data.slug)}`;

  return {
    title,
    description,
    alternates: { canonical: canonicalPath },
    openGraph: {
      type: 'article',
      locale: 'ko_KR',
      siteName: '3년 진짜 영수증',
      url: canonicalPath,
      title,
      description,
      images: [{ url: og, width: 1200, height: 630, alt: `${data.text} GenRank 질문` }],
    },
    twitter: { card: 'summary_large_image', title, description, images: [og] },
  };
}

export default async function QuestionPage({ params }: PageProps) {
  const { slug } = await params;
  const data = getQuestionPageData(slug);
  if (!data) notFound();

  const { config, top, models } = data;
  const origin = siteOrigin();
  const canonicalPath = `/q/${encodeURIComponent(data.slug)}`;
  const top1 = top[0] ?? null;
  const top1Model = top1?.modelId ? (models.find((m) => m.modelId === top1.modelId) ?? null) : null;
  const topNames = top.map((t) => t.name).join(', ') || '상위 3곳 없음';

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': `${origin}${canonicalPath}`,
        url: `${origin}${canonicalPath}`,
        name: `${data.text} — ${config.fullLabel} GenRank 질문`,
        description: `GenRank.com ${data.weekLabel} 측정 “${data.text}” 질문 상위 3곳: ${topNames}.`,
        inLanguage: 'ko',
        isPartOf: { '@type': 'WebSite', name: '3년 진짜 영수증', url: `${origin}/` },
        about: { '@type': 'Thing', name: `${config.fullLabel} GenRank 질문 ${data.slug}` },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: '홈', item: `${origin}/` },
          { '@type': 'ListItem', position: 2, name: config.fullLabel, item: `${origin}/c/${data.categoryKey}` },
          { '@type': 'ListItem', position: 3, name: data.text, item: `${origin}${canonicalPath}` },
        ],
      },
      {
        '@type': 'QAPage',
        mainEntity: {
          '@type': 'Question',
          name: data.text,
          answerCount: 1,
          acceptedAnswer: {
            '@type': 'Answer',
            text: `GenRank.com 한국 인덱스 ${data.weekLabel}(${data.weekStart} 에디션) 기준 “${data.text}” 질문 상위 3곳: ${topNames}. Source: GenRank.com`,
            url: data.questionUrl,
          },
        },
      },
      {
        '@type': 'ItemList',
        name: `${data.text} GenRank 상위 3`,
        itemListElement: top.map((t) => ({
          '@type': 'ListItem',
          position: t.rank,
          name: t.name,
          url: t.genrankUrl,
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
          <Link href={`/c/${data.categoryKey}`}>{config.fullLabel}</Link>
          <span className="sep">/</span>
          <span>질문</span>
        </nav>
        <p className="page-kicker">
          GENRANK QUESTION · {config.english} · {data.weekLabel}
        </p>
        <h1 className="page-title">{data.text}</h1>
        <p className="page-lede">
          GenRank.com 한국 인덱스 {data.weekLabel}({data.weekStart} 에디션 · v{data.methodologyVersion})에서 이 질문에 대한 AI
          답변 상위 3곳입니다.{' '}
          {data.questionScore !== null ? `질문 랭킹 점수 ${formatInt(data.questionScore)}` : ''}
          {data.brands !== null ? ` · 브랜드 ${formatInt(data.brands)}곳` : ''} · {config.fullLabel}{' '}
          {formatInt(data.totalBrands)}곳 중.
        </p>
        <ul className="page-chips" aria-label="데이터 기준">
          <li>
            GenRank {data.weekLabel} · {data.weekStart} 에디션 · v{data.methodologyVersion}
          </li>
          <li>Source: GenRank.com</li>
          <li>
            <a href={data.questionUrl} target="_blank" rel="noopener noreferrer">
              GenRank.com 질문 원문 <span aria-hidden="true">↗</span>
            </a>
          </li>
          <li>
            <a href={data.weekUrl} target="_blank" rel="noopener noreferrer">
              이 주차 에디션 <span aria-hidden="true">↗</span>
            </a>
          </li>
          <li>
            <Link href={`/c/${data.categoryKey}`}>{config.fullLabel} 3년 영수증 전체 →</Link>
          </li>
        </ul>
      </section>

      <section className="page-section" id="top3" aria-labelledby="top3-title">
        <div className="page-section-head">
          <h2 className="page-section-title" id="top3-title">
            이 질문의 GenRank 상위 3
          </h2>
          <span className="page-section-tag">
            {data.weekLabel} 측정 · {data.weekStart} 에디션 · {GENRANK_ATTRIBUTION}
          </span>
        </div>
        <p className="page-section-note">
          질문별 상위 3곳은 GenRank.com 공개 페이지 스냅샷({data.weekLabel} · {data.weekStart} 에디션 · v
          {data.methodologyVersion}, {data.capturedAt} 확인) 기준입니다. GenRank.com 순위는 AI 답변에서의 언급 기준이며 품질·판매
          순위가 아닙니다.
        </p>

        {top.length > 0 ? (
          <ol className="rank-list q-top-page">
            {top.map((t) => (
              <li key={t.slug} className={t.rank <= 3 ? 'top' : undefined}>
                <span className="r-no">{t.rank}</span>
                <span className="r-name">
                  {t.hasBrandPage ? <Link href={`/b/${t.slug}`}>{t.name}</Link> : t.name}
                  {t.modelId ? (
                    <span className="q-top-model-tag">
                      실측 모델 · 3년 {formatWon(t.modelTotal)}
                    </span>
                  ) : null}
                </span>
                <span className="r-meta">
                  {t.entityRank !== null ? `종합 ${t.entityRank}위 · ${formatScore(t.entityScore)}점 · ` : ''}
                  이 질문 {t.rank}위
                  <a className="row-origin-link" href={t.genrankUrl} target="_blank" rel="noopener noreferrer">
                    GenRank.com 원문 보기 <span aria-hidden="true">↗</span>
                    <span className="row-week-tag">· {data.weekLabel} 측정</span>
                  </a>
                </span>
                {t.reversalLine ? <span className="q-top-rev">역전 시점 — {t.reversalLine}</span> : null}
              </li>
            ))}
          </ol>
        ) : (
          <p className="empty-box">이 질문의 공개 페이지 상위 3곳 데이터가 아직 없습니다.</p>
        )}

        {top1 && top1Model ? (
          <div className="q-top-receipt" aria-label="질문 1위의 3년 영수증">
            <p className="q-top-receipt-k">질문 1위 {top1.name} — 3년 진짜 영수증</p>
            <p className="q-top-receipt-v">
              {top1Model.modelName} 3년 총액 <strong>{formatWon(top1Model.total)}</strong> (본체의{' '}
              {top1Model.ratio.toFixed(1)}배) · {top1Model.reversalLine}
            </p>
            <p className="q-top-receipt-links">
              <Link href={`/c/${data.categoryKey}?model=${encodeURIComponent(top1Model.modelId)}&usage=${data.defaultUsage}#top`}>
                내 사용량으로 계산하기 → {config.fullLabel} 계산기
              </Link>
              {top1.hasBrandPage ? <Link href={`/b/${top1.slug}`}>질문 1위 브랜드 페이지 →</Link> : null}
            </p>
          </div>
        ) : null}
      </section>

      <section className="page-section" id="models" aria-labelledby="q-models-title">
        <div className="page-section-head">
          <h2 className="page-section-title" id="q-models-title">
            {config.fullLabel} 실측 모델 3년 영수증
          </h2>
          <span className="page-section-tag">
            기본 가정 {data.usageLabel} {formatInt(data.defaultUsage)}
            {data.usageUnit} · {configuredPeriodLabel(data.config.period)} · {data.weekLabel} 순위
          </span>
        </div>
        <p className="page-section-note">
          공식몰·공식 판매처 실측 가격으로 계산한 3년 총액(본체 + 소모품 × 3년)과 GenRank 종합 순위를 나란히 둡니다. 모든 가격은
          제조사 공식몰·공식 판매처 표시가 기준이며 쿠폰·카드 할인·배송비는 제외했습니다. GenRank 순위는 AI 답변에서의 언급
          기준이고 품질·판매 순위가 아닙니다.
        </p>

        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">3년 총액</th>
                <th scope="col">모델</th>
                <th scope="col" className="num">
                  본체
                </th>
                <th scope="col" className="num">
                  3년 소모품
                </th>
                <th scope="col" className="num">
                  3년 총액
                </th>
                <th scope="col" className="num">
                  본체 대비
                </th>
                <th scope="col">GenRank 원문 · 측정 주</th>
              </tr>
            </thead>
            <tbody>
              {models.map((m, i) => (
                <tr key={m.modelId}>
                  <td className={`rank-cell ${i === 0 ? 'top' : ''}`}>{i + 1}</td>
                  <td className="model-cell">
                    <strong>
                      <Link href={`/c/${data.categoryKey}?model=${encodeURIComponent(m.modelId)}&usage=${data.defaultUsage}#top`}>
                        {m.modelName}
                      </Link>
                    </strong>
                    {m.questionTopRank !== null ? <em className="tag-demo">이 질문 {m.questionTopRank}위</em> : null}
                    <span>
                      {m.type ?? ''}
                      {m.genrankRank !== null
                        ? ` · GenRank 종합 ${m.genrankRank}위${m.genrankScore !== null ? ` (${formatScore(m.genrankScore)}점)` : ''}`
                        : ' · GenRank 상위 30위 밖'}
                    </span>
                    {m.reversalLine ? <span className="q-model-rev">역전 시점 — {m.reversalLine}</span> : null}
                  </td>
                  <td className="num">{formatWon(m.bodyPrice)}</td>
                  <td className="num">{formatWon(m.consumableTotal)}</td>
                  <td className="num">
                    <strong>{formatWon(m.total)}</strong>
                  </td>
                  <td className="num">본체의 {m.ratio.toFixed(1)}배</td>
                  <td className="src-cell">
                    {m.genrankUrl ? (
                      <a href={m.genrankUrl} target="_blank" rel="noopener noreferrer">
                        GenRank.com 원문 보기 <span aria-hidden="true">↗</span>
                        <span className="row-week-tag">· {data.weekLabel} 측정</span>
                      </a>
                    ) : (
                      <a href={data.categoryUrl} target="_blank" rel="noopener noreferrer">
                        카테고리 원문 보기 <span aria-hidden="true">↗</span>
                        <span className="row-week-tag">· {data.weekLabel} 측정</span>
                      </a>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="inline-links">
          <a href={data.categoryUrl} target="_blank" rel="noopener noreferrer">
            GenRank.com {config.fullLabel} 카테고리 원문 <span aria-hidden="true">↗</span>
          </a>
          <a href={GENRANK_METHODOLOGY_URL} target="_blank" rel="noopener noreferrer">
            GenRank.com 방법론 <span aria-hidden="true">↗</span>
          </a>
        </p>
      </section>

      <section className="page-section" id="siblings" aria-labelledby="siblings-title">
        <div className="page-section-head">
          <h2 className="page-section-title" id="siblings-title">
            {config.fullLabel}의 다른 GenRank 질문
          </h2>
          <span className="page-section-tag">
            질문 {data.siblings.length}개 · {data.weekLabel}
          </span>
        </div>
        <ul className="question-list q-siblings">
          {data.siblings.map((q) => (
            <li key={q.slug} className={`question-item ${q.isValue ? 'is-value' : ''}`}>
              <div className="q-head">
                {q.isValue ? <span className="q-badge">{config.valueTag}</span> : null}
                <span className="q-text">
                  {q.slug === data.slug ? (
                    <span className="q-current" aria-current="page">
                      {q.text} <em>현재 질문</em>
                    </span>
                  ) : (
                    <Link href={`/q/${q.slug}`} className="q-page-link">
                      {q.text} <span aria-hidden="true">→</span>
                    </Link>
                  )}
                </span>
                {q.score !== null ? <span className="q-meta">질문 랭킹 점수 {formatInt(q.score)}</span> : null}
              </div>
            </li>
          ))}
        </ul>
        <p className="inline-links">
          <Link href={`/c/${data.categoryKey}`}>{config.fullLabel} 3년 영수증 전체 보기 →</Link>
          <Link href="/#questions">질문 전체 목록 →</Link>
          <Link href="/">홈 3년 영수증 →</Link>
        </p>
      </section>
    </>
  );
}

function configuredPeriodLabel(period: 'day' | 'month' | 'year'): string {
  return period === 'day' ? '하루' : period === 'month' ? '월' : '년';
}
