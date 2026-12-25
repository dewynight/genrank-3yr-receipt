import Link from 'next/link';

import { formatKstDateTime, formatKstTime, shortDate } from '@/lib/dates';
import { formatInt, formatScore, formatWon } from '@/lib/format';
import {
  formatGapSigned,
  formatWonPerScore,
  type GapBoard,
  type GapCategorySummary,
  type GapModelRow,
} from '@/lib/gapIndex';
import type { BepResult } from '@/lib/bep';

export interface GapBoardCategory {
  key: string;
  label: string;
  shortLabel: string;
  summary: GapCategorySummary;
  /** BEP at the category's default usage (all models, i.e. the default filter). */
  bep: BepResult;
  defaultUsageLabel: string;
}

export interface GapIndexBoardProps {
  categories: GapBoardCategory[];
  board: GapBoard;
}

/** One-line BEP summary for the board row. */
export function bepShortLine(bep: BepResult): { text: string; tone: 'cross' | 'none' } {
  if (bep.status === 'cross' && bep.cheap && bep.expensive) {
    return {
      tone: 'cross',
      text: `${bep.cheap.modelName} → ${bep.expensive.modelName} · 구매 후 약 ${formatInt(bep.crossDay)}일째(${shortDate(bep.crossDate)}) 역전`,
    };
  }
  if (bep.status === 'no-cross-in-3y' && bep.cheap && bep.expensive) {
    return {
      tone: 'none',
      text: `3년 내 역전 없음 (${bep.cheap.modelName} → ${bep.expensive.modelName}, 연속 기준 약 ${formatInt(bep.crossDay)}일째 예상)`,
    };
  }
  if (bep.status === 'no-candidate') {
    return { tone: 'none', text: '3년 내 역전 쌍 없음 — 더 비싼 본체 모델의 하루 소모품비가 모두 더 높습니다' };
  }
  return { tone: 'none', text: '비교 가능한 모델 2개 미만' };
}

/** Sort tickets: measured AI #1 inversions first (biggest drop first), then measured AI #1, then unmeasured. */
function ticketOrder(a: GapBoardCategory, b: GapBoardCategory): number {
  const rankClass = (c: GapBoardCategory) => {
    const s = c.summary;
    if (s.aiTopRow) return s.aiTopRow.isAiTopHeaviest ? 0 : 1;
    return s.aiTopMeasured ? 2 : 3;
  };
  const diff = rankClass(a) - rankClass(b);
  if (diff !== 0) return diff;
  const dropA = a.summary.aiTopRow?.costRank ?? a.summary.aiTopMeasured?.costRank ?? 0;
  const dropB = b.summary.aiTopRow?.costRank ?? b.summary.aiTopMeasured?.costRank ?? 0;
  if (dropA !== dropB) return dropB - dropA;
  return (b.summary.index ?? 0) - (a.summary.index ?? 0);
}

function SourceChip({ source }: { source: 'api' | 'snapshot' }) {
  return <span className="gap-src-chip">{source === 'api' ? 'API v2' : '스냅샷'}</span>;
}

/** Row-level GenRank.com original link + measurement week. */
function OriginLink({
  href,
  weekLabel,
  label = 'GenRank 원문 보기',
}: {
  href: string;
  weekLabel: string;
  label?: string;
}) {
  return (
    <a className="gap-origin-link" href={href} target="_blank" rel="noopener noreferrer">
      {label} <span aria-hidden="true">↗</span>
      <span className="gap-origin-week"> · {weekLabel} 측정</span>
    </a>
  );
}

function GapTicket({ category }: { category: GapBoardCategory }) {
  const { key, shortLabel, summary } = category;
  const week = summary.meta.weekLabel;
  const aiTopRow = summary.aiTopRow;
  const aiTop = summary.aiTop;
  const measured = summary.aiTopMeasured;
  const cheapest = summary.cheapest;
  const isInversion = Boolean(aiTopRow && aiTopRow.isAiTopHeaviest);
  const shown: GapModelRow | null = aiTopRow ?? measured;

  return (
    <article
      className={`gap-ticket ${isInversion ? 'is-inversion' : aiTopRow ? 'is-alert' : 'is-neutral'}`}
      aria-label={`${summary.categoryLabel} AI 착각 지수 역전 경보`}
    >
      <header className="gap-ticket-head">
        <span className="gap-cat-chip">{shortLabel}</span>
        <span className="gap-ticket-week">측정 주 {week}</span>
        <SourceChip source={summary.meta.source} />
      </header>

      {aiTopRow ? (
        <>
          <div className="gap-ticket-ai">
            <span className="gap-ticket-mini">AI 추천 1위</span>
            <strong className="gap-ticket-name">{aiTopRow.modelName}</strong>
            <span className="gap-ticket-score">
              GenRank {aiTopRow.genrankRank}위 · {formatScore(aiTopRow.genrankScore)}점
            </span>
          </div>
          <div className="gap-ticket-drop" aria-label={`AI ${aiTopRow.genrankRank}위에서 3년 총액 ${aiTopRow.costRank}위로`}>
            <span className="gap-rank gap-rank-start">{aiTopRow.genrankRank}위</span>
            <span className="gap-drop-arrow" aria-hidden="true">
              →
            </span>
            <span className={`gap-rank gap-rank-end ${isInversion ? 'is-top' : ''}`}>
              3년 총액 <strong>{aiTopRow.costRank}위</strong>
            </span>
            <span className="gap-ticket-amount">{formatWon(aiTopRow.costTotal)}</span>
          </div>
          <p className="gap-ticket-line">
            괴리 <strong>{formatGapSigned(aiTopRow.gap)}</strong> · 모델 착각 지수 <strong>{aiTopRow.gapIndex}</strong> ·
            카테고리 지수 <strong>{summary.index ?? '—'}</strong> · AI 점수당 3년 비용{' '}
            <strong>{formatWonPerScore(aiTopRow.costPerScore)}</strong>
          </p>
          {isInversion ? (
            <p className="gap-ticket-flag">AI 종합 1위가 3년 총액 최고액 ({summary.validCount}종 중)</p>
          ) : null}
        </>
      ) : aiTop ? (
        <>
          <div className="gap-ticket-ai">
            <span className="gap-ticket-mini">AI 추천 1위 · 실측 표본 없음</span>
            <strong className="gap-ticket-name">{aiTop.name}</strong>
            <span className="gap-ticket-score">
              GenRank 1위 · {formatScore(aiTop.score)}점 — 공식몰 실측 대상 모델 아님
            </span>
          </div>
          {shown ? (
            <div className="gap-ticket-drop">
              <span className="gap-rank gap-rank-start">매칭 최상위 {shown.genrankRank}위</span>
              <span className="gap-drop-arrow" aria-hidden="true">
                →
              </span>
              <span className="gap-rank gap-rank-end">
                3년 총액 <strong>{shown.costRank}위</strong>
              </span>
              <span className="gap-ticket-amount">{formatWon(shown.costTotal)}</span>
            </div>
          ) : null}
          <p className="gap-ticket-line">
            카테고리 착각 지수 <strong>{summary.index ?? '—'}</strong>
            {summary.bestCostPerScore ? (
              <>
                {' '}
                · 점수당 비용 최저{' '}
                <strong>{formatWonPerScore(summary.bestCostPerScore.costPerScore)}</strong>
              </>
            ) : null}
          </p>
        </>
      ) : (
        <p className="gap-ticket-empty">이번 주 매칭된 GenRank 순위가 없습니다.</p>
      )}

      {aiTopRow && cheapest && summary.savingsVsAiTop !== null ? (
        <p className="gap-ticket-save">
          추천 1위 대비 실측 최선 선택({cheapest.modelName}) 3년 절감액{' '}
          <strong>{formatWon(summary.savingsVsAiTop)}</strong>
        </p>
      ) : !aiTopRow && measured && cheapest && summary.savingsVsTopMatched !== null ? (
        summary.savingsVsTopMatched === 0 ? (
          <p className="gap-ticket-save">
            최상위 매칭({measured.modelName})이 이미 실측 3년 총액 최저 — 절감액 <strong>0원</strong>
          </p>
        ) : (
          <p className="gap-ticket-save">
            최상위 매칭({measured.modelName}) 대비 실측 최선 선택({cheapest.modelName}) 3년 절감액{' '}
            <strong>{formatWon(summary.savingsVsTopMatched)}</strong>
          </p>
        )
      ) : null}

      <footer className="gap-ticket-foot">
        <Link href={`/c/${key}#gap`} className="gap-alert-link">
          AI 착각 지수 표 →
        </Link>
        <OriginLink href={summary.genrankUrl} weekLabel={week} label="카테고리 원문" />
      </footer>
    </article>
  );
}

export function GapIndexBoard({ categories, board }: GapIndexBoardProps) {
  const ordered = categories.slice().sort(ticketOrder);
  const heaviestNames = board.aiTopHeaviestCategories
    .map((key) => categories.find((c) => c.key === key)?.shortLabel)
    .filter((v): v is string => Boolean(v));
  const weekLabel = categories[0]?.summary.meta.weekLabel ?? '—';

  return (
    <section className="section gap-section" id="ai-gap" aria-labelledby="gap-title">
      <div className="gap-hero">
        <div className="gap-head">
          <div>
            <p className="section-kicker">AI-COST GAP INDEX · WEEKLY REVERSAL ALERT</p>
            <h2 className="section-title" id="gap-title">
              AI 착각 지수 — <span className="gap-vs">AI 추천 1위</span> vs 3년 진짜 영수증{' '}
              <span className="gap-vs">역전 경보</span>
            </h2>
          </div>
          <p className="gap-lede">
            GenRank.com 주간 종합 순위·점수(<strong>측정 주 {weekLabel}</strong>)와 공식몰 실측{' '}
            <strong>3년 총액 순위</strong>를 매주 맞대어, <strong>AI가 1위로 꼽은 제품이 3년 뒤 몇 위·얼마가 되는지</strong>를
            역전 경보 영수증으로 계산합니다. AI 점수·순위가 없으면 이 지수는 산출되지 않습니다.
          </p>
        </div>

        <p className="gap-freshness" role="note">
          <span className="gap-fresh-chip">측정 주 {weekLabel}</span>
          <span>
            API 응답 캐시 갱신 시각 {formatKstDateTime(board.latestFetchedAt)} · 다음 갱신 예정{' '}
            {board.latestNextRefreshAt ? formatKstTime(board.latestNextRefreshAt) : '—'} KST (1시간 캐시 후 자동 갱신)
          </span>
          <span className="gap-fresh-src">
            API v2 {board.sourceCounts.api}/{categories.length} · 스냅샷 {board.sourceCounts.snapshot}/{categories.length}{' '}
            · 매칭 모델 {board.totalMatched}/{board.totalValid}
          </span>
        </p>

        <div className="gap-summary-receipt" aria-label="주간 역전 경보 요약">
          <div className="gap-summary-cell">
            <span className="gap-summary-k">AI 1위가 3년 총액 최고액인 카테고리</span>
            <strong className="gap-summary-v">
              {heaviestNames.length}곳<small> / {categories.length}개</small>
            </strong>
            <span className="gap-summary-s">
              {heaviestNames.length > 0 ? heaviestNames.join(' · ') : 'AI 종합 1위가 3년 총액 최고액인 카테고리 없음'}
            </span>
          </div>
          <div className="gap-summary-cell">
            <span className="gap-summary-k">AI 1위 대비 실측 최선 선택 3년 절감액</span>
            <strong className="gap-summary-v">{formatWon(board.savingsVsAiTopTotal)}</strong>
            <span className="gap-summary-s">
              AI 1위가 실측 모델로 확인된 {board.aiTopMatchedCount}개 카테고리 합계
            </span>
          </div>
          <div className="gap-summary-cell">
            <span className="gap-summary-k">AI 1위 실측 표본 없음 · 최상위 매칭 대비</span>
            <strong className="gap-summary-v">{formatWon(board.savingsVsTopMatchedTotal)}</strong>
            <span className="gap-summary-s">GenRank 최상위 매칭 모델 기준 · 지어낸 값 없음</span>
          </div>
        </div>
      </div>

      <div className="gap-tickets">
        {ordered.map((category) => (
          <GapTicket key={category.key} category={category} />
        ))}
      </div>

      <div className="gap-cat-grid">
        {categories.map(({ key, label, shortLabel, summary, bep, defaultUsageLabel }) => {
          const top = summary.topAlert;
          const bepLine = bepShortLine(bep);
          const week = summary.meta.weekLabel;
          return (
            <article key={key} className="gap-cat-card">
              <div className="gap-cat-top">
                <Link href={`/c/${key}`} className="gap-cat-name">
                  {label}
                </Link>
                <span className="gap-index-badge" title="AI 착각 지수 (0 = 순위 일치, 100 = 최대 괴리)">
                  착각 지수 {summary.index ?? '—'}
                </span>
              </div>
              <p className="gap-cat-meta">
                {summary.meta.source === 'api' ? 'API v2' : '스냅샷'} · {week} · 갱신{' '}
                {summary.meta.source === 'api' ? formatKstTime(summary.meta.fetchedAt) : '—'} · 기본 {defaultUsageLabel}
              </p>
              <p className="gap-cat-alert">
                {top
                  ? `경보: ${top.modelName} — AI ${top.genrankRank}위 → 3년 유지비 ${top.costRank}위 · 괴리 ${formatGapSigned(top.gap)} · 착각 지수 ${top.gapIndex}`
                  : summary.matchedCount === 0
                    ? 'GenRank 순위와 매칭된 모델 없음'
                    : 'AI 상위권-유지비 괴리 경보 없음'}
              </p>
              <p className="gap-cat-metric">
                {summary.savingsBasis === 'ai-first' && summary.savingsVsAiTop !== null
                  ? `AI 1위 대비 실측 최선 선택 3년 절감액 ${formatWon(summary.savingsVsAiTop)}`
                  : summary.savingsBasis === 'top-matched' && summary.savingsVsTopMatched !== null
                    ? `GenRank 최상위 매칭 대비 3년 절감액 ${formatWon(summary.savingsVsTopMatched)} (AI 1위는 실측 대상 아님)`
                    : '절감액 계산할 매칭 모델 없음'}
                {summary.bestCostPerScore
                  ? ` · AI 점수당 3년 비용 최저 ${formatWonPerScore(summary.bestCostPerScore.costPerScore)} (${summary.bestCostPerScore.modelName})`
                  : ''}
              </p>
              <p className={`gap-cat-bep gap-cat-bep-${bepLine.tone}`}>
                <span className="gap-bep-tag">BEP</span> {bepLine.text}
              </p>
              <p className="gap-cat-foot">
                <Link href={`/c/${key}#compare`}>전체 모델 {formatInt(summary.validCount)}종 3년 총액 비교 →</Link>
                <OriginLink href={summary.genrankUrl} weekLabel={week} label="카테고리 원문" />
              </p>
            </article>
          );
        })}
      </div>

      <details className="gap-formula">
        <summary>AI 착각 지수 · 점수당 비용 · 손익분기 역전일 계산식 공개</summary>
        <ul>
          <li>
            <strong>괴리(gap)</strong> = 3년 유지비 순위(낮을수록 저렴) − GenRank 종합 순위(낮을수록 AI 상위). 양수면 AI 순위가
            유지비 순위보다 높다는 뜻입니다.
          </li>
          <li>
            <strong>AI 착각 지수</strong> = min(100, |괴리| ÷ (비교 모델 수 − 1) × 100). 0 = 순위 일치, 100 = 모델 수 안에서
            가능한 최대 괴리. 카테고리 지수는 매칭된 모델 지수의 평균(반올림)입니다.
          </li>
          <li>
            <strong>AI 점수당 3년 비용</strong> = 3년 총액 ÷ GenRank 종합 점수(원/점). GenRank API v2 응답의 점수(score)가 없으면
            계산되지 않으며, 낮을수록 AI 추천 점수 1점당 3년 비용이 적다는 뜻입니다.
          </li>
          <li>
            <strong>추천 1위 대비 실측 최선 선택의 3년 절감액</strong> = GenRank 종합 1위 모델의 3년 총액 − 3년 총액 최저 모델의
            3년 총액. GenRank 종합 1위가 실측 표본(공식몰 가격이 확인된 모델)에 있을 때만 산출하고, 없으면 지어내지 않고
            &ldquo;GenRank 최상위 매칭 모델 기준&rdquo;으로 따로 표기합니다.
          </li>
          <li>
            <strong>3년 유지비 순위</strong>는 공식몰 실측 가격으로 계산한 3년 총액(본체 + ⌈연 사용량 × 3 ÷ 소모품 1회 분량⌉ ×
            소모품 단가)을 카테고리 안에서 오름차순 정렬한 순위입니다. 기본 사용량 가정 기준이며, 사용량을 바꾸면 순위가 달라질
            수 있습니다.
          </li>
          <li>
            <strong>손익분기 역전일</strong> = (비싼 본체 − 싼 본체) ÷ (싼 본체의 하루 소모품비 − 비싼 본체의 하루 소모품비).
            하루 소모품비 = 연 사용량 ÷ 소모품 1회 분량 × 소모품 단가 ÷ 365. 누적 총액(d) = 본체 + 하루 소모품비 × d 로
            연속 계산합니다. 1,095일(3년) 안에 역전되지 않으면 &ldquo;3년 내 역전 없음&rdquo;으로 표시합니다.
          </li>
          <li>
            AI 순위는 품질·판매 순위가 아니라 AI 답변에서의 언급 기준이며, 특정 브랜드의 의도를 평가하지 않습니다. GenRank
            순위와 매칭되지 않은 모델(예: 상위 30위 밖)은 지수에서 제외하고 매칭 모델 수에 포함하지 않습니다.
          </li>
        </ul>
      </details>
    </section>
  );
}
