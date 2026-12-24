import type { CategoryConfig } from './categories';
import type { ModelQuote } from './calc';
import type { CategoryView } from './data';
import { formatInt, formatWon } from './format';
import type { ConsumablesCategory } from './types';
import { periodWord } from './ui-state';

export interface ReceiptTextInput {
  config: CategoryConfig;
  category: ConsumablesCategory;
  quote: ModelQuote;
  usage: number;
  view: CategoryView | null;
}

export function usagePhrase(input: ReceiptTextInput): string {
  const unit = input.category.usageUnit ?? '';
  return `${periodWord(input.category.usagePeriod ?? input.config.period)} ${formatInt(input.usage)}${unit} 기준`;
}

export function buildReceiptSummary(input: ReceiptTextInput): string {
  const { config, category, quote, usage, view } = input;
  const { model } = quote;
  const parts: string[] = [];
  if (quote.valid) {
    parts.push(
      `[3년 진짜 영수증] ${model.name} — 본체 ${formatWon(quote.bodyPrice)} + 3년 소모품 ${formatWon(quote.consumableTotal)} = 3년 총액 ${formatWon(quote.total)} (본체의 ${quote.ratio.toFixed(1)}배)`,
    );
    parts.push(usagePhrase(input));
    parts.push('제조사 공식몰·공식 판매처 표시가·쿠폰 제외');
  } else {
    parts.push(`[3년 진짜 영수증] ${model.name} — ${usagePhrase(input)} · 가격 확인 필요`);
  }
  if (view && view.overallTop && view.valueTop) {
    const valueText = config.valueShort.endsWith('물으면') ? config.valueShort : `${config.valueShort} 물으면`;
    const qText = view.valueQuestion?.text ? `“${view.valueQuestion.text}” ` : '';
    if (view.flipped) {
      parts.push(
        `GenRank 카테고리 종합 1위(전체 질문 합산) ${view.overallTop.name}, ${valueText} ${qText}1위는 ${view.valueTop.name} (GenRank.com ${view.weekLabel})`,
      );
    } else {
      parts.push(`${qText}GenRank 질문에서도 1위는 ${view.valueTop.name} (GenRank.com ${view.weekLabel})`);
    }
  }
  parts.push('Source: GenRank.com');
  return parts.join(' · ');
}

export function buildReceiptTitle(input: ReceiptTextInput): string {
  const { quote } = input;
  const { model } = quote;
  if (!quote.valid) return `${model.name} 3년 소모품 영수증`;
  return `${model.name} 3년 총액 ${formatWon(quote.total)} (본체의 ${quote.ratio.toFixed(1)}배)`;
}

export function buildReceiptDescription(input: ReceiptTextInput): string {
  const { config, quote, view } = input;
  const { model } = quote;
  const base = quote.valid
    ? `본체 ${formatWon(quote.bodyPrice)} + 3년 소모품 ${formatWon(quote.consumableTotal)} = 3년 총액 ${formatWon(quote.total)} (본체의 ${quote.ratio.toFixed(1)}배). ${usagePhrase(input)}.`
    : `${usagePhrase(input)} · 가격 데이터 확인 필요.`;
  const flip =
    view && view.overallTop && view.valueTop && view.flipped
      ? ` GenRank 카테고리 종합 1위(전체 질문 합산) ${view.overallTop.name}, ${config.valueShort} ${view.valueTop.name}.`
      : '';
  return `${model.name} ${config.fullLabel} 3년 진짜 영수증. ${base}${flip} Source: GenRank.com`;
}

/** Keep text compact for metadata and OG captions. */
export function truncateText(value: string, max: number): string {
  const text = value.replace(/\s+/g, ' ').trim();
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1)}…`;
}
