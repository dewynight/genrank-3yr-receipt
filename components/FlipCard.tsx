import type { CategoryConfig } from '@/lib/categories';
import type { CategoryView, FlipQuoteView } from '@/lib/data';
import { formatInt, formatScore, formatWon } from '@/lib/format';
import { genrankCategoryUrl, genrankQuestionUrl } from '@/lib/urls';

export interface FlipCardProps {
  config: CategoryConfig;
  view: CategoryView | null;
  loading?: boolean;
  /** e.g. "월 100장 기준" — the default usage the two 3-year totals are computed at. */
  basisLabel?: string | null;
}

function QuoteBlock({ quote, reason }: { quote: FlipQuoteView | null; reason: string | null }) {
  if (!quote) {
    return (
      <div className="flip-quote flip-quote-none">
        <div className="flip-quote-meta">3년 계산 데이터 없음</div>
        <div className="flip-quote-reason">{reason ?? '공식 가격 실측 대상 모델 아님'}</div>
      </div>
    );
  }
  const meta = [quote.modelType, quote.basisNote].filter(Boolean).join(' · ');
  return (
    <div className="flip-quote">
      <div className="flip-quote-meta">
        {meta || '수록 모델'}
        {quote.substitute ? ` · 대체 수록: ${quote.modelName}` : ''}
      </div>
      <div className="flip-quote-figures">
        <span className="flip-quote-total">3년 {formatWon(quote.total)}</span>
        <span className="flip-quote-ratio">본체의 {quote.ratio.toFixed(1)}배</span>
      </div>
    </div>
  );
}

export function FlipCard({ config, view, loading = false, basisLabel = null }: FlipCardProps) {
  if (!view) {
    return (
      <section className="flip-card flip-card-loading" aria-label="GenRank 대조" aria-busy="true">
        <div className="flip-head">
          <span className="flip-kicker">GENRANK CROSS-CHECK</span>
          <span className="flip-week">GenRank 데이터 불러오는 중…</span>
        </div>
        <div className="flip-skeleton">
          <span />
          <span />
        </div>
      </section>
    );
  }

  const overall = view.overallTop;
  const valueQ = view.valueQuestion;
  const valueTop = view.valueTop;
  if (!overall || !valueTop || !valueQ) return null;

  const runnerUps = valueQ.top.slice(1, 3);
  const sourceLabel =
    view.source === 'snapshot'
      ? '공개 페이지 스냅샷'
      : view.degraded
        ? 'API v2 · 일부 스냅샷'
        : 'API v2';

  let badgeText: string;
  if (!view.flipped) {
    badgeText = '같음 — 질문을 바꿔도 1위가 같습니다';
  } else if (
    view.overallQuote &&
    view.valueQuote &&
    view.flipTotalDiff !== null &&
    view.flipTotalRatio !== null
  ) {
    if (view.flipTotalDiff === 0) {
      badgeText = '역전 — 질문 바꾸면 1위가 다르고, 3년 총액은 같습니다';
    } else if (view.flipCheaperSide === 'value') {
      badgeText = `역전 — 질문 바꾸면 1위도, 3년 총액도 ${view.flipTotalRatio.toFixed(1)}배 차이 (${formatInt(view.flipTotalDiff)}원)`;
    } else {
      badgeText = `역전 — 질문 바꾸면 1위가 다릅니다 · 3년 총액 차이 ${formatInt(view.flipTotalDiff)}원`;
    }
  } else {
    badgeText = '역전 — 질문을 바꾸면 1위가 다릅니다';
  }

  const noteParts: string[] = [];
  if (view.flipped) {
    if (view.overallQuote && view.valueQuote && view.flipCheaperSide && view.flipTotalDiff !== null) {
      const cheaper = view.flipCheaperSide === 'value' ? view.valueQuote : view.overallQuote;
      const basis = basisLabel ? `${basisLabel} ` : '';
      noteParts.push(
        `${basis}3년 총액은 ${cheaper.modelName} 쪽이 ${formatInt(view.flipTotalDiff)}원 적습니다.`,
      );
    } else {
      noteParts.push('GenRank 카테고리 종합 1위(전체 질문 합산)와 유지비 질문 1위가 서로 다릅니다.');
    }
  } else {
    noteParts.push('이 카테고리는 질문을 바꿔도 1위가 같습니다. 3년 소모품 비용은 영수증에서 확인하세요.');
  }

  return (
    <section
      className={`flip-card ${view.flipped ? 'is-flipped' : 'is-same'}`}
      aria-label="GenRank 카테고리 종합 1위(전체 질문 합산)와 유지비 질문 1위 대조"
    >
      <div className="flip-head">
        <span className="flip-kicker">GENRANK CROSS-CHECK</span>
        <span className="flip-week">
          {view.weekLabel} · v{view.methodologyVersion} · Source: GenRank.com · {sourceLabel}
        </span>
      </div>

      <div className="flip-grid">
        <div className="flip-side flip-a">
          <div className="flip-side-label">
            GenRank 카테고리 종합 1위
            <small>
              전체 질문 합산 · {view.name} {view.questionCount}개 질문 · {formatInt(view.totalBrands)}곳
            </small>
          </div>
          <div className="flip-name">{overall.name}</div>
          <div className="flip-score">
            GenRank {formatScore(overall.score)}점 · {formatInt(view.totalBrands)}곳 중 1위
          </div>
          <QuoteBlock quote={view.overallQuote} reason={view.overallQuoteReason} />
        </div>

        <div className="flip-arrow" aria-hidden="true">
          <span>→</span>
        </div>

        <div className="flip-side flip-b">
          <div className="flip-side-label">
            {config.valueShort}
            <small>“{valueQ.text}” 1위</small>
          </div>
          <div className="flip-name">{valueTop.name}</div>
          <div className="flip-score">
            {valueTop.live ? 'GenRank API v2 응답' : 'GenRank 공개 페이지'}
            {runnerUps.length > 0 ? ` · 2위 ${runnerUps[0].name}` : ''}
          </div>
          <QuoteBlock quote={view.valueQuote} reason={view.valueQuoteReason} />
        </div>
      </div>

      <div className="flip-foot">
        <span className={`flip-badge ${view.flipped ? 'flip-badge-flip' : 'flip-badge-same'}`}>
          {badgeText}
        </span>
        <span className="flip-note">{noteParts.join(' ')}</span>
        <span className="flip-links">
          <a href={genrankQuestionUrl(config.valueQuestionSlug)} target="_blank" rel="noopener noreferrer">
            질문 원문 <span aria-hidden="true">↗</span>
          </a>
          <a href={genrankCategoryUrl(config.key)} target="_blank" rel="noopener noreferrer">
            카테고리 순위 <span aria-hidden="true">↗</span>
          </a>
        </span>
      </div>
    </section>
  );
}
