import type { UsagePeriod } from './types';

export type CategoryGlyph = 'printer' | 'coffee' | 'water' | 'air' | 'vacuum' | 'oral';

export interface CategoryConfig {
  key: string;
  /** Short label used in tabs. */
  tabLabel: string;
  /** Editorial label used in headings. */
  fullLabel: string;
  english: string;
  glyph: CategoryGlyph;
  period: UsagePeriod;
  /** GenRank question that asks about running cost / value — the "다른 답" side of the flip. */
  valueQuestionSlug: string;
  /** Phrase shown above the flipped answer, e.g. "유지비를 물으면". */
  valueShort: string;
  /** Short tag for question type, e.g. "유지비 질문". */
  valueTag: string;
  /** Whether the value question's #1 is expected to differ from the overall #1. */
  flipExpected: boolean;
  headlineFact: string;
  description: string;
  /** Plain-language note on whether the models are compared on equal terms (shown under the usage panel). */
  fairnessNote?: string;
  /** Label for the "document printers only" comparison filter when a category mixes photo and document printers. */
  docOnlyLabel?: string;
}

export const CATEGORY_CONFIGS: readonly CategoryConfig[] = [
  {
    key: 'products-electronics-printers',
    tabLabel: '프린터',
    fullLabel: '프린터·스캐너',
    english: 'PRINTERS & SCANNERS',
    glyph: 'printer',
    period: 'month',
    valueQuestionSlug: 'printers-have-lowest-ink-running-costs-ko',
    valueShort: '유지비를 물으면',
    valueTag: '유지비 질문',
    flipExpected: true,
    headlineFact: '포토용지·잉크 세트는 장마다 다시 나갑니다',
    description:
      '본체값은 10만~20만 원대여도, 포토프린터 용지·잉크는 장당 수백 원에서 수천 원, 레이저 토너는 몇 천 장마다 수만 원이 다시 나갑니다. 같은 월 출력량에서 3년 총액을 비교합니다.',
    fairnessNote:
      '포토프린터(캐논 SELPHY CP1500)는 엽서(4×6) 1장=용지+잉크 기준, 잉크탱크·레이저는 문서 1장=잉크/토너만(종이값 제외) 기준입니다. 같은 ‘월 100장’이라도 용도와 단가 구성이 다릅니다.',
    docOnlyLabel: '문서용 잉크탱크·레이저만 보기',
  },
  {
    key: 'products-home-coffee-machines',
    tabLabel: '커피머신',
    fullLabel: '커피머신',
    english: 'COFFEE MACHINES',
    glyph: 'coffee',
    period: 'day',
    valueQuestionSlug: 'home-coffee-machines-transactional-capsule',
    valueShort: '캡슐값을 물으면',
    valueTag: '캡슐값 질문',
    flipExpected: true,
    headlineFact: '본체가 싼 캡슐 머신은 잔마다 캡슐값이 붙습니다',
    description:
      '캡슐 머신은 본체가 싸지만 한 잔마다 캡슐값이 붙고, 반자동·전자동 머신은 원두값이 붙습니다. 하루 몇 잔을 마시느냐에 따라 3년 총액의 순위가 달라집니다.',
  },
  {
    key: 'products-home-water-purifiers',
    tabLabel: '정수기',
    fullLabel: '정수기',
    english: 'WATER PURIFIERS',
    glyph: 'water',
    period: 'day',
    valueQuestionSlug: 'home-water-purifiers-transactional-general',
    valueShort: '렌탈 없이 가성비를 물으면',
    valueTag: '가성비 질문',
    flipExpected: true,
    headlineFact: '필터 교체 주기가 3년 비용을 가릅니다',
    description:
      '렌탈 없이 구매해서 직접 관리하는 정수기 기준입니다. 하루 음용수와 필터 정수량에 따라 3년 필터값이 본체값을 넘어설 수 있습니다. 렌탈 월정액은 제외했습니다.',
  },
  {
    key: 'products-home-air',
    tabLabel: '공기청정기',
    fullLabel: '공기청정기',
    english: 'AIR PURIFIERS',
    glyph: 'air',
    period: 'day',
    valueQuestionSlug: 'air-purifiers-offer-value-money-ko',
    valueShort: '가성비를 물으면',
    valueTag: '가성비 질문',
    flipExpected: true,
    headlineFact: '필터 수명과 가동 시간이 3년 비용을 가릅니다',
    description:
      '공기청정기는 본체값보다 필터 교체비가 반복됩니다. 하루 가동 시간을 기준으로 필터 수명을 환산해 3년 총액을 비교합니다. 전기요금은 제외했습니다.',
  },
  {
    key: 'products-home-vacuums',
    tabLabel: '청소기',
    fullLabel: '청소기·로봇청소기',
    english: 'VACUUMS & ROBOT VACUUMS',
    glyph: 'vacuum',
    period: 'day',
    valueQuestionSlug: 'budget-friendly-vacuum-cleaners-ko',
    valueShort: '가성비를 물으면',
    valueTag: '가성비 질문',
    flipExpected: true,
    headlineFact: '먼지봉투·물걸레 패드·필터가 반복 비용입니다',
    description:
      '로봇청소기와 무선청소기는 먼지봉투, 물걸레 패드, 필터 같은 소모품이 계속 필요합니다. 하루 청소 횟수를 기준으로 3년 소모품값을 붙여 비교합니다.',
  },
  {
    key: 'products-beauty-oral',
    tabLabel: '구강케어',
    fullLabel: '구강케어·전동칫솔',
    english: 'ORAL CARE',
    glyph: 'oral',
    period: 'day',
    valueQuestionSlug: 'beauty-oral-best-electric-toothbrush',
    valueShort: '전동칫솔을 물으면',
    valueTag: '전동칫솔 질문',
    flipExpected: false,
    headlineFact: '전동칫솔은 본체보다 칫솔모가 핵심 비용입니다',
    description:
      '전동칫솔은 본체값보다 3개월마다 바꾸는 칫솔모값이 핵심입니다. 하루 양치 횟수와 칫솔모 수명에 따라 3년 총액이 크게 갈립니다. 치약·구강세정제는 제외했습니다.',
  },
] as const;

export function getCategoryConfig(key: string): CategoryConfig | null {
  return CATEGORY_CONFIGS.find((c) => c.key === key) ?? null;
}

export const DEFAULT_CATEGORY_KEY = 'products-electronics-printers';
