import Link from 'next/link';

import { formatKstDateTime, formatKstTime, shortDate } from '@/lib/dates';
import { formatInt, formatScore, formatWon } from '@/lib/format';
import { formatGapSigned, type GapBoard, type GapCategorySummary } from '@/lib/gapIndex';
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

export function GapIndexBoard({ categories, board }: GapIndexBoardProps) {
  const alerts = board.alerts.slice(0, 4);
  const heaviestNames = board.aiTopHeaviestCategories
    .map((key) => categories.find((c) => c.key === key)?.shortLabel)
    .filter((v): v is string => Boolean(v));

  return (
    <section className="section gap-section" id="ai-gap" aria-labelledby="gap-title">
      <div className="gap-head">
        <div>
          <p className="section-kicker">AI-COST GAP INDEX · WEEKLY</p>
          <h2 className="section-title" id="gap-title">
            AI 착각 지수 — AI 추천 순위 <span className="gap-vs">vs</span> 3년 실측 유지비 순위
          </h2>
        </div>
        <p className="gap-lede">
          GenRank.com API v2의 주간 종합 순위·점수와 공식몰 실측 <strong>3년 총액 순위</strong>를 매주 맞대어{' '}
          <strong>괴리</strong>를 계산합니다. AI가 상위로 꼽은 모델이 3년 유지비 기준으로는 어디에 있는지, 같은 카테고리
          안에서 <strong>싼 본체 vs 비싼 본체의 누적 총액이 언제 역전되는지</strong>를 한 화면에 모았습니다.
        </p>
      </div>

      <p className="gap-freshness" role="note">
        <span className="gap-fresh-chip">측정 주 {categories[0]?.summary.meta.weekLabel ?? '—'}</span>
        <span>
          API 응답 캐시 갱신 시각 {formatKstDateTime(board.latestFetchedAt)} · 다음 갱신 예정{' '}
          {board.latestNextRefreshAt ? formatKstTime(board.latestNextRefreshAt) : '—'} KST (1시간 캐시 후 자동 갱신)
        </span>
        <span className="gap-fresh-src">
          API v2 {board.sourceCounts.api}/6 · 스냅샷 {board.sourceCounts.snapshot}/6 · 매칭 모델 {board.totalMatched}/
          {board.totalValid}
        </span>
      </p>

      <div className="gap-alerts">
        <div className="gap-block-head">
          <h3>AI 종합 상위권인데 3년 유지비가 무거운 모델 — 경보</h3>
          <span className="gap-block-meta">
            {heaviestNames.length > 0
              ? `AI 종합 1위가 3년 총액 최고액인 카테고리: ${heaviestNames.join(' · ')} (${heaviestNames.length}곳)`
              : 'AI 종합 1위가 3년 총액 최고액인 카테고리 없음'}
          </span>
        </div>
        {alerts.length > 0 ? (
          <ul className="gap-alert-list">
            {alerts.map((a) => (
              <li key={`${a.categoryKey}-${a.modelId}`} className="gap-alert-card">
                <div className="gap-alert-top">
                  <span className="gap-cat-chip">{a.shortLabel}</span>
                  <span className="gap-alert-title">{a.modelName}</span>
                </div>
                <p className="gap-alert-line">
                  GenRank 종합 <strong>{a.genrankRank}위</strong> · {formatScore(a.genrankScore)}점 → 3년 유지비{' '}
                  <strong>{a.costRank}위</strong> · {formatWon(a.costTotal)} ({a.costRank === a.validCount ? '최고액' : `${a.validCount}종 중`})
                </p>
                <p className="gap-alert-foot">
                  괴리 <strong>{formatGapSigned(a.gap)}</strong> · AI 괴리 지수 <strong>{a.gapIndex}</strong>
                  <span className="gap-src-chip">{a.source === 'api' ? 'API v2' : '스냅샷'}</span>
                  <Link href={`/c/${a.categoryKey}`} className="gap-alert-link">
                    비교 보기 →
                  </Link>
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="gap-empty">
            이번 주 측정에서는 AI 종합 상위 3위와 3년 유지비 순위가 2계단 이상 어긋난 모델이 없습니다. 아래 카테고리별
            지수는 그대로 확인할 수 있습니다.
          </p>
        )}
      </div>

      <div className="gap-cat-grid">
        {categories.map(({ key, label, shortLabel, summary, bep, defaultUsageLabel }) => {
          const top = summary.topAlert;
          const bepLine = bepShortLine(bep);
          return (
            <article key={key} className="gap-cat-card">
              <div className="gap-cat-top">
                <Link href={`/c/${key}`} className="gap-cat-name">
                  {label}
                </Link>
                <span className="gap-index-badge" title="AI 괴리 지수 (0 = 순위 일치, 100 = 최대 괴리)">
                  지수 {summary.index ?? '—'}
                </span>
              </div>
              <p className="gap-cat-meta">
                {summary.meta.source === 'api' ? 'API v2' : '스냅샷'} · {summary.meta.weekLabel} · 갱신{' '}
                {summary.meta.source === 'api' ? formatKstTime(summary.meta.fetchedAt) : '—'} · 기본 {defaultUsageLabel}
              </p>
              <p className="gap-cat-alert">
                {top
                  ? `경보: ${top.modelName} — AI ${top.genrankRank}위 → 3년 유지비 ${top.costRank}위 · 괴리 ${formatGapSigned(top.gap)}`
                  : summary.matchedCount === 0
                    ? 'GenRank 순위와 매칭된 모델 없음'
                    : 'AI 상위권-유지비 괴리 경보 없음'}
              </p>
              <p className={`gap-cat-bep gap-cat-bep-${bepLine.tone}`}>
                <span className="gap-bep-tag">BEP</span> {bepLine.text}
              </p>
              <p className="gap-cat-foot">
                <Link href={`/c/${key}#compare`}>전체 모델 {formatInt(summary.validCount)}종 3년 총액 비교 →</Link>
              </p>
            </article>
          );
        })}
      </div>

      <details className="gap-formula">
        <summary>AI 괴리 지수 · 손익분기 역전일 계산식 공개</summary>
        <ul>
          <li>
            <strong>괴리(gap)</strong> = 3년 유지비 순위(낮을수록 저렴) − GenRank 종합 순위(낮을수록 AI 상위). 양수면 AI 순위가
            유지비 순위보다 높다는 뜻입니다.
          </li>
          <li>
            <strong>AI 괴리 지수</strong> = min(100, |괴리| ÷ (비교 모델 수 − 1) × 100). 0 = 순위 일치, 100 = 모델 수 안에서
            가능한 최대 괴리. 카테고리 지수는 매칭된 모델 지수의 평균(반올림)입니다.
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
