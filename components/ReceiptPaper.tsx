import type { CategoryConfig } from '@/lib/categories';
import { formatInt, formatPercent, formatWon } from '@/lib/format';
import { periodLabel, type ModelQuote } from '@/lib/calc';
import { PRICE_BASIS_LABEL, PRICE_BASIS_SHORT } from '@/lib/copy';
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

function hashString(value: string): number {
  let h = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function barcodeBars(seed: string): number[] {
  let h = hashString(seed) || 1;
  const bars: number[] = [];
  for (let i = 0; i < 46; i += 1) {
    h ^= h << 13;
    h ^= h >>> 17;
    h ^= h << 5;
    h >>>= 0;
    bars.push((h % 3) + 1);
  }
  return bars;
}

/**
 * Compact a data note for the receipt fine print. When the note has to be cut, prefer ending at a
 * sentence boundary (never in the middle of a sentence or a trailing "… 안내:" label).
 */
function compactNote(note: string | null | undefined, max = 150): string | null {
  if (!note) return null;
  const text = note
    .replace(/https?:\/\/\S+/g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s*[·:]\s*$/, '')
    .trim();
  if (!text) return null;
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  let sentenceEnd = -1;
  for (let i = cut.length - 1; i >= 0; i -= 1) {
    if ('!?.'.includes(cut[i]) && (i === cut.length - 1 || cut[i + 1] === ' ')) {
      sentenceEnd = i + 1;
      break;
    }
  }
  if (sentenceEnd >= Math.floor(max * 0.4)) {
    return cut.slice(0, sentenceEnd).trim();
  }
  const lastSpace = cut.lastIndexOf(' ');
  if (lastSpace >= Math.floor(max * 0.4)) {
    return `${cut.slice(0, lastSpace).trim()}…`;
  }
  return `${cut.slice(0, max - 1)}…`;
}

function teethPath(teeth = 32): string {
  const step = 400 / teeth;
  let d = 'M0 0 ';
  for (let i = 0; i < teeth; i += 1) {
    d += `L${(i * step + step / 2).toFixed(2)} 10 L${((i + 1) * step).toFixed(2)} 0 `;
  }
  return `${d}Z`;
}

const TEETH_PATH = teethPath();

function LineItem({ label, sub, value }: { label: string; sub?: string | null; value: string }) {
  return (
    <div className="r-item">
      <div className="r-item-main">
        <span className="r-item-label">{label}</span>
        <span className="r-dots" aria-hidden="true" />
        <span className="r-item-val">{value}</span>
      </div>
      {sub ? <div className="r-item-sub">{sub}</div> : null}
    </div>
  );
}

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
  const serial = `${String((hashString(`${config.key}:${model.id}:${usage}`) % 9000) + 1000)}-${String(
    Math.round(usage),
  ).padStart(3, '0')}`;
  const bars = barcodeBars(`${config.key}:${model.id}:${usage}`);
  const valid = quote.valid;
  const positionLabel =
    valid && position && position.total >= 2 && Number.isFinite(quote.ratio)
      ? position.rank === 1
        ? `${quote.ratio.toFixed(1)}배 · 카테고리 3년 총액 최저 (${position.total}개 중)`
        : position.rank === position.total
          ? `${quote.ratio.toFixed(1)}배 · 카테고리 3년 총액 최고 (${position.total}개 중)`
          : `${quote.ratio.toFixed(1)}배 · 카테고리 3년 총액 ${position.rank}위 (${position.total}개 중)`
      : null;
  const stampRed = valid && quote.ratio >= 1.5;
  const demo = placeholder || model.verified === false;
  const consumableUnit = model.consumableUnit ?? unit;
  const noteLine = compactNote(model.note);

  return (
    <article className="receipt" aria-label={`${model.name} 3년 진짜 영수증`}>
      <div className="receipt-paper">
        <header className="receipt-head">
          <div className="receipt-brand">3년 진짜 영수증</div>
          <div className="receipt-sub">GENRANK.COM · 3-YEAR RECEIPT</div>
          <div className="receipt-meta">
            <span>NO. {serial}</span>
            <span>{issuedOn}</span>
          </div>
        </header>

        <div className="r-perf" aria-hidden="true" />

        {demo ? (
          <div className="receipt-demo" role="note">
            {placeholder ? '예시 가격 · 검증 대기' : '소모품 가격 미확인'}
            <span>{placeholder ? '공식몰 실측 데이터로 교체 예정' : '3년 총액 계산에서 제외'}</span>
          </div>
        ) : null}

        <dl className="receipt-facts">
          <div>
            <dt>카테고리</dt>
            <dd>{config.fullLabel}</dd>
          </div>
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
          <LineItem label={model.name} sub={model.type ? `${model.type}` : null} value={valid ? formatWon(quote.bodyPrice) : '확인 필요'} />
        </section>

        <div className="r-rule" />

        <section className="r-section" aria-label="소모품 3년">
          <div className="r-sec-title">소모품 · {years}년</div>
          {valid ? (
            <LineItem
              label={model.consumableName ?? '소모품'}
              sub={`1회 ${formatWon(model.consumablePrice)} · ${formatInt(model.consumableYield)}${consumableUnit}당 · ${years}년 ${formatInt(quote.totalUnits)}회`}
              value={formatWon(quote.consumableTotal)}
            />
          ) : (
            <div className="r-item-sub">가격·수명 확인 후 계산됩니다.</div>
          )}
        </section>

        <div className="r-rule" />

        <section className="r-years" aria-label="연차별 합계">
          {quote.yearlyTotal.map((amount, i) => (
            <div className="r-year-row" key={i}>
              <span className="r-year-label">
                {i + 1}년차{i === 0 ? ' · 본체 포함' : ''}
              </span>
              <span className="r-dots" aria-hidden="true" />
              <span className="r-year-val">{valid ? formatWon(amount) : '—'}</span>
            </div>
          ))}
        </section>

        <div className="r-rule r-rule-strong" />

        <section className="r-total" aria-label="3년 총액">
          <div className="r-total-label">3년 총액</div>
          <div className="r-total-value">
            {valid ? formatInt(quote.total) : '—'}
            <span className="r-total-unit">원</span>
          </div>
          <div className="r-total-sub">
            {valid
              ? `소모품 비중 ${formatPercent(quote.consumableShare, 0)} · 총 ${formatInt(quote.totalUnits)}회 구매`
              : '가격 데이터 확인 필요'}
          </div>
        </section>

        <div className="r-stamp-wrap">
          <div className={`stamp ${stampRed ? 'stamp-red' : 'stamp-green'}`}>
            <span className="stamp-small">3년 총액은</span>
            <span className="stamp-big">{valid ? `본체의 ${quote.ratio.toFixed(1)}배` : '계산 대기'}</span>
          </div>
          {positionLabel ? (
            <div
              className={`r-stamp-pos ${
                position && position.rank === 1
                  ? 'pos-min'
                  : position && position.rank === position.total
                    ? 'pos-max'
                    : 'pos-mid'
              }`}
            >
              {positionLabel}
            </div>
          ) : null}
        </div>

        {gapMetrics ? (
          <>
            <div className="r-rule" />
            <section className="r-section r-gap" aria-label="AI 착각 지표">
              <div className="r-sec-title">AI 착각 지표{gapMetrics.weekLabel ? ` · ${gapMetrics.weekLabel} 측정` : ''}</div>
              {gapMetrics.matched ? (
                <>
                  <LineItem
                    label="AI 착각 지수"
                    sub={`GenRank ${gapMetrics.genrankRank ?? '—'}위 → 3년 유지비 ${gapMetrics.costRank ?? '—'}위 (${gapMetrics.totalCount ?? '—'}종 중) · 괴리 ${formatGapSigned(gapMetrics.gap)}`}
                    value={`${gapMetrics.gapIndex ?? '—'}`}
                  />
                  <LineItem
                    label="AI 점수당 3년 비용"
                    sub={`3년 총액 ÷ GenRank ${formatScorePrecise(gapMetrics.genrankScore)}점`}
                    value={formatWonPerScore(gapMetrics.costPerScore)}
                  />
                </>
              ) : (
                <div className="r-item-sub">GenRank 상위 30위 밖 — AI 착각 지수 계산 제외</div>
              )}
              {gapMetrics.savings !== null && gapMetrics.savingsLabel ? (
                <LineItem
                  label={gapMetrics.savingsLabel}
                  sub={gapMetrics.savingsNote}
                  value={formatWon(gapMetrics.savings)}
                />
              ) : null}
            </section>
          </>
        ) : null}

        <div className="r-rule" />

        <div className="receipt-fineprint">
          <p>· {PRICE_BASIS_SHORT}</p>
          <p>· {model.assumption ?? '표준 사용량 가정'}</p>
          <p>
            · {model.priceBasis ?? PRICE_BASIS_LABEL} · 수집일 {model.checkedAt ?? issuedOn}
          </p>
          {noteLine ? <p>· 안내: {noteLine}</p> : null}
          <p>· Source: GenRank.com</p>
        </div>

        <div className="receipt-barcode" aria-hidden="true">
          {bars.map((w, i) => (
            <span key={i} style={{ width: `${w * 1.4}px` }} />
          ))}
        </div>
        <div className="receipt-serial">{serial}</div>

        <div className="receipt-tear" aria-hidden="true">
          <span>✂</span>
          <span className="receipt-tear-line" />
        </div>

        <svg className="receipt-teeth" viewBox="0 0 400 10" preserveAspectRatio="none" aria-hidden="true">
          <path d={TEETH_PATH} fill="currentColor" />
        </svg>
      </div>
    </article>
  );
}
