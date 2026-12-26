import { readFile } from 'node:fs/promises';

import type { NextRequest } from 'next/server';
import { ImageResponse } from 'next/og';

import { quoteModel } from '@/lib/calc';
import { CATEGORY_CONFIGS, DEFAULT_CATEGORY_KEY, getCategoryConfig, type CategoryConfig } from '@/lib/categories';
import { HORIZON_YEARS, getConsumablesCategory, isPlaceholderData } from '@/lib/consumables';
import { formatInt, formatScore, formatWon } from '@/lib/format';
import { computeReversal, reversalText } from '@/lib/reversal';
import { SNAPSHOT, getSnapshotCategory } from '@/lib/snapshot';
import type { ConsumablesCategory } from '@/lib/types';
import { resolveUsage } from '@/lib/ui-state';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type OgFont = { name: string; data: ArrayBuffer; style: 'normal'; weight: 400 | 700 };

const OK_HEADERS = {
  'Cache-Control': 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400',
};
const FALLBACK_HEADERS = {
  'Cache-Control': 'public, max-age=60, s-maxage=60',
};

let fontsPromise: Promise<OgFont[]> | null = null;

async function loadFonts(): Promise<OgFont[]> {
  if (!fontsPromise) {
    fontsPromise = (async () => {
      // Full-Hangul subsets built with pyftsubset (see README): Sans + Mono for dynamic text,
      // Serif (static glyphs only) for the editorial headline and the receipt brand line.
      const [sans, mono, serif] = await Promise.all([
        readFile(new URL('../../../assets/fonts/SansKR.ttf', import.meta.url)),
        readFile(new URL('../../../assets/fonts/MonoKR.ttf', import.meta.url)),
        readFile(new URL('../../../assets/fonts/SerifKR.ttf', import.meta.url)),
      ]);
      return [
        { name: 'Sans', data: sans as unknown as ArrayBuffer, style: 'normal', weight: 400 },
        { name: 'Mono', data: mono as unknown as ArrayBuffer, style: 'normal', weight: 400 },
        { name: 'Serif', data: serif as unknown as ArrayBuffer, style: 'normal', weight: 400 },
      ];
    })();
  }
  try {
    return await fontsPromise;
  } catch {
    fontsPromise = null;
    return [];
  }
}

function clean(value: string | null, max: number, fallback: string): string {
  const text = (value ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!text) return fallback;
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

function DashLine({
  count = 44,
  width = 4,
  gap = 4,
  color = '#111111',
  opacity = 0.55,
}: {
  count?: number;
  width?: number;
  gap?: number;
  color?: string;
  opacity?: number;
}) {
  return (
    <div style={{ display: 'flex', gap, opacity, margin: '10px 0' }}>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} style={{ width, height: 1.5, background: color }} />
      ))}
    </div>
  );
}

interface OgReceiptState {
  config: CategoryConfig;
  category: ConsumablesCategory;
  modelId: string;
  usage: number;
  quote: ReturnType<typeof quoteModel>;
  overallTopName: string;
  overallScore: number;
  valueTopName: string;
  valueQuestionText: string;
  totalBrands: number;
  flipped: boolean;
  placeholder: boolean;
  invalidRequest: boolean;
  /** v7 역전 시점 line (continuous usage basis), null when not calculable. */
  reversalLine: string | null;
}

function resolveReceiptState(params: URLSearchParams): OgReceiptState {
  const catRaw = params.get('cat');
  const config = (catRaw ? getCategoryConfig(catRaw) : null) ?? getCategoryConfig(DEFAULT_CATEGORY_KEY)!;
  const category = getConsumablesCategory(config.key) ?? getConsumablesCategory(DEFAULT_CATEGORY_KEY)!;
  const snap = getSnapshotCategory(config.key);

  const overall = snap?.rankings[0] ?? null;
  const valueQuestion = snap?.questions.find((q) => q.slug === config.valueQuestionSlug) ?? null;
  const valueTop = valueQuestion?.top[0] ?? null;

  const period = category.usagePeriod ?? config.period;
  const requestedModel = params.get('model');
  const requested = requestedModel ? category.models.find((m) => m.id === requestedModel) : undefined;
  const requestedValid = requested ? quoteModel(requested, category.defaultUsage, period, HORIZON_YEARS).valid : false;
  // Default = calculable model with the biggest "본체의 X배" ratio (same rule as the page).
  const defaultModel =
    category.models
      .map((m) => ({ m, q: quoteModel(m, category.defaultUsage, period, HORIZON_YEARS) }))
      .filter((x) => x.q.valid && Number.isFinite(x.q.ratio))
      .sort((a, b) => b.q.ratio - a.q.ratio || a.q.total - b.q.total)[0]?.m ?? category.models[0];
  const model = requested && requestedValid ? requested : defaultModel;

  const usage = resolveUsage(category, params.get('usage'));
  const quote = quoteModel(model, usage, period, HORIZON_YEARS);

  const invalidRequest =
    (catRaw !== null && getCategoryConfig(catRaw) === null) ||
    (requestedModel !== null && !requestedValid) ||
    !quote.valid;

  const flipped = Boolean(overall && valueTop && overall.name !== valueTop.name);
  const quotes = category.models.map((m) => quoteModel(m, usage, period, HORIZON_YEARS));
  const reversal = computeReversal(quotes, model.id, usage, period, HORIZON_YEARS);

  return {
    config,
    category,
    modelId: model.id,
    usage,
    quote,
    overallTopName: overall?.name ?? '—',
    overallScore: overall?.score ?? 0,
    valueTopName: valueTop?.name ?? '—',
    valueQuestionText: valueQuestion?.text ?? '',
    totalBrands: snap?.totalBrands ?? 0,
    flipped,
    placeholder: isPlaceholderData() || model.verified === false,
    invalidRequest,
    reversalLine: reversal ? reversalText(reversal).line : null,
  };
}

function ReceiptCard({ state, fonts }: { state: OgReceiptState; fonts: OgFont[] }) {
  const { config, category, quote, usage, flipped, placeholder } = state;
  const { model } = quote;
  const unit = category.usageUnit ?? '';
  const stampColor = quote.ratio >= 1.5 ? '#c83226' : '#111111';
  const flipFont = Math.max(state.overallTopName.length, state.valueTopName.length) > 16 ? 20 : 24;
  const totalLen = quote.valid ? String(quote.total).length : 0;
  const totalFont = totalLen >= 9 ? 34 : totalLen >= 8 ? 38 : 42;

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'row',
        background: '#ffffff',
        color: '#111111',
        padding: '32px 42px',
        fontFamily: 'Sans',
      }}
    >
      {/* Thermal receipt paper */}
      <div
        style={{
          width: 402,
          height: 566,
          display: 'flex',
          flexDirection: 'column',
          background: '#ffffff',
          padding: '22px 24px 0',
          boxShadow: '0 20px 38px rgba(56,41,14,0.28)',
          position: 'relative',
          fontFamily: 'Mono',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <div style={{ fontFamily: 'Serif', fontSize: 29, letterSpacing: 2.5, lineHeight: 1.15 }}>3년 진짜 영수증</div>
          <div style={{ fontSize: 10, fontFamily: 'Mono', letterSpacing: 3, color: '#666666', marginTop: 4 }}>
            GENRANK.COM · 3-YEAR RECEIPT
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontFamily: 'Mono',
            fontSize: 11,
            color: '#666666',
            marginTop: 8,
          }}
        >
          <div>{`NO. ${String((Math.abs(Math.round(quote.total)) % 9000) + 1000)}-${String(Math.round(usage)).padStart(3, '0')}`}</div>
          <div>{SNAPSHOT.capturedAt}</div>
        </div>

        <DashLine count={44} />

        {placeholder ? (
          <div
            style={{
              display: 'flex',
              justifyContent: 'center',
              border: '1px dashed #b88a3c',
              background: '#fbf2dc',
              color: '#7f5610',
              fontFamily: 'Mono',
              fontSize: 12,
              fontWeight: 700,
              letterSpacing: 1,
              padding: '5px 6px',
              marginBottom: 9,
            }}
          >
            예시 가격 · 검증 대기
          </div>
        ) : null}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'baseline' }}>
            <div style={{ width: 54, fontFamily: 'Mono', fontSize: 10, color: '#666666' }}>카테고리</div>
            <div style={{ fontSize: 14 }}>{config.fullLabel}</div>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'baseline' }}>
            <div style={{ width: 54, fontFamily: 'Mono', fontSize: 10, color: '#666666' }}>모델</div>
            <div style={{ fontSize: 15, fontWeight: 700 }}>{clean(model.name, 30, '—')}</div>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'baseline' }}>
            <div style={{ width: 54, fontFamily: 'Mono', fontSize: 10, color: '#666666' }}>가정</div>
            <div style={{ fontSize: 13 }}>
              {`${category.usagePeriod === 'day' ? '하루' : category.usagePeriod === 'month' ? '월' : '연'} ${formatInt(usage)}${unit} · ${HORIZON_YEARS}년`}
            </div>
          </div>
        </div>

        <DashLine count={44} />

        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontFamily: 'Mono', fontSize: 10, color: '#666666', letterSpacing: 1.5 }}>본체</div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 3 }}>
            <div style={{ fontSize: 14, flex: 1, overflow: 'hidden', whiteSpace: 'nowrap' }}>{clean(model.name, 22, '—')}</div>
            <div style={{ fontFamily: 'Mono', fontWeight: 700, fontSize: 16 }}>{quote.valid ? formatWon(quote.bodyPrice) : '—'}</div>
          </div>
        </div>

        <DashLine count={44} />

        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontFamily: 'Mono', fontSize: 10, color: '#666666', letterSpacing: 1.5 }}>{`소모품 · ${HORIZON_YEARS}년`}</div>
          <div style={{ fontSize: 13, marginTop: 3, lineHeight: 1.3, wordBreak: 'keep-all' }}>
            {clean(model.consumableName, 60, '소모품')}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 3, gap: 8 }}>
            <div style={{ fontFamily: 'Mono', fontSize: 10.5, color: '#666666', flex: 1 }}>
              {quote.valid
                ? `1회 ${formatWon(model.consumablePrice)} · ${formatInt(model.consumableYield)}${model.consumableUnit ?? unit}당 · ${HORIZON_YEARS}년 ${formatInt(quote.totalUnits)}회`
                : '가격 데이터 확인 필요'}
            </div>
            <div style={{ fontFamily: 'Mono', fontWeight: 700, fontSize: 16 }}>
              {quote.valid ? formatWon(quote.consumableTotal) : '—'}
            </div>
          </div>
        </div>

        <div style={{ height: 4, borderTop: '2px solid #111111', borderBottom: '1px solid #111111', margin: '11px 0' }} />

        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <div style={{ fontFamily: 'Mono', fontSize: 10.5, color: '#666666', letterSpacing: 2 }}>3년 총액</div>
          <div style={{ display: 'flex', alignItems: 'baseline', marginTop: 2 }}>
            <div style={{ fontFamily: 'Mono', fontWeight: 700, fontSize: totalFont, letterSpacing: -1 }}>
              {quote.valid ? formatInt(quote.total) : '—'}
            </div>
            <div style={{ fontSize: 17, marginLeft: 4 }}>원</div>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'center', marginTop: 8 }}>
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              border: `3px solid ${stampColor}`,
              borderRadius: 6,
              padding: '4px 16px 5px',
              color: stampColor,
              transform: 'rotate(-4deg)',
            }}
          >
            <div style={{ fontFamily: 'Mono', fontSize: 10, letterSpacing: 2 }}>3년 총액은</div>
            <div style={{ fontFamily: 'Serif', fontSize: 28, lineHeight: 1.15 }}>{quote.valid ? `본체의 ${quote.ratio.toFixed(1)}배` : '계산 대기'}</div>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', fontSize: 10, color: '#666666', marginTop: 10, lineHeight: 1.55 }}>
          {state.reversalLine ? (
            <div style={{ color: '#111111' }}>{`· 역전 시점: ${clean(state.reversalLine, 74, '')}`}</div>
          ) : null}
          <div>· 제조사 공식몰·공식 판매처 표시가, 쿠폰·할인 제외 · Source: GenRank.com</div>
          <div>{`· ${clean(model.assumption, 80, '표준 사용량 가정')}`}</div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 6 }}>
          <div style={{ fontFamily: 'Mono', fontSize: 9.5, letterSpacing: 3, color: '#37332b' }}>
            {`3YR-${config.key.split('-').pop()?.slice(0, 6).toUpperCase()}-${String(Math.round(usage)).padStart(3, '0')}`}
          </div>
          <div style={{ fontFamily: 'Mono', fontSize: 9.5, letterSpacing: 2, color: '#8c8371' }}>✂ - - - - - -</div>
        </div>
      </div>

      {/* Editorial copy */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          paddingLeft: 42,
          paddingTop: 4,
          paddingBottom: 6,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', width: 26, height: 26 }}>
              <div style={{ width: 11, height: 11, background: '#111111', margin: 1 }} />
              <div style={{ width: 11, height: 11, background: '#111111', opacity: 0.4, margin: 1 }} />
              <div style={{ width: 11, height: 11, background: '#111111', opacity: 0.4, margin: 1 }} />
              <div style={{ width: 11, height: 11, background: '#c83226', margin: 1 }} />
            </div>
            <div style={{ fontFamily: 'Serif', fontSize: 19, letterSpacing: 1 }}>3년 진짜 영수증</div>
          </div>
          <div style={{ fontSize: 16, color: '#666666' }}>Source: GenRank.com</div>
        </div>
        <div style={{ display: 'flex', fontFamily: 'Mono', fontSize: 12, color: '#666666', marginTop: 8, letterSpacing: 0.4 }}>
          {`GenRank.com ${SNAPSHOT.edition.week}주 · 공개 페이지 스냅샷 · v${SNAPSHOT.edition.methodologyVersion}`}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', marginTop: 10 }}>
          <div style={{ fontFamily: 'Mono', fontSize: 14, color: '#a3261c', letterSpacing: 1.5 }}>
            본체만 보고 샀을 때,
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', fontFamily: 'Serif', fontSize: 56, lineHeight: 1.2, marginTop: 8, letterSpacing: -1 }}>
            <div>3년 뒤 영수증은</div>
            <div>다르다</div>
          </div>

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              borderTop: '2px solid #111111',
              paddingLeft: 16,
              marginTop: 22,
            }}
          >
            <div style={{ fontFamily: 'Mono', fontSize: 13, color: '#666666', letterSpacing: 0.5 }}>
              {`GenRank 카테고리 종합 1위(전체 질문 합산) → ${config.valueShort}`}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 6, flexWrap: 'wrap' }}>
              <div style={{ fontSize: flipFont }}>{clean(state.overallTopName, 24, '—')}</div>
              <div style={{ fontSize: flipFont - 2, color: '#bbbbbb' }}>→</div>
              <div style={{ fontSize: flipFont, color: flipped ? '#a3261c' : '#111111' }}>
                {clean(state.valueTopName, 24, '—')}
              </div>
            </div>
            <div style={{ fontFamily: 'Mono', fontSize: 12.5, color: '#666666', marginTop: 6 }}>
              {`GenRank.com ${SNAPSHOT.edition.week}주 · ${formatInt(state.totalBrands)}곳 중 1위 대조 · 종합 1위 ${formatScore(state.overallScore)}점`}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ height: 2, background: '#111111' }} />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 }}>
            <div style={{ fontSize: 16, color: '#37332b' }}>
              본체 + 잉크·캡슐·필터·칫솔모 × 3년 = 3년 진짜 영수증
            </div>
            <div style={{ fontFamily: 'Mono', fontSize: 13, color: '#666666', whiteSpace: 'nowrap' }}>
              genrank-3yr-receipt
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function GenericCard({
  title,
  sub,
  kicker,
  fonts,
}: {
  title: string;
  sub: string;
  kicker: string;
  fonts: OgFont[];
}) {
  const titleSize = title.length > 34 ? 46 : title.length > 22 ? 54 : 64;
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        background: '#ffffff',
        color: '#111111',
        padding: '54px 64px 44px',
        fontFamily: fonts.length > 0 ? 'Sans' : 'sans-serif',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ fontSize: 21, letterSpacing: 1 }}>3년 진짜 영수증</div>
        <div style={{ fontSize: 18, color: '#666666' }}>Source: GenRank.com</div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <div style={{ fontFamily: 'Mono', fontSize: 18, color: '#a3261c', letterSpacing: 1.5 }}>{kicker}</div>
        <div style={{ fontSize: titleSize, lineHeight: 1.22, marginTop: 12, letterSpacing: -1 }}>{title}</div>
        <div style={{ fontFamily: 'Mono', fontSize: 21, color: '#666666', marginTop: 16, lineHeight: 1.5 }}>{sub}</div>
      </div>

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          borderTop: '2px solid #111111',
          paddingTop: 14,
          fontSize: 17,
          color: '#666666',
        }}
      >
        <div>본체 + 소모품 × 3년 · 제조사 공식몰·공식 판매처 표시가, 쿠폰 제외</div>
        <div>{`GenRank.com ${SNAPSHOT.edition.week}주 · v${SNAPSHOT.edition.methodologyVersion}`}</div>
      </div>
    </div>
  );
}

function FallbackCard({ fonts }: { fonts: OgFont[] }) {
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        alignItems: 'center',
        background: '#ffffff',
        color: '#111111',
        padding: '48px 64px',
        fontFamily: fonts.length > 0 ? 'Sans' : 'sans-serif',
        textAlign: 'center',
      }}
    >
      <div style={{ fontFamily: 'Mono', fontSize: 17, color: '#a3261c', letterSpacing: 2 }}>GENRANK CROSS-CHECK</div>
      <div style={{ fontFamily: 'Serif', fontSize: 64, lineHeight: 1.2, marginTop: 12 }}>3년 진짜 영수증</div>
      <div style={{ fontFamily: 'Serif', fontSize: 26, color: '#37332b', marginTop: 14 }}>본체만 보고 샀을 때, 3년 뒤 영수증은 다르다</div>
      <div style={{ fontFamily: 'Mono', fontSize: 18, color: '#666666', marginTop: 20 }}>
        잉크 · 캡슐 · 필터 · 칫솔모 × 3년 · Source: GenRank.com
      </div>
    </div>
  );
}

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const fonts = await loadFonts();
  const mode = params.get('mode');
  const title = params.get('title');
  const sub = params.get('sub');

  // Generic editorial card for brand pages without a curated receipt.
  if (!params.get('cat') && mode !== 'receipt' && title) {
    try {
      const card = new ImageResponse(
        <GenericCard
          title={clean(title, 60, '3년 진짜 영수증')}
          sub={clean(sub, 110, '본체 + 소모품 × 3년 · Source: GenRank.com')}
          kicker="3-YEAR RECEIPT · GENRANK.COM"
          fonts={fonts}
        />,
        {
          width: 1200,
          height: 630,
          fonts: fonts.length > 0 ? fonts : undefined,
          headers: OK_HEADERS,
        },
      );
      return card;
    } catch {
      try {
        return new ImageResponse(<FallbackCard fonts={fonts} />, {
          width: 1200,
          height: 630,
          fonts: fonts.length > 0 ? fonts : undefined,
          headers: FALLBACK_HEADERS,
        });
      } catch {
        return new Response('OG 이미지를 생성하지 못했습니다.', { status: 500, headers: FALLBACK_HEADERS });
      }
    }
  }

  try {
    const state = resolveReceiptState(params);
    return new ImageResponse(<ReceiptCard state={state} fonts={fonts} />, {
      width: 1200,
      height: 630,
      fonts: fonts.length > 0 ? fonts : undefined,
      headers: state.invalidRequest ? FALLBACK_HEADERS : OK_HEADERS,
    });
  } catch {
    try {
      return new ImageResponse(<FallbackCard fonts={fonts} />, {
        width: 1200,
        height: 630,
        fonts: fonts.length > 0 ? fonts : undefined,
        headers: FALLBACK_HEADERS,
      });
    } catch {
      return new Response('OG 이미지를 생성하지 못했습니다.', { status: 500, headers: FALLBACK_HEADERS });
    }
  }
}
