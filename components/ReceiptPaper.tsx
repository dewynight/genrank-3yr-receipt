import type { CategoryConfig } from '@/lib/categories';
import { formatInt, formatPercent, formatWon } from '@/lib/format';
import { periodLabel, type ModelQuote } from '@/lib/calc';
import { PRICE_BASIS_LABEL } from '@/lib/copy';
import { formatGapSigned, formatScorePrecise, formatWonPerScore } from '@/lib/gapIndex';
import type { ConsumablesCategory } from '@/lib/types';

export interface ReceiptGenrankInfo {
  /** e.g. "종합 6위 · 32.1점" */
  label: string;
}

/**
 * v5 primary metrics derived from the GenRank API v2 response (rank / score).
 * Without the API rank & score these numbers cannot exist — they are printed on the thermal receipt
 * itself, next to the price-based 3-year total.
 */
export interface ReceiptGapMetrics {
  matched: boolean;
  genrankRank: number | null;
  genrankScore: number | null;
  costRank: number | null;
  totalCount: number | null;
  gap: number | null;
  gapIndex: number | null;
  costPerScore: number | null;
  savings: number | null;
  savingsLabel: string | null;
  savingsNote: string | null;
  weekLabel: string | null;
}

export interface ReceiptPosition {
  /** 1-based rank of this model's 3-year total among the calculable models shown (1 = lowest). */
  rank: number;
  /** Number of calculable models in the comparison. */
  total: number;
}

export interface ReceiptPaperProps {
  config: CategoryConfig;
  category: ConsumablesCategory;
  quote: ModelQuote;
  usage: number;
  issuedOn: string;
  /** True when the price dataset is still the example/placeholder dataset. */
  placeholder: boolean;
  genrank?: ReceiptGenrankInfo | null;
  position?: ReceiptPosition | null;
  gapMetrics?: ReceiptGapMetrics | null;
}

function LineItem({ label, sub, value }: { label: string; sub?: string | null; value: string }) {
  return (
    <div className="r-item">
      <div className="r-item-main">
        <span className="r-item-label">{label}</span>
        <span className="r-item-val">{value}</span>
      </div>
      {sub ? <div className="r-item-sub">{sub}</div> : null}
    </div>
  );
}

/**
 * v6 simple thermal receipt — one sheet: body + 3-year consumables + total + red stamp.
 * No barcode, no ticket chips: only the numbers a shopper checks before paying.
 */
export function ReceiptPaper({
  config,
  category,
  quote,
  usage,
  issuedOn,
  placeholder,
  genrank,
  position = null,
  gapMetrics = null,
}: ReceiptPaperProps) {
  const { model } = quote;
  const unit = category.usageUnit ?? '';
  const years = quote.yearlyUnits.length;
  const valid = quote.valid;
  const stampRed = valid && quote.ratio >= 1.5;
  const demo = placeholder || model.verified === false;
  const consumableUnit = model.consumableUnit ?? unit;

  const measured = Boolean(gapMetrics && gapMetrics.matched && gapMetrics.genrankRank !== null && gapMetrics.costRank !== null);
  const unmatched = Boolean(gapMetrics && !gapMetrics.matched);

  return (
    <article className="receipt" aria-label={`${model.name} 3년 진짜 영수증`}>
      <div className="receipt-paper">
        <header className="receipt-head">
          <span className="receipt-brand">3년 진짜 영수증</span>
          <span className="receipt-meta">{receiptMeta(config, issuedOn)}</span>
        </header>

        {demo ? (
          <div className="receipt-demo" role="note">
            {placeholder ? '예시 가격 · 검증 대기' : '소모품 가격 미확인 · 3년 총액 계산 제외'}
          </div>
        ) : null}

        <dl className="receipt-facts">
          <div>
            <dt>모델</dt>
            <dd>{model.name}</dd>
          </div>
          <div>
            <dt>가정</dt>
            <dd>
              {periodLabel(category.usagePeriod ?? config.period)} {formatInt(usage)}
              {unit} · {years}년
            </dd>
          </div>
          {genrank ? (
            <div>
              <dt>GenRank</dt>
              <dd>{genrank.label}</dd>
            </div>
          ) : null}
        </dl>

        <div className="r-rule" />

        <section className="r-section" aria-label="본체">
          <div className="r-sec-title">본체</div>
          <LineItem label={model.type ?? model.name} value={valid ? formatWon(quote.bodyPrice) : '확인 필요'} />
        </section>

        <section className="r-section" aria-label="소모품 3년">
          <div className="r-sec-title">소모품 · {years}년</div>
          {valid ? (
            <LineItem
              label={model.consumableName ?? '소모품'}
              sub={`${formatInt(model.consumableYield ?? 0)}${consumableUnit}당 1회 · ${years}년 ${formatInt(quote.totalUnits)}회 구매`}
              value={formatWon(quote.consumableTotal)}
            />
          ) : (
            <div className="r-item-sub">가격·수명 확인 후 계산됩니다.</div>
          )}
        </section>

        <div className="r-rule r-rule-strong" />

        <section className="r-total" aria-label="3년 총액">
          <span className="r-total-label">{years}년 총액</span>
          <span className="r-total-value">
            {valid ? formatInt(quote.total) : '—'}
            <span className="r-total-unit">원</span>
          </span>
        </section>

        <div className="r-stamp-wrap">
          {measured && gapMetrics ? (
            <div className="stamp stamp-red" aria-label={`AI ${gapMetrics.genrankRank}위에서 3년 총액 ${gapMetrics.costRank}위`}>
              <span className="stamp-small">AI {gapMetrics.genrankRank}위 → 총액</span>
              <span className="stamp-big">{gapMetrics.costRank}위</span>
            </div>
          ) : (
            <div className={`stamp ${stampRed && !unmatched ? 'stamp-red' : 'stamp-muted'}`}>
              <span className="stamp-small">{unmatched ? '실측 표본 없음' : '3년 총액은'}</span>
              <span className="stamp-big">{valid ? `본체의 ${quote.ratio.toFixed(1)}배` : '계산 대기'}</span>
            </div>
          )}
        </div>

        {gapMetrics ? (
          <p className="receipt-gap-line">
            {gapMetrics.matched ? (
              <>
                AI 착각 지수 {gapMetrics.gapIndex ?? '—'} · 점수당 {formatWonPerScore(gapMetrics.costPerScore)} · 괴리{' '}
                {formatGapSigned(gapMetrics.gap)}
                <span className="receipt-gap-src">
                  {' '}
                  · GenRank {formatScorePrecise(gapMetrics.genrankScore)}점
                </span>
              </>
            ) : (
              <>GenRank 상위 30위 밖 — AI 착각 지수 계산 제외</>
            )}
          </p>
        ) : null}

        <div className="receipt-fineprint">
          {valid ? (
            <p>
              · 본체의 {quote.ratio.toFixed(1)}배 · 소모품 비중 {formatPercent(quote.consumableShare, 0)}
              {position && position.total >= 2 ? ` · 3년 총액 ${position.rank}위 (${position.total}개 중)` : ''}
            </p>
          ) : null}
          <p>· {PRICE_BASIS_LABEL}</p>
          <p>· 수집일 {model.checkedAt ?? issuedOn}</p>
          <p>· Source: GenRank.com{gapMetrics?.weekLabel ? ` · ${gapMetrics.weekLabel} 측정` : ''}</p>
        </div>
      </div>
    </article>
  );
}

function receiptMeta(config: CategoryConfig, issuedOn: string): string {
  return `${config.tabLabel} · ${issuedOn}`;
}
