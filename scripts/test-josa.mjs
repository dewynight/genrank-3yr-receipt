// Korean particle unit tests — run: node --test scripts/test-josa.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import {
  endsWithBatchim,
  eulReulFor,
  eunNeunFor,
  gwaWaFor,
  igaFor,
  josaFor,
  withEulReul,
  withGwaWa,
  withIga,
} from '../lib/josa.ts';

const consumables = JSON.parse(readFileSync(new URL('../data/consumables.json', import.meta.url), 'utf8'));
const snapshot = JSON.parse(readFileSync(new URL('../data/genrank-snapshot.json', import.meta.url), 'utf8'));

// The 6 category first-screen (default) products — what `{model.name}을(를) 사면` renders for each tab.
const FIRST_SCREEN = [
  ['products-electronics-printers', '캐논 SELPHY CP1500', '을'],
  ['products-home-coffee-machines', '네스카페 돌체구스토 지니오 S 쉐어', '를'],
  ['products-home-water-purifiers', '브리타 마렐라 쿨 2.4L (필터 1개 포함)', '을'],
  ['products-home-air', '삼성 공기청정기 블루스카이 3100 AP70F03102RVD', '를'],
  ['products-home-vacuums', 'LG 코드제로 A5 + 컴팩트타워 A520WC', '를'],
  ['products-beauty-oral', '필립스 소닉케어 전동칫솔 2팩 HX4047/43', '을'],
];

// The 6 category AI #1 names in the public GenRank snapshot.
const AI_TOP1 = [
  ['products-electronics-printers', '캐논 SELPHY CP1500', '을'],
  ['products-home-coffee-machines', 'Breville Barista Express', '를'],
  ['products-home-water-purifiers', '코웨이', '를'],
  ['products-home-air', 'LG전자', '를'],
  ['products-home-vacuums', '로보락 S10 MaxV Ultra', '를'],
  ['products-beauty-oral', 'Philips Sonicare', '를'],
];

test('캐논 SELPHY CP1500 → 을 (0 = 영, ㅇ 받침)', () => {
  assert.equal(eulReulFor('캐논 SELPHY CP1500'), '을');
  assert.equal(withEulReul('캐논 SELPHY CP1500'), '캐논 SELPHY CP1500을');
});

test('6개 카테고리 첫 화면 기본 제품명: 받침에 맞는 을/를', () => {
  for (const [key, name, expected] of FIRST_SCREEN) {
    assert.equal(eulReulFor(name), expected, `${key} · ${name}`);
  }
});

test('6개 카테고리 AI 1위 제품명: 받침에 맞는 을/를', () => {
  for (const [key, name, expected] of AI_TOP1) {
    assert.equal(eulReulFor(name), expected, `${key} · ${name}`);
  }
  // The AI #1 names above are the snapshot's rank-1 rows — make sure the data still says so.
  for (const [key, name] of AI_TOP1) {
    const cat = snapshot.categories.find((c) => c.key === key);
    assert.equal(cat?.rankings.find((r) => r.rank === 1)?.name, name, `${key} rank 1`);
  }
});

test('소비재 데이터의 6개 카테고리 전체 모델명 + 선반 프리셋', () => {
  const expected = {
    '캐논 SELPHY CP1500': '을',
    '엡손 에코탱크 L3256': '을',
    '브라더 DCP-T536DW': '를',
    '브라더 HL-B2180DW': '를',
    'Breville Barista Express (BES870)': '을',
    '필립스 전자동 커피머신 1000 시리즈 EP0820/00': '을',
    '네스프레소 에센자 미니 C30': '을',
    '네스카페 돌체구스토 지니오 S 쉐어': '를',
    'LG 퓨리케어 정수기 (듀얼, 냉정) WU823AS': '를',
    'LG 퓨리케어 오브제컬렉션 정수기 (맞춤 lite, 냉온정) WD520AWB': '를',
    '브리타 마렐라 쿨 2.4L (필터 1개 포함)': '을',
    '삼성 비스포크 AI 정수기 (냉/온/정수) RWP70F15ANB': '를',
    'LG 퓨리케어 360° 공기청정기 Hit 50㎡ AS156HWWC': '를',
    '위닉스 타워프라임 플러스 ATTM115-MWK': '를',
    '삼성 공기청정기 블루스카이 3100 AP70F03102RVD': '를',
    'LG 코드제로 A5 AS520WA': '를',
    'LG 코드제로 A5 + 컴팩트타워 A520WC': '를',
    '다이슨 V15 오리진 플러피 (SV51)': '을',
    '로보락 S10 MaxV Ultra Steam': '을',
    '필립스 소닉케어 전동칫솔 2팩 HX4047/43': '을',
    '오랄비 전동칫솔 Pro 1 Dual Pack (2개입)': '을',
    '아쿠아픽 음파전동칫솔 AQ-120': '을',
    '프린터 · 엡손 에코탱크 L3256': '을',
    '커피머신 · 네스프레소 에센자 미니 C30': '을',
    '정수기 · 브리타 마렐라 쿨 2.4L': '를',
    '공기청정기 · LG 퓨리케어 360 Hit': '를',
    '청소기 · LG 코드제로 A5': '를',
    '구강케어 · 필립스 소닉케어 2팩': '을',
  };
  let checked = 0;
  for (const cat of consumables.categories) {
    for (const model of cat.models) {
      assert.ok(model.name in expected, `missing expectation for ${model.name}`);
      assert.equal(eulReulFor(model.name), expected[model.name], `${cat.categoryKey ?? ''} · ${model.name}`);
      checked += 1;
    }
  }
  assert.ok(checked >= 19, `checked ${checked} model names`);
  for (const [label, particle] of Object.entries(expected)) {
    assert.equal(eulReulFor(label), particle, label);
  }
});

test('한글 받침 · 숫자 · 영문 · 따옴표/괄호/기호 건너뛰기', () => {
  assert.equal(endsWithBatchim('항목'), true);
  assert.equal(endsWithBatchim('브라더 DCP-T536DW'), false); // W = 더블유
  assert.equal(endsWithBatchim('「브라더 DCP-T536DW」'), false); // closing quote skipped
  assert.equal(endsWithBatchim('다이슨 V15 오리진 플러피 (SV51)'), true); // ) skipped → 1 = 일
  assert.equal(endsWithBatchim('AS156HWWC'), false); // C = 시
  assert.equal(endsWithBatchim('L'), true); // 엘
  assert.equal(endsWithBatchim('M'), true); // 엠
  assert.equal(endsWithBatchim('N'), true); // 엔
  assert.equal(endsWithBatchim('R'), true); // 알
  assert.equal(endsWithBatchim('S'), false); // 에스
  assert.equal(endsWithBatchim('F'), false); // 에프
  assert.equal(endsWithBatchim('2.4L'), false); // 리터 (단위)
  assert.equal(endsWithBatchim('5kg'), true); // 킬로그램 (단위)
  for (let d = 0; d <= 9; d++) {
    assert.equal(eulReulFor(`모델 ${d}`), [0, 1, 3, 6, 7, 8].includes(d) ? '을' : '를', `digit ${d}`);
  }
  assert.equal(eulReulFor(''), '를');
});

test('이/가 · 은/는 · 과/와 도 같은 규칙', () => {
  assert.equal(igaFor('브라더 DCP-T536DW'), '가');
  assert.equal(igaFor('캐논 SELPHY CP1500'), '이');
  assert.equal(withIga('캐논 SELPHY CP1500'), '캐논 SELPHY CP1500이');
  assert.equal(eunNeunFor('브라더 DCP-T536DW'), '는');
  assert.equal(eunNeunFor('캐논 SELPHY CP1500'), '은');
  assert.equal(gwaWaFor('잉크'), '와'); // 잉크 = ㅡ (no 받침)
  assert.equal(gwaWaFor('토너'), '와');
  assert.equal(gwaWaFor('캐논'), '과');
  assert.equal(gwaWaFor('검색어'), '와');
  assert.equal(withGwaWa('캐논'), '캐논과');
  assert.equal(josaFor('캐논', 'eun-neun'), '은');
});
