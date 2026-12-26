import Link from 'next/link';

import { formatKstDateTime, formatKstTime, shortDate } from '@/lib/dates';
import { formatInt, formatScore, formatWon } from '@/lib/format';
import { reversalText, type ReversalMoment } from '@/lib/reversal';
import { deltaArrow } from '@/lib/weekly';
import {
  formatGapSigned,
  formatWonPerScore,
  type GapBoard,
  type GapCategorySummary,
  type GapModelRow,
} from '@/lib/gapIndex';
import type { BepResult } from '@/lib/bep';

export interface ReversalCategory {
  key: string;
  label: string;
  shortLabel: string;
  summary: GapCategorySummary;
  /** BEP at the category's default usage (all models, i.e. the default filter). */
  bep: BepResult;
  defaultUsageLabel: string;
  /** v7 역전 시점 of the GenRank #1 model (본체값 회수 · 실측 최선 대안과의 총액 역전). */
  reversal?: ReversalMoment | null;
  /** v7 weekly movement metadata (API week_start / previous_week). */
  weekStart?: string;
  weekLabel?: string;
  previousWeekLabel?: string | null;
}

export interface ReversalListProps {
  categories: ReversalCategory[];
  board: GapBoard;
}

/** One-line BEP summary for the folded detail row. */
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

/** Measured AI #1 inversions first (biggest drop first), then measured AI #1, then unmeasured. */
function rowOrder(a: ReversalCategory, b: ReversalCategory): number {
  const rankClass = (c: ReversalCategory) => {
    const s = c.summary;
    if (s.aiTopRow) return s.aiTopRow.isAiTopHeaviest ? 0 : 1;
    return 2;
  };
  const diff = rankClass(a) - rankClass(b);
  if (diff !== 0) return diff;
  const dropA = a.summary.aiTopRow?.costRank ?? 0;
  const dropB = b.summary.aiTopRow?.costRank ?? 0;
  if (dropA !== dropB) return dropB - dropA;
  return (b.summary.index ?? 0) - (a.summary.index ?? 0);
}

function ReversalRow({ category }: { category: ReversalCategory }) {
  const { key, shortLabel, summary } = category;
  const row: GapModelRow | null = summary.aiTopRow;
  const week = summary.meta.weekLabel;
  if (!row) return null;
  const prev = row.previousRank ?? null;
  const delta = row.rankDelta ?? null;
  const weeklyBit =
    prev === null
      ? '첫 측정 기준선(전주 비교 주차 없음)'
      : delta === 0
        ? `전주 ${prev}위 → 유지`
        : `전주 ${prev}위 → ${row.genrankRank}위 ${delta === null ? '' : deltaArrow(delta)}`;
  const reversal = category.reversal ? reversalText(category.reversal) : null;
  return (
    <li className="reversal-row">
      <div className="reversal-main">
        <Link href={`/?cat=${key}#top`} className="reversal-model">
          {row.modelName} <span className="reversal-cat">({shortLabel})</span>
        </Link>
        <span className="reversal-rank">
          AI {row.genrankRank}위 → 총액 {row.costRank}위
        </span>
        <span className="reversal-amount">{formatWon(row.costTotal)}</span>
      </div>
      <div className="reversal-sub">
        <a className="reversal-link" href={summary.genrankUrl} target="_blank" rel="noopener noreferrer">
          {week}, GenRank.com 원문 <span aria-hidden="true">↗</span>
        </a>
        <span className="reversal-week">· {weeklyBit}</span>
      </div>
      {reversal ? (
        <p className="reversal-line">
          <span className="reversal-line-k">역전 시점</span> {reversal.line}
        </p>
      ) : null}
    </li>
  );
}

export function ReversalList({ categories, board }: ReversalListProps) {
  const ordered = categories.slice().sort(rowOrder);
  const measured = ordered.filter((c) => Boolean(c.summary.aiTopRow));
  // Keep the dataset order: 정수기(코웨이) · 공기청정기(LG전자) · 청소기(로보락).
  const unmeasured = categories.filter((c) => !c.summary.aiTopRow);
  const heaviestNames = board.aiTopHeaviestCategories
    .map((key) => categories.find((c) => c.key === key)?.shortLabel)
    .filter((v): v is string => Boolean(v));
  const weekLabel = categories[0]?.summary.meta.weekLabel ?? '—';

  return (
    <section className="section reversal-section" id="ai-gap" aria-labelledby="gap-title">
      <div className="section-head">
        <h2 className="section-title" id="gap-title">
          AI 1위 역전 목록
        </h2>
        <p className="section-lede">
          GenRank.com 주간 종합 순위(측정 주 {weekLabel}) 1위가 공식몰 실측 3년 총액에서는 최고액이 된 카테고리{' '}
          {heaviestNames.length}곳입니다. 모델 이름을 누르면 위 영수증이 그 카테고리로 바뀝니다.
        </p>
      </div>

      <ol className="reversal-list">
        {measured.map((category) => (
          <ReversalRow key={category.key} category={category} />
        ))}
      </ol>

      {unmeasured.length > 0 ? (
        <details className="fold fold-unmeasured">
          <summary>
            실측 표본이 없는 {unmeasured.length}곳 —{' '}
            {unmeasured.map((c) => c.summary.aiTop?.name ?? c.shortLabel).join(' · ')}
          </summary>
          <ul className="reversal-list reversal-list-muted">
            {unmeasured.map((category) => {
              const { key, shortLabel, summary } = category;
              const aiTop = summary.aiTop;
              const topMatched = summary.aiTopMeasured;
              const week = summary.meta.weekLabel;
              return (
                <li key={key} className="reversal-row is-muted">
                  <div className="reversal-main">
                    <Link href={`/?cat=${key}#top`} className="reversal-model">
                      {aiTop?.name ?? '—'} <span className="reversal-cat">({shortLabel})</span>
                    </Link>
                    <span className="reversal-rank">표본 없음</span>
                    <span className="reversal-amount">{formatWon(topMatched?.costTotal)}</span>
                  </div>
                  <div className="reversal-sub">
                    <a className="reversal-link" href={summary.genrankUrl} target="_blank" rel="noopener noreferrer">
                      {week}, GenRank.com 원문 <span aria-hidden="true">↗</span>
                    </a>
                  </div>
                </li>
              );
            })}
          </ul>
        </details>
      ) : null}

      <details className="fold gap-details" id="gap-details">
        <summary>상세 지표 — AI 착각 지수 · 점수당 3년 비용 · 절감액 · BEP · API 갱신 시각</summary>
        <div className="gap-detail-body">
          <p className="fold-meta">
            측정 주 {weekLabel} · API v2 {board.sourceCounts.api}/{categories.length} · 스냅샷 {board.sourceCounts.snapshot}/
            {categories.length} · 매칭 모델 {board.totalMatched}/{board.totalValid} · API 응답 캐시 갱신 시각{' '}
            {board.latestFetchedAt ? formatKstDateTime(board.latestFetchedAt) : '—'} · 다음 갱신 예정{' '}
            {board.latestNextRefreshAt ? formatKstTime(board.latestNextRefreshAt) : '—'} KST (1시간 캐시 후 자동 갱신)
          </p>

          <div className="gap-summary-row">
            <div className="gap-summary-item">
              <span className="gap-summary-k">AI 1위가 3년 총액 최고액인 카테고리</span>
              <strong className="gap-summary-v">
                {heaviestNames.length}곳<small> / {categories.length}개</small>
              </strong>
              <span className="gap-summary-s">{heaviestNames.join(' · ')}</span>
            </div>
            <div className="gap-summary-item">
              <span className="gap-summary-k">AI 1위 대비 실측 최선 선택 3년 절감액 합계</span>
              <strong className="gap-summary-v">{formatWon(board.savingsVsAiTopTotal)}</strong>
              <span className="gap-summary-s">AI 1위가 실측 모델로 확인된 {board.aiTopMatchedCount}개 카테고리</span>
            </div>
            <div className="gap-summary-item">
              <span className="gap-summary-k">AI 1위 실측 표본 없음 · 최상위 매칭 대비</span>
              <strong className="gap-summary-v">{formatWon(board.savingsVsTopMatchedTotal)}</strong>
              <span className="gap-summary-s">GenRank 최상위 매칭 모델 기준 · 지어낸 값 없음</span>
            </div>
          </div>

          <ul className="gap-cat-list">
            {categories.map(({ key, label, summary, bep, defaultUsageLabel }) => {
              const top = summary.topAlert;
              const bepLine = bepShortLine(bep);
              const week = summary.meta.weekLabel;
              const aiTop = summary.aiTop;
              return (
                <li key={key} className="gap-cat-row">
                  <div className="gap-cat-row-head">
                    <Link href={`/c/${key}#gap`} className="gap-cat-name">
                      {label}
                    </Link>
                    <span className="gap-cat-index">착각 지수 {summary.index ?? '—'}</span>
                  </div>
                  <p className="gap-cat-line">
                    {top
                      ? `경보: ${top.modelName} — AI ${top.genrankRank}위 → 3년 유지비 ${top.costRank}위 · 괴리 ${formatGapSigned(top.gap)} · 착각 지수 ${top.gapIndex}`
                      : summary.aiTopRow
                        ? 'AI 1위가 3년 총액 최고액은 아님'
                        : aiTop
                          ? `AI 1위 ${aiTop.name}(${formatScore(aiTop.score)}점) — 실측 표본 없음${
                              summary.aiTopMeasured ? ` · 최상위 매칭 ${summary.aiTopMeasured.modelName}` : ''
                            }`
                          : 'GenRank 순위와 매칭된 모델 없음'}
                    {` · 기본 ${defaultUsageLabel} · ${summary.meta.source === 'api' ? 'API v2' : '스냅샷'}`}
                  </p>
                  <p className="gap-cat-line">
                    {summary.savingsBasis === 'ai-first' && summary.savingsVsAiTop !== null
                      ? `AI 1위 대비 실측 최선 선택 3년 절감액 ${formatWon(summary.savingsVsAiTop)}`
                      : summary.savingsBasis === 'top-matched' && summary.savingsVsTopMatched !== null
                        ? `GenRank 최상위 매칭 대비 3년 절감액 ${formatWon(summary.savingsVsTopMatched)} (AI 1위는 실측 대상 아님)`
                        : '절감액 계산할 매칭 모델 없음'}
                    {summary.bestCostPerScore
                      ? ` · AI 점수당 3년 비용 최저 ${formatWonPerScore(summary.bestCostPerScore.costPerScore)} (${summary.bestCostPerScore.modelName})`
                      : ''}
                  </p>
                  <p className={`gap-cat-line gap-cat-bep-${bepLine.tone}`}>BEP · {bepLine.text}</p>
                  <p className="gap-cat-foot">
                    <Link href={`/c/${key}#compare`}>전체 모델 {formatInt(summary.validCount)}종 3년 총액 비교 →</Link>{' '}
                    ·{' '}
                    <a href={summary.genrankUrl} target="_blank" rel="noopener noreferrer">
                      카테고리 원문 <span aria-hidden="true">↗</span> · {week} 측정
                    </a>
                  </p>
                </li>
              );
            })}
          </ul>

          <details className="fold fold-nested">
            <summary>AI 착각 지수 · 점수당 비용 · 손익분기 역전일 계산식</summary>
            <ul className="formula-list">
              <li>
                <strong>괴리(gap)</strong> = 3년 유지비 순위(낮을수록 저렴) − GenRank 종합 순위(낮을수록 AI 상위). 양수면 AI 순위가
                유지비 순위보다 높다는 뜻입니다.
              </li>
              <li>
                <strong>AI 착각 지수</strong> = min(100, |괴리| ÷ (비교 모델 수 − 1) × 100). 0 = 순위 일치, 100 = 모델 수 안에서
                가능한 최대 괴리. 카테고리 지수는 매칭된 모델 지수의 평균(반올림)입니다.
              </li>
              <li>
                <strong>AI 점수당 3년 비용</strong> = 3년 총액 ÷ GenRank 종합 점수(원/점). GenRank API v2 응답의 점수(score)가
                없으면 계산되지 않으며, 낮을수록 AI 추천 점수 1점당 3년 비용이 적다는 뜻입니다.
              </li>
              <li>
                <strong>추천 1위 대비 실측 최선 선택의 3년 절감액</strong> = GenRank 종합 1위 모델의 3년 총액 − 3년 총액 최저
                모델의 3년 총액. GenRank 종합 1위가 실측 표본에 있을 때만 산출하고, 없으면 &ldquo;GenRank 최상위 매칭 모델
                기준&rdquo;으로 따로 표기합니다.
              </li>
              <li>
                <strong>3년 유지비 순위</strong>는 공식몰 실측 가격으로 계산한 3년 총액(본체 + ⌈연 사용량 × 3 ÷ 소모품 1회 분량⌉
                × 소모품 단가)을 카테고리 안에서 오름차순 정렬한 순위입니다. 기본 사용량 가정 기준입니다.
              </li>
              <li>
                <strong>손익분기 역전일</strong> = (비싼 본체 − 싼 본체) ÷ (싼 본체의 하루 소모품비 − 비싼 본체의 하루 소모품비).
                하루 소모품비 = 연 사용량 ÷ 소모품 1회 분량 × 소모품 단가 ÷ 365. 누적 총액(d) = 본체 + 하루 소모품비 × d 로
                연속 계산합니다. 1,095일(3년) 안에 역전되지 않으면 &ldquo;3년 내 역전 없음&rdquo;으로 표시합니다.
              </li>
              <li>
                AI 순위는 품질·판매 순위가 아니라 AI 답변에서의 언급 기준이며, 특정 브랜드의 의도를 평가하지 않습니다.
              </li>
            </ul>
          </details>
        </div>
      </details>
    </section>
  );
}
