'use client';

import { useMemo } from 'react';

import { bepChartPoints, computeBep, type BepResult } from '@/lib/bep';
import { periodLabel, type ModelQuote } from '@/lib/calc';
import type { CategoryConfig } from '@/lib/categories';
import { shortDate } from '@/lib/dates';
import { formatInt, formatWon } from '@/lib/format';
import { igaFor } from '@/lib/josa';
import type { ConsumablesCategory } from '@/lib/types';

export interface BepPanelProps {
  config: CategoryConfig;
  category: ConsumablesCategory;
  usage: number;
  period: 'day' | 'month' | 'year';
  quotes: ModelQuote[];
  horizonYears: number;
  /** Today's KST date, resolved on the client after mount (null during SSR). */
  todayIso: string | null;
  docOnlyActive: boolean;
}

const W = 340;
const H = 138;
const PAD = { left: 44, right: 10, top: 14, bottom: 22 };

function polarLine(points: { day: number; total: number }[], x: (d: number) => number, y: (v: number) => number): string {
  return points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(p.day).toFixed(2)},${y(p.total).toFixed(2)}`).join(' ');
}

export function BepPanel({
  config,
  category,
  usage,
  period,
  quotes,
  horizonYears,
  todayIso,
  docOnlyActive,
}: BepPanelProps) {
  const result: BepResult = useMemo(
    () =>
      computeBep({
        quotes,
        usage,
        period,
        todayIso: todayIso ?? '2026-01-01',
        horizonDays: horizonYears * 365,
        filtered: docOnlyActive,
      }),
    [quotes, usage, period, todayIso, horizonYears, docOnlyActive],
  );

  const chart = useMemo(() => {
    const { cheap, expensive } = bepChartPoints(result, 24);
    if (!result.cheap || !result.expensive || cheap.length === 0) return null;
    const horizon = result.horizonDays;
    const allTotals = [...cheap.map((p) => p.total), ...expensive.map((p) => p.total)];
    const yMax = Math.max(...allTotals) * 1.06;
    const yMin = Math.max(0, Math.min(cheap[0].total, expensive[0].total) * 0.82);
    const plotW = W - PAD.left - PAD.right;
    const plotH = H - PAD.top - PAD.bottom;
    const x = (d: number) => PAD.left + (d / horizon) * plotW;
    const y = (v: number) => PAD.top + (1 - (v - yMin) / (yMax - yMin)) * plotH;
    return { cheap, expensive, x, y, yMax, yMin, horizon };
  }, [result]);

  const unit = category.usageUnit ?? '';
  const docOnlyNote = docOnlyActive
    ? `현재 ‘${config.docOnlyLabel ?? '문서용만'}’ 필터가 켜진 상태의 모델 ${result.consideredCount}종 기준입니다.`
    : config.docOnlyLabel
      ? '현재 전체 모델(포토프린터 포함) 기준입니다 — 문서용만 비교하려면 위의 문서용 필터를 켜세요.'
      : null;

  return (
    <section className="panel bep-panel" id="bep" aria-labelledby="bep-title">
      <div className="panel-head">
        <h2 className="panel-title" id="bep-title">
          역전 시점 계산
        </h2>
        <span className="panel-tag">
          {periodLabel(period)} {formatInt(usage)}
          {unit} · {horizonYears}년({formatInt(result.horizonDays)}일) 누적
        </span>
      </div>

      {result.status === 'insufficient' ? (
        <p className="empty-box">비교 가능한 모델이 2개 미만이라 손익분기 역전일을 계산할 수 없습니다.</p>
      ) : result.status === 'no-candidate' ? (
        <div className="bep-empty">
          <p className="bep-headline">3년 내 역전 쌍 없음</p>
          <p className="bep-desc">
            현재 조건에서 더 비싼 본체인 모델의 하루 소모품비가 모두 더 높습니다. 즉 본체가 비쌀수록 유지비도 더 들어서,
            시간이 지날수록 총액 차이가 벌어지기만 합니다.
          </p>
        </div>
      ) : result.cheap && result.expensive ? (
        <>
          <p className={`bep-headline bep-headline-${result.status}`}>
            {result.status === 'cross' ? (
              <>
                구매 후 약 <strong>{formatInt(result.crossDay)}일째</strong>
                {result.crossDate && todayIso ? ` (${shortDate(result.crossDate)})` : ''}에 누적 총액이 역전됩니다
              </>
            ) : (
              <>
                연속 누적 기준 3년 내 역전 없음 <small>(약 {formatInt(result.crossDay)}일째 예상)</small>
              </>
            )}
          </p>

          <p className="bep-pair">
            <span className="bep-chip bep-chip-cheap">싼 본체</span>{' '}
            <strong>{result.cheap.modelName}</strong> · 본체 {formatWon(result.cheap.bodyPrice)} · 하루 소모품비{' '}
            {formatWon(Math.round(result.cheap.dailyCost))}
            <br />
            <span className="bep-chip bep-chip-exp">비싼 본체</span>{' '}
            <strong>{result.expensive.modelName}</strong> · 본체 {formatWon(result.expensive.bodyPrice)} · 하루 소모품비{' '}
            {formatWon(Math.round(result.expensive.dailyCost))}
          </p>

          {chart ? (
            <figure className="bep-figure">
              <svg
                className="bep-svg"
                viewBox={`0 0 ${W} ${H}`}
                role="img"
                aria-label={
                  result.status === 'cross'
                    ? `${result.cheap.modelName}과 ${result.expensive.modelName}의 누적 총액은 구매 후 약 ${result.crossDay}일째에 역전됩니다.`
                    : `${result.cheap.modelName}과 ${result.expensive.modelName}의 연속 누적 총액은 3년 안에 역전되지 않습니다.`
                }
              >
                <line x1={PAD.left} y1={chart.y(chart.yMin)} x2={W - PAD.right} y2={chart.y(chart.yMin)} stroke="#bdbdbd" strokeWidth="1" />
                <line x1={PAD.left} y1={PAD.top} x2={PAD.left} y2={chart.y(chart.yMin)} stroke="#bdbdbd" strokeWidth="1" />
                <line
                  x1={chart.x(chart.horizon)}
                  y1={PAD.top}
                  x2={chart.x(chart.horizon)}
                  y2={chart.y(chart.yMin)}
                  stroke="#bdbdbd"
                  strokeDasharray="2 3"
                  strokeWidth="1"
                />
                <text x={chart.x(chart.horizon)} y={H - 6} textAnchor="end" fontSize="9" fill="#8a8a8a">
                  3년({formatInt(chart.horizon)}일)
                </text>
                <text x={PAD.left} y={H - 6} textAnchor="start" fontSize="9" fill="#8a8a8a">
                  0일
                </text>
                <text x={PAD.left - 4} y={PAD.top + 8} textAnchor="end" fontSize="9" fill="#8a8a8a">
                  {formatInt(Math.round(chart.yMax / 10000))}만
                </text>
                <text x={PAD.left - 4} y={chart.y(chart.yMin) - 2} textAnchor="end" fontSize="9" fill="#8a8a8a">
                  {formatInt(Math.round(chart.yMin / 10000))}만
                </text>

                <path d={polarLine(chart.cheap, chart.x, chart.y)} fill="none" stroke="#c83226" strokeWidth="2" />
                <path d={polarLine(chart.expensive, chart.x, chart.y)} fill="none" stroke="#111111" strokeWidth="2" />

                {result.status === 'cross' && result.crossDay !== null ? (
                  <>
                    <line
                      x1={chart.x(result.crossDay)}
                      y1={PAD.top}
                      x2={chart.x(result.crossDay)}
                      y2={chart.y(chart.yMin)}
                      stroke="#111111"
                      strokeDasharray="3 3"
                      strokeWidth="1"
                    />
                    <circle
                      cx={chart.x(result.crossDay)}
                      cy={chart.y(result.cheap.atDay(result.crossDay))}
                      r="3.5"
                      fill="#111111"
                    />
                    <text
                      x={Math.min(chart.x(result.crossDay), W - PAD.right - 24)}
                      y={PAD.top - 3}
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight="700"
                      fill="#111111"
                    >
                      D+{formatInt(result.crossDay)}
                    </text>
                  </>
                ) : null}
              </svg>
              <figcaption className="bep-legend">
                <span>
                  <i className="bep-swatch bep-swatch-cheap" /> {result.cheap.modelName} (영수증 3년 총액 {formatWon(result.cheap.total3y)})
                </span>
                <span>
                  <i className="bep-swatch bep-swatch-exp" /> {result.expensive.modelName} (영수증 3년 총액 {formatWon(result.expensive.total3y)})
                </span>
              </figcaption>
            </figure>
          ) : null}

          <p className="bep-interpret">
            {result.status === 'cross'
              ? `처음 ${formatInt(result.bodyGap ?? 0)}원 더 비싼 본체를 사도, 하루 ${formatInt(Math.round(result.dailyGap ?? 0))}원씩 소모품비를 덜 써서 약 ${formatInt(result.crossDay)}일 만에 따라잡습니다. 그 뒤로는 ${result.expensive.modelName}의 누적 총액이 더 낮아집니다.`
              : `${result.cheap.modelName}${igaFor(result.cheap.modelName)} 본체는 ${formatInt(result.bodyGap ?? 0)}원 싸지만 하루 소모품비는 ${formatInt(Math.round(result.dailyGap ?? 0))}원 더 들어서, 연속 누적으로 매일 쌓으면 3년(${formatInt(result.horizonDays)}일) 안에는 총액이 역전되지 않습니다(약 ${formatInt(result.crossDay)}일째 예상).${
                  result.expensive.total3y < result.cheap.total3y
                    ? ` 한편 영수증 3년 총액은 소모품 구매 횟수를 올림해 계산하므로, 영수증 기준으로는 ${result.expensive.modelName} ${formatWon(result.expensive.total3y)}이 ${result.cheap.modelName} ${formatWon(result.cheap.total3y)}보다 이미 ${formatWon(result.cheap.total3y - result.expensive.total3y)} 낮게 나옵니다(3년 구매 ${formatInt(result.cheap.totalUnits)}회 vs ${formatInt(result.expensive.totalUnits)}회).`
                    : result.expensive.total3y > result.cheap.total3y
                      ? ` 영수증 3년 총액(구매 횟수 올림) 기준으로도 ${result.cheap.modelName} ${formatWon(result.cheap.total3y)}이 ${result.expensive.modelName} ${formatWon(result.expensive.total3y)}보다 낮습니다.`
                      : ` 영수증 3년 총액(구매 횟수 올림) 기준으로는 두 모델 모두 ${formatWon(result.cheap.total3y)}입니다.`
                }`}
          </p>
        </>
      ) : null}

      {docOnlyNote ? <p className="bep-note">{docOnlyNote}</p> : null}

      <details className="bep-formula">
        <summary>계산식 보기</summary>
        <p>
          누적 총액(d) = 본체 가격 + 하루 소모품비 × d · 하루 소모품비 = 연 사용량 ÷ 소모품 1회 분량(yield) × 소모품 단가 ÷ 365 ·
          역전일 = (비싼 본체 − 싼 본체) ÷ (싼 본체의 하루 소모품비 − 비싼 본체의 하루 소모품비). 같은 카테고리·현재 필터 안의
          모델 중 &lsquo;비싼 본체일수록 하루 소모품비가 싼&rsquo; 쌍을 모두 비교해, 3년 안에 역전되는 쌍 중 본체 가격 차가 가장
          큰 쌍을 보여 줍니다.
        </p>
        <p>
          차트는 사용량에 비례해 연속으로 누적한 값입니다. 영수증의 3년 총액은 구매 횟수를 올림(⌈연 사용량 × 3 ÷ 분량⌉)해
          계산하므로, 3년 총액이 1회분(소모품 단가) 차이날 수 있습니다.
        </p>
      </details>
    </section>
  );
}
