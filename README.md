# 3년 진짜 영수증 — AI 추천 1위는, 3년 영수증에선 최고액이었다

<p align="center">
  <img src="docs/screenshots/desktop-1440-home-top.png" alt="1440×900 데스크톱 홈 첫 화면(v6) — AI 추천 1위, 3년 뒤 얼마? · 핵심 숫자 1,446,660원 · 심플 열전사 영수증 1장 · 빨간 1위→4위 도장 · 사용량 슬라이더" width="860" /><br />
  <img src="docs/screenshots/mobile-390-home-top.png" alt="390×844 모바일 홈 첫 화면(fold) — 핵심 숫자·내 선반에 담기·.ics 교체 알림·심플 영수증 상단" width="240" />
</p>

GenRank 개발 트랙 0612 · **본체 가격만 보면 놓치는 3년 소모품 비용**(잉크·캡슐·필터·칫솔모·먼지봉투)을
GenRank.com 주간 AI 추천 순위·점수와 공식몰 실측 가격으로 계산해 **열전사 영수증**으로 보여 주는 Next.js 16 App Router 웹앱입니다.

- **v6 심플 UI (순백·가로선)**: 상위권 1·2위 벤치마크대로 화면을 다시 짰습니다 — 순백(`#ffffff`) 바탕·먹색(`#111111`) 텍스트·포인트 색 1개(영수증 빨간 도장 `#c83226`),
  색 띠·카드 격자·pill 칩 제거. **첫 화면은 데스크톱 2단** — 왼쪽에 조용한 상황 문구(`결제 전날 밤, 프린터·커피머신·칫솔 사기 직전.`), 큰 제목(`AI 추천 1위, 3년 뒤 얼마?`), 카테고리 텍스트 탭 6개,
  **핵심 큰 숫자**(`1,446,660원` + `본체의 7.7배 · AI 1위 → 총액 4위`), `내 선반에 담기`·`.ics 교체 알림` 버튼 / 오른쪽에 **심플 열전사 영수증 1장**(빨간 `AI 1위 → 총액 4위` 스탬프)과 사용량 슬라이더 1개.
  첫 화면 아래 **「AI 1위 역전 목록」**은 가로선 리스트(모델명 · `AI 1위 → 총액 4위` · 금액 · `2026-52주, GenRank.com 원문 ↗`)로, 상세 지표는 접어 둡니다.
- 핵심 질문: **"AI가 1위라고 한 그 제품, 3년 뒤 영수증은 몇 위·얼마인가"** — 6개 카테고리 중 3곳(프린터·커피머신·구강케어)에서
  GenRank 종합 1위가 3년 총액 최고액으로 뒤집혔고, AI 1위 대비 실측 최선 선택의 3년 절감액 합계는 2,651,060원입니다(기본 사용량 기준, 2026-52주).
- **누가 언제 여는가**: 이사·신혼 직후 프린터·커피머신·전동칫솔을 **결제하기 전날 밤**, “AI 1위” 제품이 정말 싼지 확인하려는 **30대 직장인** —
  결제 전날 밤 AI 착각 지수와 3년 영수증을 확인하고, 사고 난 뒤엔 내 선반과 `.ics` 교체 알림으로 3년 유지비를 추적합니다(히어로·설명문 첫 줄에 동일 명시).
- **v4·v5 유지 기능**: 내 가전 선반(localStorage·공유 URL), RFC 5545 `.ics` 반복 교체 알림, 손익분기 역전일(BEP) SVG 차트, 공식몰 정품 소모품 링크,
  문서용 토글·공정성 고지, AI 착각 지수·점수당 3년 비용·절감액(`<details>` 접기·카테고리 표·영수증 1줄 지표)·행별 GenRank 원문 링크 — 기능 회귀 0건. (v5의 고정 모바일 하단 바는 히어로 버튼으로 대체해 제거)
- 법적 안전 카피: "미끼"·"속였다" 같은 단정 없이 **"AI 추천 1위, 3년 영수증에선 최고액이었다"**처럼 사실만 서술합니다.
- 출처: 카테고리·순위·질문·AI 착각 지수 **각 데이터 행마다** `GenRank 원문 보기 ↗` 링크와 `2026-52주 측정` 표기를 답니다.
  URL은 `lib/urls.ts`의 기존 공개 경로(`https://www.genrank.com/ko-kr/c/<key>`, `/e/<slug>`, `/q/<slug>`, `/w/<weekStart>/c/<key>`)만 사용합니다.

> 라이브: **https://genrank-3yr-receipt.vercel.app** · 저장소: **https://github.com/dewynight/genrank-3yr-receipt**
> 기존 `/workspace/genrank-rfp-builder/`는 건드리지 않았고, 이 앱은 `/workspace/genrank-3yr-receipt/`에 독립적으로 구축했습니다.

---

## 1. 빠르게 실행

```bash
cd /workspace/genrank-3yr-receipt
export PATH=/workspace/.local/node-v26/bin:$PATH   # 이 작업 환경의 Node 26 경로
cp .env.example .env.local                          # 필요 시
npm run build && npm run start                      # http://localhost:3000
```

환경변수 (`.env.example` 참고):

| 변수 | 설명 |
|---|---|
| `GENRANK_API_KEY` | GenRank.com API v2 키. **서버 전용**(`NEXT_PUBLIC_` 금지). 브라우저 번들·HTML 어디에도 노출되지 않음. |
| `GENRANK_API_BASE_URL` | (선택) API v2 베이스 URL. 로컬 mock 검증용. 기본 `https://www.genrank.com/api/v2`. |
| `NEXT_PUBLIC_SITE_URL` | (선택) canonical·OG·sitemap 오리진. 예: `https://genrank-3yr-receipt.vercel.app`. |

---

## 2. 라우트

| 경로 | 렌더 | 설명 |
|---|---|---|
| `/` | SSR (`force-dynamic`) | 첫 화면. 6개 카테고리 탭 + GenRank 교차 대조 카드 + 사용량 슬라이더 + 모델 선택 + **실시간 열전사 3년 영수증**. `?cat=&model=&usage=` 재현 URL 지원(서버에서 읽어 OG 메타데이터까지 생성). |
| `/c/[key]` | SSG + ISR 3600s | 카테고리 상세. 계산기 + 전체 모델 3년 총액 비교표 + GenRank 상위 10·질문별 Top3 + 모델별 안내/대체 기준. `?model=&usage=` 딥링크는 클라이언트에서 1회 읽음(정적 페이지 유지). |
| `/b/[id]` | 동적 + ISR 3600s | GenRank 엔티티(브랜드/모델) 페이지. 엔티티 순위·3년 영수증 요약·해당 브랜드가 상위 3위에 든 질문, API 응답이 있으면 함께 언급된 브랜드·인용 출처·최근 4주 순위 추이까지 표시. |
| `/api/og` | 동적 | `mode=receipt&cat=&model=&usage=` → 1200×630 PNG 영수증 카드. `title`/`sub` → 브랜드용 일반 카드. 성공 시 `s-maxage=86400`, 폴백·잘못된 요청 시 **`s-maxage=60`**. |
| `/api/category/[key]` | 동적 | 홈에서 카테고리 탭을 바꿀 때 클라이언트가 호출하는 JSON. 같은 `getCategoryView` + v5 `gap`(AI 착각 지수·점수당 3년 비용·절감액) 포함. |
| `/api/gap-index` | 동적 | **v5** 주간 AI 착각 지수 보드 JSON — 카테고리별 `aiGapIndex`·`rows[].costPerScore`·`savingsVsAiTop`·`byModel genrankUrl`·`weekLabel` 등 계산 엔진 1차 출력 필드. |
| `/sitemap.xml`, `/robots.txt` | 동적 | 홈 + 6개 카테고리 + 주요 브랜드(상위 3곳 + 수록 모델 매칭) = 36개 URL. |

`/nonexistent`, `/b/unknown-slug` → 404 (`not-found.tsx`), 런타임 오류 → `error.tsx`.

---

## 3. 데이터

### 3-1. `data/consumables.json` — 공식몰 실측 가격 (placeholder: false, 6카테고리 22모델)

`downloads/genrank-3yr-receipt/data/consumables.json`(공식가격 데이터조사 완료본, `placeholder: false`)을
동일 스키마로 반영했습니다. 22개 모델 중 **21개 `verified: true`**, **`로보락 S10 MaxV Ultra Steam`만 `verified: false`**
(`consumablePrice: null` → "소모품 가격 미확인"으로 표기하고 계산에서 제외, 가짜 숫자 없음).

| 카테고리 | 모델 수 | 기본 사용량 | 기본 선택(가장 큰 "본체의 X배") |
|---|---:|---|---|
| 프린터·스캐너 | 4 | 월 100장 | 캐논 SELPHY CP1500 → 189,000 + 1,257,660 = **1,446,660원 (7.65×)** vs 엡손 L3256 296,600원 (1.24×) |
| 커피머신 | 4 | 하루 2잔 | 네스카페 돌체구스토 지니오 S → 79,900 + 1,017,130 = **1,097,030원 (13.73×)** · 네스프레소 에센자 미니 1,795,800원 (8.20×) |
| 정수기 | 4 | 하루 5L | 브리타 마렐라 쿨 2.4L → 24,490 + 314,930 = **339,420원 (13.86×)** |
| 공기청정기 | 3 | 하루 12시간 | 삼성 블루스카이 3100 334,900원 (1.41×) |
| 청소기·로봇청소기 | 4 (1개 제외) | 하루 1회 | LG 코드제로 A5 + 컴팩트타워 895,990원 (1.38×) |
| 구강케어(전동칫솔) | 3 | 하루 2회 | 필립스 소닉케어 2팩 313,590원 (2.57×) |

- 각 모델의 `name / brand / type / unitPrice / unitPriceSourceUrl / consumableName / consumablePrice /
  consumableYield / consumableUnit / consumableSourceUrl / checkedAt / priceBasis / assumption / verified /
  genrankSlug / note`를 타입으로 검증해 그대로 사용합니다.
- `genrankSlug`는 데이터가 지정한 GenRank 엔티티(모델 또는 브랜드) 슬러그입니다. 모델명과 다른 브랜드 엔티티에
  붙은 경우(예: `LG전자`, `브리타`)에는 UI가 `GenRank 4위(LG전자)`처럼 **엔티티 이름을 함께 표기**합니다.
- `note`는 모델 목록의 "안내" 스트립, 가격 출처 패널, 카테고리 페이지 "모델별 안내 · 대체 기준", 브랜드 페이지 요약,
  영수증 하단(`· 안내: …`, URL은 제거·150자 문장 경계 제한)에 노출합니다. **브리타 XL→마렐라 쿨 대체, 필립스 1200→1000 대체,
  삼성 블루스카이 필터 호환 안내**가 여기에 그대로 드러납니다. 수집 절차 메모(robots.txt 차단·카카오스토어 미수집 등)는
  `collectionNote`로 분리해 화면에서는 `<details>` 접기로만 보이도록 했습니다.
- `placeholder: true`인 예시 데이터로 빌드해도 동작합니다(영수증 상단 "예시 가격 · 검증 대기" 밴드, "예시" 태그,
  카테고리 카드 아래 안내, `receipt-caption`). 현재 파일은 `placeholder: false`라 **어디에도 예시 배지가 나오지 않습니다.**

### 3-2. `data/genrank-snapshot.json` — 공개 페이지 스냅샷 (2026-52주 · 2026-12-20 에디션 · v7.2)

2026-12-24에 `genrank.com/ko-kr/c/<key>` 공개 페이지에서 확인한 값(카테고리 6개, 종합 순위 상위 20~30곳,
질문 43개와 질문별 Top3·질문 랭킹 점수·브랜드 수)을 정적 레이어로 둡니다. API를 호출하지 않고도 항상 같은 주차의
실제 값을 보여 주기 위한 장치이며, API 응답이 오면 아래 규칙으로 덮어씁니다.

### 3-3. GenRank API v2 연동 (`lib/genrank.ts`, `lib/data.ts`)

- `Authorization: Bearer ${process.env.GENRANK_API_KEY}`, `language=ko` 필수. `server-only` 모듈로 클라이언트 import 불가.
- 모든 요청을 **Next 데이터 캐시 `unstable_cache(..., { revalidate: 3600 })`** 로 1시간 캐시하고, 캐시 엔트리에
  `fetchedAt`(실제 응답을 받은 시각)·`nextRefreshAt`(fetchedAt + 3600초)을 함께 저장합니다. 5초 타임아웃(`AbortSignal.timeout`).
  → 화면에 `측정 주 2026-52주 · API 캐시 갱신 2026-12-25 00:54 KST · 다음 갱신 예정 01:54 KST · 1시간(3600초) 캐시 후 자동 갱신`을 표시.
- 카테고리 1개 뷰를 만들 때 호출하는 엔드포인트(3회):
  1. `GET /categories/{key}/rankings?language=ko&limit=30` — 종합 순위
  2. `GET /categories/{key}/questions?language=ko&limit=30` — 질문 텍스트
  3. `GET /questions/{valueQuestionSlug}/history?language=ko&weeks=1` — **유지비·가성비 질문 1위(Top3)** 실시간 대조
  - 브랜드 페이지는 `GET /entities/{id}/overview?language=ko`를 추가로 호출합니다(함께 언급된 브랜드·인용 출처·4주 추이).
- **429(분당·일일 한도)·5xx·네트워크 실패 시**:
  - 모듈 메모리에 쿨다운(한도 초과 15분~`retry_at` 최대 60분, 기타 5분)을 두어 요청마다 재시도하지 않습니다.
  - 해당 카테고리 뷰를 **스냅샷 폴백**으로 즉시 만들고, 화면에 안내 문구를 띄웁니다:
    `GenRank API 일일 한도를 모두 사용해, 2026-12-24에 확인한 공개 페이지 스냅샷(2026-52주 · 2026-12-20 에디션 · v7.2)으로 표시합니다. 한도는 매일 00:00 KST에 초기화됩니다.`
  - `GENRANK_API_KEY` 미설정·401·403도 각각의 안내 문구로 폴백합니다.
- 폴백 상태에서도 `flip-card` 우측 상단 표기가 `공개 페이지 스냅샷`으로 바뀌고, API 응답 시 `API v2`로 바뀝니다.
- `/api/og`는 외부 API를 호출하지 않습니다(스냅샷 + `consumables.json`만 사용 → 빠르고 안정적).

---

## 4. 계산 로직 (`lib/calc.ts`)

- `연 사용량 = 사용량 × (하루 365 | 월 12 | 연 1)`
- `3년 소모품 구매 횟수 = ⌈연 사용량 × 3 ÷ consumableYield⌉` (부동소수점 오버슈트 보정 `-1e-9`)
- 연차별 금액: `1년차 = ⌈1년분⌉`, `2년차 = ⌈2년분⌉ − ⌈1년분⌉`, `3년차 = ⌈3년분⌉ − ⌈2년분⌉` (누적 반올림)
- `3년 총액 = 본체 + 소모품 단가 × 구매 횟수`, `배수 = 3년 총액 ÷ 본체`, `소모품 비중 = 소모품 합계 ÷ 3년 총액`
- 가격·수명이 없는 모델(`unitPrice/consumablePrice/consumableYield` 중 null)은 `invalidReason`("소모품 가격 미확인")으로
  계산에서 제외 — 목록에서 비활성 표시, 비교표에 "계산 제외" 행으로만 노출, 기본 선택에서 배제.
- **기본 선택 모델** = 유효 모델 중 `배수(3년 총액 ÷ 본체)`가 가장 큰 모델. 첫 영수증에서 카테고리의 핵심 차이가 가장
  선명하게 보이도록 하는 규칙이며, 같은 사용량 가정으로 모든 모델을 비교합니다.
- 화면·영수증·공유 요약의 모든 숫자는 이 순수 함수에서 나오고, SSR과 클라이언트가 같은 값을 계산합니다.

---

## 5. GenRank 교차 로직 (핵심 발견)

카테고리마다 `lib/categories.ts`에 **유지비·가성비 질문 슬러그**를 고정해 두고, `종합 1위`(모든 질문 합산)와
`그 질문의 1위`를 나란히 보여 줍니다.

| 카테고리 | GenRank 카테고리 종합 1위(전체 질문 합산) | 유지비·가성비 질문 | 그 질문 1위 | 역전 | 3년 총액 차이(기본 가정) |
|---|---|---|---|---|---|
| 프린터·스캐너 | 캐논 SELPHY CP1500 (63.9) · **1,446,660원 (7.7배)** | `printers-have-lowest-ink-running-costs-ko` “잉크 등 유지비가 적게 드는 프린터는?” | 엡손 에코탱크 L3256 · **296,600원 (1.2배)** | ✓ | **4.9배 (1,150,060원)** |
| 커피머신 | Breville Barista Express (109.4) · **2,351,640원 (2.0배)** | `home-coffee-machines-transactional-capsule` “캡슐값 부담 적은 캡슐 커피머신 추천해 줘” | 네스프레소 에센자 미니 · **1,795,800원 (8.2배)** | ✓ | **1.3배 (555,840원)** |
| 정수기 | 코웨이 (108.2) · 데이터 없음(공식 가격 실측 대상 아님) | `home-water-purifiers-transactional-general` “렌탈 말고 사서 쓰기 좋은 가성비 정수기 뭐 있어?” | 브리타 마렐라XL · 대체 수록 모델 브리타 마렐라 쿨 **339,420원 (13.9배)** | ✓ | — |
| 공기청정기 | LG전자 (143.8) · 데이터 없음 | `air-purifiers-offer-value-money-ko` “가성비 좋은 공기청정기는?” | 위닉스 제로 S · 데이터 없음 | ✓ | — |
| 청소기·로봇청소기 | 로보락 S10 MaxV Ultra (66.9) · **소모품 가격 미확인으로 3년 계산 제외** | `budget-friendly-vacuum-cleaners-ko` “가성비 좋은 청소기는?” | 디베아 ALLNEW22000+ · 데이터 없음 | ✓ | — |
| 구강케어 | Philips Sonicare (88.3) · **313,590원 (2.6배)** | `beauty-oral-best-electric-toothbrush` “음파 전동칫솔 좋은 브랜드 추천해 줘” | Philips Sonicare · 313,590원 (2.6배) | 같음(정직하게 표기) | — |

- 왼쪽 라벨은 카테고리 범위를 함께 적습니다: `전체 질문 합산 · 공기청정기 및 냉난방 가전 8개 질문 · 338곳`. 수록 모델이 없는 쪽은
  `3년 계산 데이터 없음`과 사유 한 줄(`공식 가격 실측 대상 모델 아님` 등)을 표기합니다.
- 프린터는 포토프린터(엽서 1장=용지+잉크)와 잉크탱크·레이저(문서 1장=잉크/토너만, 종이값 제외)를 섞어 비교한다는
  `fairnessNote`를 사용량 패널 아래에 고지하고, **"문서용 잉크탱크·레이저만 보기"** 토글로 포토프린터를 빼고 3종만 비교할
  수 있습니다(기본 100장 기준 최저 브라더 DCP-T536DW 294,900원). 포토프린터 선택 시 사용량 옆에 `엽서 1장=용지+잉크 기준` 배지가 붙습니다.

- 구강케어는 질문을 바꿔도 1위가 같아서 카드가 `같음 — 질문을 바꿔도 1위가 같습니다`로 표시되고, 대신 3년 칫솔모
  비용에서 차이가 난다는 설명으로 연결합니다.
- 질문 원문 링크: `https://www.genrank.com/ko-kr/q/<slug>`, 카테고리: `/ko-kr/c/<key>`, 엔티티: `/ko-kr/e/<slug>`,
  주차 에디션: `/ko-kr/w/<week_start>/c/<key>`.

---

## 6. 화면·디자인 — v6 순백·가로선 시스템

- **순백(`#ffffff`) 바탕 + 먹색(`#111111`) 텍스트 + 포인트 색 1개**(영수증 빨간 도장 `#c83226`)만 씁니다. 색 띠·카드 격자·파스텔 배지·둥근 pill 칩은 없습니다. 그림자는 영수증 종이에만 아주 옅게(`0 14px 34px rgba(0,0,0,.06)`).
- **정보 위계는 얇은 가로선(`1px solid #e5e5e5`)과 넉넉한 여백**으로 만듭니다. 섹션은 `border-top: 1px solid #e5e5e5`, 패딩 60px(모바일 44px), 제목 28px(모바일 23px), 리스트 첫 줄 위는 `1px solid #111`.
- **첫 화면(데스크톱 2단 / 모바일 1단)** — `components/ReceiptCalculator.tsx`
  - 상단 헤더(`components/SiteHeader.tsx`): 로고 + 메뉴 3개(`카테고리` · `내 선반` · `GenRank.com ↗`)만 60px 높이로 얇게.
  - 왼쪽 컬럼: 조용한 상황 문구(`결제 전날 밤, 프린터·커피머신·칫솔 사기 직전.`) → H1(`AI 추천 1위, 3년 뒤 얼마?`) → 카테고리 텍스트 탭 6개(활성 underline, pill 없음) → 모델명(누르면 전체 모델 목록으로 스크롤) → **핵심 큰 숫자**(`1,446,660원` + `본체의 7.7배 · AI 1위 → 총액 4위`) → 주 버튼 **`내 선반에 담기`**(단색) + 보조 버튼 **`.ics 교체 알림`**(1px 선) → 조용한 밑줄 링크(공식몰 구매 · 영수증 공유 · 카테고리 상세).
  - 오른쪽 컬럼: **심플 열전사 영수증 1장**(`components/ReceiptPaper.tsx` — 모델/가정/GenRank → 본체 → 소모품·3년 → 3년 총액 → 빨간 `AI 1위 → 총액 4위` 도장 → 1줄 AI 착각 지표) + **바로 아래 사용량 슬라이더 1개** + 가격 수집일 캡션. 바코드·톱니 하단·일련번호·연차별 3행은 덜어 냈습니다.
- **첫 화면 아래 「AI 1위 역전 목록」** — `components/ReversalList.tsx`: 카드 격자 대신 가로선 리스트(`border-bottom`) 1줄씩.
  - 각 행: 모델명(카테고리) · `AI 1위 → 총액 4위` · **금액** + 맨 아래 작고 조용한 밑줄 링크 한 줄(`2026-52주, GenRank.com 원문 ↗`). 모델명을 누르면 `/?cat=<key>#top`으로 그 카테고리 영수증이 됩니다.
  - 실측 표본 없는 3곳(코웨이·LG전자·로보락)은 `실측 표본이 없는 3곳 — 코웨이 · LG전자 · 로보락 S10 MaxV Ultra` `<details>` 안에 `표본 없음` 1줄씩.
  - `상세 지표 — AI 착각 지수 · 점수당 3년 비용 · 절감액 · BEP · API 갱신 시각` `<details>` 안에 요약 3칸·카테고리별 지수/절감액/점수당 비용/BEP/원문 링크·계산식 공개를 모두 유지.
- **그 아래**(`<details>` 접기 3종 + 가로선 목록): `프린터·스캐너 — 전체 모델 3년 영수증`(검색·문서용 필터·모델 행 선택 — 영수증·핵심 숫자 즉시 재계산) → 접기 3종(`GenRank 종합 1위 vs 유지비 질문 1위` FlipCard · `손익분기 역전일 (BEP)` · `가격 출처 · 계산 가정`) → `내 선반` → `카테고리별 3년 영수증`(가로선 6줄) → `계산 방법`.
- **상호작용**: 슬라이더·모델 행 선택 즉시 3년 총액·도장 재계산 + `history.replaceState`로 `?cat=&model=&usage=` URL 동기화. 공유 모달(재현 URL·한 줄 요약·OG 이미지·X 공유).
- **접근성**: `role="tablist/tab"`, `role="radiogroup/radio"`, `aria-checked`, `aria-pressed`, `aria-label`, 포커스 링(`#c83226`), 모달 `aria-modal`, 모션 최소화 설정 존중.

---

## 7. 폰트

- 화면 CSS: 시스템 폰트 스택(`Pretendard` → `Noto Sans CJK KR` → 시스템), 영수증 숫자 모노스페이스.
- OG 이미지(`next/og` satori): `assets/fonts/`의 서브셋 3종.
  - `SansKR.ttf` (2.4MB) — 한글 전체 음절 `U+AC00–D7A3` + ASCII + 문장부호
  - `MonoKR.ttf` (2.4MB) — 같은 범위의 고정폭(Noto Sans Mono CJK KR) → 영수증 본문
  - `SerifKR.ttf` (48KB) — 헤드라인·브랜드명·스탬프 정적 글자만(Noto Serif CJK KR)
- 다시 만들 때(Noto CJK는 `/usr/share/fonts/pickle-hwp/`에 있음):
  ```bash
  pyftsubset /usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.ttf \
    --unicodes="U+0020-007E,U+00A0-00FF,U+2000-206F,U+2190-21FF,U+25A0-25FF,U+3000-303F,U+3130-318F,U+AC00-D7A3,U+FF00-FFEF" \
    --output-file=assets/fonts/SansKR.ttf --no-hinting
  # MonoKR.ttf: NotoSansMonoCJKkr-Regular.ttf에 같은 옵션
  # SerifKR.ttf: NotoSerifCJKkr-Regular.ttf에서 OG 정적 문구 글자만
  ```

---

## 8. 파일 구조

```
genrank-3yr-receipt/
├─ app/
│  ├─ layout.tsx · globals.css · icon.svg · not-found.tsx · error.tsx
│  ├─ page.tsx                  홈(SSR, ?cat&model&usage)
│  ├─ c/[key]/page.tsx          카테고리 상세(SSG+ISR)
│  ├─ b/[id]/page.tsx           GenRank 엔티티 페이지(ISR)
│  ├─ api/og/route.tsx          1200×630 영수증/일반 OG 카드
│  ├─ api/category/[key]/route.ts  홈 탭 전환용 JSON (+ v5 gap 요약)
│  ├─ api/gap-index/route.ts    v5 주간 AI 착각 지수 JSON API
│  ├─ sitemap.ts · robots.ts
├─ docs/screenshots/            v6 라이브 스크린샷 (390×844 모바일 · 1440×900 데스크톱, 12장)
├─ lib/gapBoard.ts              홈 보드·/api/gap-index 공용 서버 로더
├─ components/
│  ├─ ReceiptCalculator.tsx     v6 2단 히어로(핵심 숫자·영수증·슬라이더·탭) + 전체 모델 목록 + 접기 3종(대조·BEP·출처)·URL·공유·선반 저장·.ics
│  ├─ ReceiptPaper.tsx          v6 심플 열전사 영수증 1장(본체·소모품·총액·빨간 도장, 서버·클라이언트 공용)
│  ├─ FlipCard.tsx              GenRank 교차 대조 카드
│  ├─ ShareModal.tsx            공유 모달(복사·OG·X·Escape)
│  ├─ BepPanel.tsx              v4 손익분기 역전일(BEP) 패널 + 인라인 SVG 교차선 차트
│  ├─ ReversalList.tsx          v6 AI 1위 역전 가로선 리스트 + 표본 없음 접기 + 상세 지표(지수·점수당 비용·절감액·BEP·API 시각) 접기
│  ├─ ShelfSection.tsx          v4 내 가전 선반(빈 상태·프리셋·수정·삭제·.ics·공유 링크)
│  ├─ BrandShelfActions.tsx     v4 브랜드 영수증의 선반 저장·.ics·공식몰 버튼
│  ├─ ShelfBadge.tsx · useShelf.ts  v4 선반 카운트 배지·localStorage 상태 훅
│  ├─ LinkifiedText.tsx · CategoryIcon.tsx · JsonLd.tsx · SiteHeader.tsx · SiteFooter.tsx
├─ lib/
│  ├─ genrank.ts (server-only API v2 클라이언트 + unstable_cache fetchedAt + 쿨다운)
│  ├─ data.ts    (API/스냅샷 병합 CategoryView·BrandView, React cache, getRankingsSummary)
│  ├─ snapshot.ts · consumables.ts · categories.ts
│  ├─ calc.ts (순수 계산) · match.ts (모델↔GenRank 매칭) · ui-state.ts · receipt-text.ts
│  ├─ gapIndex.ts (v4 AI 괴리 지수) · bep.ts (v4 손익분기 역전일) · shelf.ts (v4 선반·토큰·D-day)
│  ├─ ics.ts (v4 RFC 5545 생성·폴딩) · dates.ts (KST 날짜·D-day) · purchase-links.ts (HTTP 200 검증 링크)
│  ├─ format.ts · urls.ts · site.ts · og.ts · entityId.ts · types.ts · copy.ts (가격 기준 공통 문구)
├─ data/
│  ├─ consumables.json          실측 22모델 (placeholder: false)
│  ├─ purchase-links.json       v4 2026-12-25 HTTP 200 재검증 구매 링크 21건
│  └─ genrank-snapshot.json     2026-52주 공개 페이지 스냅샷
├─ assets/fonts/                OG용 서브셋 3종
└─ .env.example · next.config.ts · tsconfig.json · package.json
```

---

## 9. 검증 기록 (2026-12-24, 로컬 `next start`)

- `npx tsc --noEmit` 통과, `npm run build` 통과(정적 38페이지 → 브랜드 페이지 동적 전환 후 빌드).
- Playwright(Chromium 1440×900 · 768×1024 · 390×844):
  - 오버플로 0 (`scrollWidth === innerWidth`) 전 뷰포트, 콘솔 에러 0, HTTP 5xx 0.
  - 슬라이더 100→300장: 1,446,660원(7.7배) → 3,888,000원(20.6배), URL `?cat=…&model=…&usage=300` 갱신.
  - 모델 전환(엡손 L3256 @300장) → 411,800원(1.7배), 요약·OG URL 갱신, 공유 모달 열기/URL·요약 복사/"복사됨 ✓"/Escape 닫기.
  - 카테고리 전환: 커피머신 → 돌체구스토 지니오 S 1,097,030원(13.7배), 정수기 → 브리타 마렐라 쿨 339,420원(13.9배), 구강케어 → "같음" 배지.
  - 카테고리 딥링크 `/c/products-electronics-printers?model=epson-ecotank-l3256&usage=200` → 354,200원.
  - 청소기 카테고리: 로보락 S10 MaxV Ultra Steam 비활성 행 + "소모품 가격 미확인 · 3년 총액 계산에서 제외", 비교표 마지막 행 "계산 제외".
  - 브랜드 페이지 `/b/캐논-selphy-cp1500`, `/b/브리타`, `/b/lg전자`(영수증+안내) / `/b/로보락-s10-maxv-ultra`(계산 제외 안내).
  - `/api/og?mode=receipt&cat=…&model=canon-selphy-cp1500&usage=100` → 200 image/png, `s-maxage=86400`; 잘못된 요청 → 200 폴백 + `s-maxage=60`.
  - `/robots.txt` 200, `/sitemap.xml` 200(36 URL), `/api/category/products-home-coffee-machines` 200 JSON, `/nonexistent-page`·`/b/no-such-brand-xyz` 404.
- **API v2 실경로 검증**: 로컬 mock API(`tmp-3yr/mock_api.py`, 3199)로 빌드·실행 → 대조 카드 `· API v2`, 안내 문구 없음,
  유지비 질문 Top3에 `API v2` 태그, 브랜드 페이지에 함께 언급된 브랜드·인용 출처·4주 추이 렌더, 콘솔 에러 0.
- **429 폴백 검증**: 실제 API 호출(일일 한도 소진 상태) → 429 수신 → 스냅샷 폴백 + 안내 문구 표시(첨부 스크린샷).
- `grk_` 토큰 노출: 클라이언트 번들·정적 산출물 검색 0건, API 키는 서버 환경변수로만 읽음.
- 스크린샷(`/workspace/downloads/genrank-3yr-receipt/`): `home-desktop.png`, `home-desktop-full.png`, `home-mobile.png`,
  `receipt-share-modal.png`, `og-receipt.png` (+ `category-printers-desktop.png`, `category-vacuum-desktop.png`,
  `brand-canon-desktop.png`, `brand-brita-desktop.png`, `home-tablet.png`).

### v2 개선 반영 검증 (독립 QA·6인 심사위원 1차 비평 반영)

- `npx tsc --noEmit` · `npm run build` 통과.
- Playwright 1440×900 · 768×1024 · 390×844: 오버플로 0, 콘솔 에러 0(의도한 404 프로브 2건 제외), HTTP 5xx 0, `grk_` 노출 0.
- 대조 카드: 프린터 좌 `캐논 SELPHY CP1500 · 포토프린터 · 엽서 1장=용지+잉크 기준 · 3년 1,446,660원 · 본체의 7.7배` /
  우 `엡손 에코탱크 L3256 · 잉크탱크 복합기 · 문서 1장=잉크/토너만(종이값 제외) 기준 · 3년 296,600원 · 본체의 1.2배` /
  배지 `역전 — 질문 바꾸면 1위도, 3년 총액도 4.9배 차이 (1,150,060원)`.
- 커피머신: `Breville 2,351,640원(2.0배) → 네스프레소 1,795,800원(8.2배)·555,840원 차이`, 정수기: 코웨이 `3년 계산 데이터 없음` →
  브리타 마렐라XL(대체 수록 모델 339,420원·13.9배), 공기청정기: 양쪽 데이터 없음, 청소기: 로보락 `소모품 가격 미확인으로 3년 계산 제외`,
  구강케어: `같음` + 양쪽 313,590원(2.6배).
- `문서용 잉크탱크·레이저만 보기` 토글: 3종만 표시 → 브라더 DCP-T536DW 294,900원(1.2배) 자동 선택, `문서 1장=잉크/토너만(종이값 제외) 기준` 배지,
  해제 시 4종 복원. `fairnessNote`는 사용량 패널 아래에 노출.
- 사용량 스텝 스냅: `/?usage=155` → 160장·슬라이더 160·URL `usage=160`. 청소기 프리셋 `[1,2,3,4]`.
- 모바일/태블릿 순서: 탭 → 영수증 → 대조 카드 → 사용량 → 모델 → 출처. 히어로 문구 `열전사 영수증은 …`, 구강케어 아이콘 치아+반짝임.
- API 정직성: mock으로 rankings 성공 + history 실패 상태 검증 → `source:'api', degraded:true, partialDegraded:true`, 안내 문구,
  대조 카드 `API v2 · 일부 스냅샷`, 질문 1위 `GenRank 공개 페이지` 표기. How it works 문구 `API v2 응답(미응답 시 같은 주차 공개 페이지 스냅샷)`.
- SEO: 기본 상태 canonical `/`, 비기본 상태만 self-canonical(예: `/?cat=products-home-coffee-machines&model=…&usage=2`),
  `robots.txt` `Disallow: /api/category/`(OG 허용), `/c/*`·`/b/*` JSON-LD Product에서 `offers` 제거(가격은 3년 TCO 계산값이므로 부정확).
- OG 카드: 상단 `GenRank.com 2026-52주 · 공개 페이지 스냅샷 · v7.2`, 소모품명 전체 표시(예: `캐논 RP-108 포토용지+잉크 카트리지 세트 (108매)`), 가정 줄 2줄 표시.
- 데이터 위생: 가격 기준 문구 통일(`제조사 공식몰·공식 판매처(코스트코 코리아 포함) 표시가`), `22개 모델(21개 계산 가능)`,
  브리타 순위 표기 `종합 5위 · 59.7점 (브리타 브랜드)`(모델 목록·브랜드 영수증 모두), robots.txt/카카오스토어 수집 메모는
  `collectionNote`로 분리해 `<details>수집 기준 상세</details>`에 접고 안내 한 줄은 사용자용 문장으로 정리,
  `compactNote` 문장 경계 절단, 공유 모달 요약 `rows=6`·포커스 트랩(12회 Tab 모두 모달 내 유지).
- v2 스크린샷: `v2-home-desktop.png`, `v2-home-desktop-full.png`, `v2-home-mobile.png`, `v2-og-receipt.png`, `v2-printers-doc-only.png`.
- 기준(v2) 캐논 3년 총액 1,446,660원·7.7배, 브라더 DCP-T536DW 294,900원, 청소기 LG A5+컴팩트타워 895,990원은 v1과 동일(계산 로직 변경 없음).

### v3 폴리시 검증 (독립 QA 2차 비평 반영)

- **영수증 스탬프 아래 상대 위치 배지**: `7.7배 · 카테고리 3년 총액 최고 (4개 중)`(프린터 캐논 SELPHY CP1500),
  `13.7배 · 카테고리 3년 총액 최저 (4개 중)`(커피 돌체구스토 지니오 S), `13.9배 · 카테고리 3년 총액 최저 (4개 중)`(정수기 브리타),
  `1.4배 · 카테고리 3년 총액 최저 (3개 중)`(공기청정기 삼성 블루스카이 3100), `1.4배 · 카테고리 3년 총액 최고 (3개 중)`(청소기 LG A5+컴팩트타워).
- **영수증 캡션 아래 한 줄**: `영수증 기본 선택은 본체 대비 3년 총액 배수가 가장 큰 모델입니다.` — 선택 모델이 GenRank 역전 카드의
  좌/우 모델과 다를 때만 `역전 카드 좌/우 모델과 다름` 배지와 함께 강조(커피머신·공기청정기·청소기 탭, 프린터 문서용만 보기).
  프린터 기본(캐논=좌측), 정수기(브리타=우측 대체 수록 모델), 구강케어(좌우 동일)는 강조하지 않음.
- **브라더 동봉 잉크·토너 기준 대칭**: 브라더 DCP-T536DW·HL-B2180DW `assumption`에 `최초 동봉 잉크/토너 출력량 제외(보수적 계산)` 명시,
  HL-B2180DW `priceBasis`는 `기본토너 동봉 · 동봉 토너는 계산에 미반영`으로 정리(엡손 에코탱크 L3256과 같은 기준). 3년 총액 수치 변화 없음.
- 계산 제외 문구 `소모품 가격 미확인으로 3년 계산 제외`(홈 청소기 카드) 확인.
- v3 스크린샷: `v3-home-desktop.png`, `v3-home-desktop-full.png`, `v3-coffee-desktop.png` (+ 배포 라이브 `live-home-desktop.png`, `live-coffee-desktop.png`, `live-og-receipt.png`).

---

## 10. 면책 · 데이터 윤리

- 모든 가격은 **제조사 공식몰·공식 판매처(코스트코 코리아 포함) 표시가, 쿠폰·카드 할인·배송비 제외**이며 수집일(`2026-12-24`)과 출처 URL·가정을 함께 표시합니다.
- 특정 브랜드의 의도나 품질을 평가하지 않습니다. GenRank.com 순위는 **AI 답변 언급 기준**이며 품질·판매 순위가 아닙니다.
- 공식가격 데이터조사 팀이 수집 금지 사이트(네이버쇼핑·다나와·쿠팡·올리브영·코웨이·카카오스토어(한국 네스프레소)·다이슨
  `/dyson/parts/*`)를 접근하지 않고 공식몰·제조사 안내·코스트코 코리아에서 실측한 값만 사용했습니다.
- 소모품 가격을 확인할 수 없는 모델은 숫자를 지어내지 않고 "소모품 가격 미확인"으로 계산에서 제외합니다.

---

## 11. v4 — 내 가전 선반 · `.ics` 교체 알림 · 손익분기 역전일(BEP) · AI 착각 지수 (2026-12-25)

GenRank 개발 트랙 0612 「3년 진짜 영수증」 55.1/80 심사에서 감점된 항목(사용자와 문제 +5.0 · 핵심 기능 +3.3 ·
데이터의 새 쓰임 +3.3 · 독창성 +4.2 · 디자인과 만듦새 +3.3 · 안정성·연결 +2.0)에 맞춰 추가한 v4 기능입니다.
기존 강점(프린터 문서용 토글·공정성 고지·브리타 `(브리타 브랜드)`·로보락 `verified:false` 제외·금지 사이트 0건·`API v2 · 일부 스냅샷`
정직 표기)은 그대로 유지합니다.

### 11-1. 내 가전 선반 (`lib/shelf.ts`, `components/ShelfSection.tsx`, `components/useShelf.ts`)

- 영수증·비교 화면(홈·카테고리 계산기, 브랜드 영수증)의 **`[내 선반에 저장]`** 버튼(모바일 하단 바에도 `선반 저장`) →
  현재 카테고리·모델·사용량·구매일(기본 오늘, KST)을 **localStorage**(`genrank-3yr-shelf-v1`, 최대 24개)에 저장합니다.
- 홈 상단 `#shelf` 섹션(헤더 `내 선반` 배지 카운트)에서 저장한 가전별로
  - **오늘 기준 누적 소모품비** = `floor(구매 후 지난 날 × 하루 사용량 ÷ 소모품 1회 분량) × 소모품 단가` (교체 횟수·경과일 함께 표시)
  - **다음 교체일 D-day** = `구매일 + ⌈(이미 지난 교체 횟수 + 1) × 교체 주기(일)⌉`
  - **3년 만료 잔여일** = `구매일 + 1,095일(3년)` 까지 남은 일수, 3년 내 교체 횟수
  - 구매일·사용량 **수정**, **삭제**, `.ics` 다운로드, 공식몰 링크, 영수증 보기 링크
- **빈 상태(Empty State)**: 저장한 가전이 없을 때 안내 문구 + **예시 프리셋 6종 원클릭 추가**(프린터·커피머신·정수기·공기청정기·청소기·구강케어) +
  “영수증의 [내 선반에 저장]을 누르면 여기에 담깁니다” 안내. localStorage를 쓸 수 없는 환경(시크릿 모드·용량 부족)도 안내 문구로 처리합니다.
- **공유 URL `?shelf=`**: 선반을 `[[카테고리 인덱스, 모델 ID, 사용량, 구매일], …]` 로 압축해 base64url 토큰으로 만들고
  `/?shelf=<token>#shelf` 링크로 다른 브라우저에서 병합 복원합니다(개인정보 없음, 복원 후 URL에서 `shelf` 파라미터 제거, 영수증의 `cat/model/usage` 파라미터는 유지).
  서버에는 아무것도 저장하지 않습니다.
- 선반의 누적 소모품비는 “구매일에 첫 소모품을 쓰기 시작해 1회 분량을 다 쓰면 다음 소모품을 산다”는 교체 주기 기준입니다.
  영수증 3년 총액은 `⌈연 사용량 × 3 ÷ 분량⌉`(누적 올림)이라, 나누어떨어지지 않을 때 1회분(소모품 단가) 차이가 날 수 있으며 그 기준을 화면에 함께 적었습니다.

### 11-2. `.ics` 캘린더 반복 교체 알림 (`lib/ics.ts`)

- 클라이언트에서만 생성(서버 저장 없음). 계산: `하루 사용량 = 사용량 × (365|12|1) ÷ 365`, `교체 주기(일) = consumableYield ÷ 하루 사용량`,
  `첫 교체일 = 구매일 + ⌈교체 주기⌉일`, `RRULE INTERVAL = round(교체 주기)`, `COUNT = 3년(1,095일) 안 교체 횟수`(0이면 1로 두어 첫 교체 리마인더 유지).
- **RFC 5545** 준수: CRLF 줄바꿈, 75옥텟 줄 접기(UTF-8 문자 경계 보존), `BEGIN/END:VCALENDAR`, `VERSION:2.0`, `PRODID`, `CALSCALE:GREGORIAN`, `METHOD:PUBLISH`,
  `X-WR-CALNAME`, `BEGIN/END:VEVENT`, `UID`(모델·구매일 기반 고정), `DTSTAMP`(UTC), `DTSTART;VALUE=DATE`, `SUMMARY`, `DESCRIPTION`(TEXT 이스케이프 `\\ \; \, \n`),
  `URL`, `RRULE:FREQ=DAILY;INTERVAL=N;COUNT=K`, `BEGIN/END:VALARM`(`ACTION:DISPLAY`, `TRIGGER:-P1D`).
- 다운로드 파일명은 `genrank3yr-reminder-<modelId>.ics` — Apple 캘린더·Google 캘린더에 그대로 가져올 수 있습니다.

### 11-3. 손익분기 역전일(BEP) (`lib/bep.ts`, `components/BepPanel.tsx`)

- **같은 카테고리·현재 필터 안**(프린터는 `문서용 잉크탱크·레이저만 보기` 토글 상태와 일관)에서 **싼 본체 A vs 비싼 본체 B**(B의 하루 소모품비가 더 싼 쌍)를 모두 비교합니다.
- `하루 소모품비 = 연 사용량 ÷ 소모품 1회 분량(yield) × 소모품 단가 ÷ 365`
- `누적 총액(d) = 본체 가격 + 하루 소모품비 × d` (사용량 비례 연속 누적)
- `역전일 = (비싼 본체 − 싼 본체) ÷ (싼 본체의 하루 소모품비 − 비싼 본체의 하루 소모품비)`
- 3년(1,095일) 안에 역전되는 쌍 중 **본체 가격 차가 가장 큰 쌍**을 골라 `구매 후 약 N일째 (YYYY.MM.DD)` + **인라인 SVG 교차선 차트**(두 누적 직선, D+N 세로 점선·교차점, 3년 눈금)로 보여 줍니다.
- 3년 안에 역전되는 쌍이 없으면 `3년 내 역전 없음`(연속 기준 예상 일수는 참고로 표시), 비싼 본체의 하루 소모품비가 모두 더 높은 카테고리는 `3년 내 역전 쌍 없음`으로 정직하게 표시합니다.
- 화면의 `계산식 보기`에 위 수식과 “영수증 3년 총액은 구매 횟수 올림이라 1회분 차이날 수 있음”을 명시합니다.

기본 사용량 기준 결과(2026-12-25):

| 카테고리 | 싼 본체 → 비싼 본체 | 역전일 | 날짜 |
|---|---|---|---:|
| 프린터(전체 4종, 포토 포함) | 캐논 SELPHY CP1500 → 브라더 HL-B2180DW | 약 81일째 | 2027-03-16 |
| 프린터(문서용 토글 ON, 3종) | 엡손 에코탱크 L3256 → 브라더 DCP-T536DW | 약 840일째 | 2029-04-13 |
| 커피머신 | 네스프레소 에센자 미니 C30 → 필립스 전자동 1000 EP0820 | 약 345일째 | 2027-12-05 |
| 청소기 | LG 코드제로 A5 + 컴팩트타워 A520WC → 다이슨 V15 오리진 플러피 | 약 882일째 | 2029-05-25 |
| 정수기 · 공기청정기 · 구강케어 | — | 3년 내 역전 쌍 없음 | — |

### 11-4. AI 착각 지수 (AI-Cost Gap Index) (`lib/gapIndex.ts`, v4 `GapIndexBoard.tsx` → v6 `ReversalList.tsx`)

- 매주 GenRank API v2 `rankings`의 **종합 순위/점수**와 `consumables.json` 실측 **3년 총액 순위**(1 = 가장 저렴)를 같은 모델끼리(`findRankingForModel`) 결합합니다.
- **수식(화면·접기 패널에 그대로 공개)**
  - `괴리(gap) = 3년 유지비 순위 − GenRank 종합 순위` (양수 = AI 순위가 유지비 순위보다 높음)
  - `AI 괴리 지수 = min(100, |괴리| ÷ (비교 모델 수 − 1) × 100)` (0 = 순위 일치, 100 = 최대 괴리)
  - `카테고리 지수 = 매칭된 모델 지수의 평균(반올림)`
- 홈 첫 화면 상단(히어로 → 내 선반 → **AI 착각 지수 보드** → 계산기)에
  - **측정 주(2026-52주) · API 캐시 갱신 시각(fetchedAt) · 다음 갱신 예정 시각 · API v2 N/6 · 스냅샷 M/6 · 매칭 모델 수** 표시
  - **경보 Top**: AI 종합 상위 3위인데 3년 유지비 순위가 2계단 이상 낮은(무거운) 모델 — 기본 데이터에서
    `캐논 SELPHY CP1500(AI 1위·63.9점 → 3년 유지비 4위·1,446,660원, 괴리 +3·지수 100)`,
    `Breville Barista Express(AI 1위·109.4점 → 4위·2,351,640원, 괴리 +3·지수 100)`,
    `필립스 소닉케어 HX4047/43(AI 1위·88.3점 → 3위·313,590원, 괴리 +2·지수 100)`
  - **AI 종합 1위가 3년 총액 최고액인 카테고리 3곳**(프린터·커피머신·구강케어)
  - **카테고리별 BEP 역전 요약** 6장(프린터·커피머신·청소기 역전일 / 정수기·공기청정기·구강케어 정직한 ‘역전 쌍 없음’)
- 카테고리 페이지 `#genrank` 아래 **AI 괴리 지수 표**(모델별 유지비 순위·3년 총액·GenRank 순위/점수·괴리·지수)와 계산기 모델 목록의
  `유지비 N위 · 괴리 ±N` 배지에도 반영됩니다. GenRank 상위 30위 밖으로 매칭되지 않은 모델은 지수에서 제외하고 수를 밝힙니다.
- 표현은 중립적·데이터 기반(“AI 추천 순위 대비 유지비 순위 괴리”, “3년 총액 기준”)만 사용합니다.

### 11-5. 구매로 이어지는 행동 완결 (`lib/purchase-links.ts`, `data/purchase-links.json`)

- `consumables.json`에 이미 있는 URL을 **2026-12-25 HTTP 200으로 재검증**한 것만 구매 링크로 사용합니다(새 URL 생성 0건).
  21개 계산 가능 모델 중 19개는 `[공식몰 정품 소모품 보러가기 ↗]`(consumableSourceUrl), 200이 아니던 삼성 2개 모델은 검증된 제품 페이지 URL로
  `[공식몰 제품 페이지 보기 ↗]`를 표시합니다. 로보락(계산 제외)에는 링크가 없습니다.

### 11-6. 390px 모바일 전용 UX · 빈 결과/오류 · 캐시 정책

- **모바일(≤1020px) 하단 고정 액션 바**: `[선반 저장]` · `[교체 알림 .ics]` · `[공유]` 3버튼 + 3년 총액/배수(선반에 담긴 모델이면 누적액·D-day) 표시.
  `bottom: 0`, `padding-bottom: calc(9px + env(safe-area-inset-bottom))`, `workspace` 하단 패딩 128px·푸터 패딩으로 콘텐츠를 가리지 않습니다.
  헤더는 ≤480px에서 `내 선반` 배지 + `GenRank.com`만 남겨 브랜드와 겹치지 않습니다.
- **빈 상태·오류 처리 컴포넌트**: ① 내 선반 비어 있음(프리셋·안내) ② 모델 검색 0건(`‘xxx’와 일치하는 모델이 없습니다` + 검색 지우기,
  `모델 이름·브랜드 검색` 입력 추가) ③ 문서용 필터로 0건일 때 안내 ④ GenRank 데이터 로드 실패(`GenRank 순위 데이터를 불러오지 못했습니다`
  + `다시 시도` 버튼, 계산·영수증은 그대로 사용 가능) ⑤ 가격 데이터가 없는 카테고리 안내.
- **캐시 정책**: API는 `unstable_cache` revalidate 3600초(1시간) 후 다음 요청에서 자동 갱신, 카테고리·브랜드 페이지는 ISR 3600초.
  계산기 대조 카드 아래 `GenRank API v2 응답 · 측정 주 2026-52주 · v7.2 · API 캐시 갱신 … KST · 다음 갱신 예정 … KST · 1시간(3600초) 캐시 후 자동 갱신`을 항상 표시하고,
  스냅샷 폴백 시 `GenRank 공개 페이지 스냅샷 · 스냅샷 확인 2026-12-24`로 바뀝니다.
- 홈 히어로에 포지셔닝 한 줄 추가: `사기 전엔 손익분기 역전 시계, 사고 나서는 가전 유지비 주치의 — 내 선반에 담고 .ics 교체 알림을 받으며, 주간 AI 괴리 지수로 …`.

### 11-7. 환경변수 · 로컬 실행 (변경 없음)

```bash
cd /workspace/genrank-3yr-receipt
export PATH=/workspace/.local/node-v26/bin:$PATH
cp .env.example .env.local        # GENRANK_API_KEY(서버 전용), 선택: GENRANK_API_BASE_URL, NEXT_PUBLIC_SITE_URL
npm run build && npm run start    # http://localhost:3000
```

- `GENRANK_API_KEY`는 `server-only` 모듈에서만 읽고 브라우저 번들·HTML·git에 토큰 값 0건(빌드 산출물·라이브 HTML·JS 번들 스캔 0건). `GENRANK_API_BASE_URL`은 로컬 mock 검증용입니다.
- 키가 없거나 한도·5xx·네트워크 실패 시 동일 주차 공개 페이지 스냅샷으로 폴백하고 화면에 이유를 표시합니다(기존 동작 유지).

### 11-8. v4 검증 기록 (2026-12-25, 로컬 `next start` + mock API v2)

- `npx tsc --noEmit` 통과, `npm run build` 통과(홈·카테고리 6·브랜드·API 라우트 정상 컴파일).
- **단위 검증 44건 통과**(`tmp` 스크립트, tsx):
  - BEP: 프린터 전체 `캐논→브라더 HL-B2180DW · 81일(2027-03-16)`, 문서용 토글 `엡손 L3256→브라더 DCP-T536DW · 840일(2029-04-13)`,
    500장/월 문서용 `344일`, 커피머신 `네스프레소→필립스 345일(2027-12-05)`, 정수기·구강케어 `no-candidate`,
    강제 Epson↔Laser 쌍 `no-cross-in-3y(1721일)` 경로 확인.
  - AI 괴리: 캐논 `유지비 4위·AI 1위·괴리 +3·지수 100·AI 1위 최고액`, 커피 지수 83, 구강케어 매칭 1/3(미매칭 2),
    정수기 브리타 `유지비 1위·AI(브리타 브랜드) 5위·괴리 −4`.
  - 선반: 토큰 왕복, Nespresso 0일차 `0원·D-5·잔여 1,095일·3년 내 219회`, 12일차 `2회·14,400원·D-3`, Epson(2026-06-01 구매) `경과 207일·주기 1369일·다음 2030-03-01`.
  - `.ics`: 첫 교체 `2027-01-27`, `RRULE:FREQ=DAILY;INTERVAL=33;COUNT=33`, CRLF 전용, 물리 줄 ≤75옥텟, 필수 필드 전체 존재.
- **실제 다운로드 `.ics` 4개 파싱 검증**(Playwright 다운로드 → Python 파서): 캐논 RP-108 `INTERVAL=33;COUNT=33`, 엡손 L3256 `INTERVAL=1369;COUNT=1`,
  브라더 DCP-T536DW(구매일 2026-06-01) `DTSTART 20300731;INTERVAL=1521;COUNT=1` — 모두 CRLF·UID/DTSTAMP/DTSTART/RRULE/VALARM·≤75옥텟 문제 0.
- **Playwright 75개 체크 전부 통과**(1440×950 · 768×1024 · 390×844, mock API v2):
  - **가로 오버플로 0px**(10개 화면: 데스크톱 홈·카테고리 2·브랜드 / 태블릿 홈·카테고리 / 모바일 홈(전·후)·카테고리·브랜드),
    **콘솔 에러 0·페이지 에러 0**(의도한 API 차단 1건·404 프로브 1건만 예외 기록).
  - 홈: 경보 3장·카테고리 6장·`API v2 6/6`·측정 주 2026-52주·캐시 갱신/다음 갱신 시각·BEP 81일·문서용 토글 840일(모델 3종)·
    검색 빈 상태·‘엡손’ 1건·선반 프리셋 1클릭·localStorage 새로고침 유지·영수증 저장 버튼·구매일 변경 영속·선반 항목 수정(100장→200장)·
    공유 토큰 새 컨텍스트 복원(2개)·`shelf` 파라미터 정리·영수증 쿼리 유지·삭제·커피 탭 345일·구강케어 `역전 쌍 없음`·
    API 실패 빈 상태 + `다시 시도` 복구·공식몰 링크(200 검증 데이터 URL)·`grk_` 노출 0.
  - 모바일: 하단 바 고정(뷰포트 하단 밀착)·3버튼(선반 저장/교체 알림 .ics/공유)·프리셋 담기·바에서 저장·`.ics` 다운로드·새로고침 유지·
    헤더 브랜드/내비 겹침 없음.
- 검증 URL 재조회: `consumables.json`의 고유 URL 40개 중 37개 200, 삼성 서비스몰 2개(502)·로보락 1개(403) → 구매 링크는 200인 URL만 사용.
- 스크린샷(`downloads/genrank-3yr-v4/`): `desktop-home-top.png`, `desktop-home-full.png`, `desktop-gap-board.png`, `desktop-bep.png`,
  `desktop-bep-doc-only.png`, `desktop-bep-coffee.png`, `desktop-shelf-empty.png`, `desktop-shelf-filled.png`, `desktop-receipt.png`,
  `desktop-category-water.png`, `desktop-brand-canon-full.png`, `mobile-home-top.png`, `mobile-home-full.png`, `mobile-home-header.png`,
  `mobile-gap-board.png`, `mobile-gap-full.png`, `mobile-bep.png`, `mobile-bep-full.png`, `mobile-shelf.png`, `mobile-shelf-full.png`,
  `mobile-receipt.png`, `mobile-category-printers.png`, `mobile-brand-canon.png`, `tablet-home-top.png` 등.

---

## 12. v5 — AI 착각 지수 역전 경보 · 첫 화면 바로가기 · 행별 원문 링크 · 모바일·반응형 검증 (2026-12-26)

v4.1 AI 심사 **54.1 / 80** 의 감점 6가지(디자인과 만듦새 4.8 · 사용자와 문제 3.7 · 독창성 3.8 · GenRank.com 연결 7.5 ·
데이터의 새 쓰임 7.6(`핵심 결과를 GenRank API 응답으로 만든다` 1.3/2) · 검색 노출 8.5(`페이지별 제목·설명·og:image` 2/3)·안정성 9.0(`빈 결과·느린 응답` 2/3))에
맞춘 개선입니다. 기존 v4.1 기능(`.ics`·선반·구매 링크·`grk_`/`GENRANK_API_KEY` 비노출·문서용 토글 등)은 회귀 없이 유지합니다.

### 12-1. AI 착각 지수 역전 경보를 첫 화면 최상단 주인공 블록으로 (독창성 대응)

- 홈 첫 화면 순서: **히어로 → (fold) 바로가기 스트립 → AI 착각 지수 역전 경보(`#ai-gap`) → 내 선반 → 3년 영수증 계산기 → 카테고리별 3년 영수증 → 계산 방법**.
  v4에서 첫 화면 아래쪽에 있던 AI 지수 보드를 히어로 바로 뒤 메인 블록으로 끌어올렸습니다.
- `#ai-gap` 제목: **「AI 착각 지수 — AI 추천 1위 vs 3년 진짜 영수증 역전 경보」**, 측정 주 **2026-52주** 칩과 API v2/스냅샷 개수·캐시 갱신 시각을 바로 아래에 표기합니다.
- **시각 보드 / 영수증 헤더** (`.gap-summary-receipt`): `AI 1위가 3년 총액 최고액인 카테고리 3곳 / 6개 (프린터 · 커피머신 · 구강케어)` ·
  `AI 1위 대비 실측 최선 선택 3년 절감액 2,651,060원` · `AI 1위 실측 표본 없음 · 최상위 매칭 대비 2,884,480원`.
- **역전 티켓 6장** (`.gap-tickets`, 역전이 큰 순서 → 실측 AI 1위 → 실측 표본 없음): AI 추천 1위 이름·GenRank 순위·점수 →
  **`1위 → 3년 총액 4위` 스탬프** + 3년 총액 + 괴리 + 모델 착각 지수/카테고리 지수 + AI 점수당 3년 비용 + 절감액 + 행별 원문 링크.

| 카테고리 (2026-52주, API v2) | AI 추천 1위 (GenRank) | 3년 총액 순위 · 금액 | 괴리 · 모델/카테고리 착각 지수 | AI 점수당 3년 비용 | 추천 1위 대비 절감액 |
|---|---|---|---:|---:|---:|
| 프린터·스캐너 | 캐논 SELPHY CP1500 (63.9점) | **4위** 1,446,660원 (최고액) | +3 · 100 / 100 | 22,646원/점 | **1,151,760원** (브라더 DCP-T536DW 294,900원) |
| 커피머신 | Breville Barista Express (109.4점) | **4위** 2,351,640원 (최고액) | +3 · 100 / 83 | 21,497원/점 | **1,254,610원** (네스카페 돌체구스토 지니오 S 1,097,030원) |
| 구강케어 | Philips Sonicare (88.25점) | **3위** 313,590원 (최고액) | +2 · 100 / 100 | 3,553원/점 | **244,690원** (아쿠아픽 AQ-120 68,900원) |
| 정수기 | 코웨이 (108.2점) — 실측 표본 없음 | 매칭 최상위 4위 → 4위 2,741,800원 | 카테고리 75 | 최저 5,690원/점 (브리타) | 최상위 매칭 대비 2,402,380원 |
| 공기청정기 | LG전자 (143.8점) — 실측 표본 없음 | 매칭 최상위 12위 → 3위 817,000원 | 카테고리 100 | 최저 13,441원/점 (삼성 블루스카이 3100) | 최상위 매칭 대비 482,100원 |
| 청소기·로봇청소기 | 로보락 S10 MaxV Ultra (66.9점) — 실측 표본 없음 | 매칭 최상위 5위 → 1위 707,000원 | 카테고리 100 | 최저 13,844원/점 (LG 코드제로 A5) | 0원 — 최상위 매칭이 이미 3년 최저 |

  ※ `점수당 3년 비용`은 라이브 API v2 실수 점수(63.8812 등) 기준으로 원 단위 반올림해 표시되며, 스냅샷(63.9) 기준과 몇 원 안팎 차이가 날 수 있습니다.
  ※ AI 1위가 실측 표본에 없는 카테고리는 “실측 표본 없음”으로 정직하게 표기하고, **GenRank 최상위 매칭 모델 기준 절감액**을 따로 표기합니다(지어낸 값 없음).

### 12-2. 첫 화면 fold 바로가기 + “누가 언제 여는가” (사용자와 문제 대응)

- **`components/QuickStartStrip.tsx`** — 히어로 바로 아래 `#quick-start` 미니 카드 2장(헤더·탭을 찾지 않아도 첫 화면에서 보이고 동작):
  1. **내 선반에 담기** — 현재 영수증 모델(캐논 SELPHY CP1500 · 프린터·스캐너 · 월 100장 · 구매일 오늘)을 localStorage 선반에 원클릭 저장.
     저장 후 버튼 `선반에 담김 ✓` + `내 선반 보기 →` 링크(`#shelf`)로 바뀝니다.
  2. **교체 주기 .ics 알림 받기** — `첫 교체 2027-01-28 · 33일마다 반복 · 3년 내 33회` 미리보기 + 원클릭 .ics 다운로드(RFC 5545, v4 `lib/ics.ts` 그대로).
  - 390×844 **라이브 실측**: 바로가기 카드 2장 **top 422px / bottom 569px**(버튼 top 439–474 · 513–548) — 모바일 하단 바(약 723px부터) 위, 스크롤 전 fold 안에 두 버튼 모두 들어옵니다.
    이어서 바로 `AI 착각 지수 — … 역전 경보` 제목(**616–680px**)까지 fold 안에 보입니다(모바일 히어로 패딩 12px 16px 8px·lede 13px·gap-section padding-top 22px 밀도 조정).
  - 1440×900 실측: quick strip **top 330px / bottom 396px**, 역전 티켓 첫 줄 **top 706px** — 데스크톱 첫 화면에 바로가기·요약 헤더·역전 티켓이 함께 들어옵니다.
- **“누가 언제 여는가”** — 히어로에 `누가 언제 여는가` 태그로 명시:
  “이사·신혼 직후 프린터·커피머신·전동칫솔을 **결제하기 전날 밤**, ‘AI 1위’ 제품이 정말 싼지 확인하려는 **30대 직장인** —
  결제 전날 밤 AI 착각 지수와 3년 영수증을 확인하고, 사고 난 뒤엔 내 선반과 `.ics` 교체 알림으로 3년 유지비를 추적합니다.”
  (`app/page.tsx` `.hero-who`, 이 README 첫 블록, `downloads/genrank-submit/description-3yr-v5.txt` 첫 줄에 동일 명시.)

### 12-3. GenRank API 응답(rank · score) 의존 1차 출력 지표 (데이터의 새 쓰임 대응)

기존 TCO 계산의 정직성(공식몰 실측 가격 · 교체 주기 · 구매 횟수 누적 올림)은 왜곡하지 않고, **GenRank API 응답의 rank·score 없이는 산출되지 않는 지표**를
계산 엔진 `lib/gapIndex.ts`의 `GapCategorySummary` 1차 출력 필드로 승격했습니다.

| 1차 출력 필드 | 정의 | GenRank API 의존 |
|---|---|---|
| `rows[].costPerScore` — **AI 추천 점수당 3년 비용** | `3년 총액 ÷ GenRank 종합 점수` (원/점, 낮을수록 효율적) | `rankings[].score` 없으면 `null` |
| `index` / `rows[].gapIndex` — **AI 착각 지수** | `min(100, \|3년 유지비 순위 − GenRank 순위\| ÷ (비교 모델 수 − 1) × 100)`, 카테고리 지수는 매칭 모델 평균(반올림) | `rankings[].rank` 없으면 산출 불가 |
| `savingsVsAiTop` — **추천 1위 대비 실측 최선 선택의 3년 절감액** | `GenRank 종합 1위 모델의 3년 총액 − 3년 총액 최저 모델의 3년 총액` | rank 1 엔티티가 실측 모델일 때만(아니면 `null`) |
| `savingsVsTopMatched` (대체 지표) | `GenRank 최상위 매칭 모델의 3년 총액 − 3년 총액 최저` | AI 1위가 실측 표본에 없을 때 정직한 대체 |
| `bestCostPerScore` / `worstCostPerScore` | 점수당 비용 최저/최고 매칭 모델 | score 필요 |
| `rows[].genrankUrl`, `genrankUrl` | 행별 GenRank.com 원문 엔티티/카테고리 URL + 측정 주 | API/스냅샷 slug |

- 노출 위치: ① 홈 역전 보드 티켓·카테고리 지수 카드 → ② 카테고리 `#gap` 요약 3칸 + 표의 `AI 점수당 3년 비용` 열 →
  ③ **열전사 영수증 본문 `AI 착각 지표` 섹션**(AI 착각 지수 · AI 점수당 3년 비용 · 1위 대비 절감액; 홈·카테고리·브랜드 영수증 공통, `components/ReceiptPaper.tsx`) →
  ④ **`GET /api/gap-index` JSON** → ⑤ `GET /api/category/[key]`의 `gap` 필드.
- **`GET /api/gap-index`** (v5 신규, `Cache-Control: s-maxage=3600, stale-while-revalidate=600`, `X-Data-Source: GenRank.com`) 응답 구조:

```json
{
  "schema": "genrank-3yr-receipt.ai-gap-index.v5",
  "weekLabel": "2026-52주",
  "attribution": "Source: GenRank.com",
  "formulas": { "gapIndex": "min(100, |gap| ÷ (비교 모델 수 − 1) × 100)", "costPerScore": "3년 총액 ÷ GenRank 종합 점수", "savingsVsAiTop": "AI 1위 3년 총액 − 3년 총액 최저" },
  "summary": {
    "aiTopHeaviestCategories": ["products-electronics-printers", "products-home-coffee-machines", "products-beauty-oral"],
    "aiTopHeaviestCategoryCount": 3,
    "savingsVsAiTopTotal": 2651060,
    "savingsVsTopMatchedTotal": 2884480,
    "aiTopMatchedCount": 3, "totalMatched": 19, "totalValid": 21,
    "sourceCounts": { "api": 6, "snapshot": 0 },
    "latestFetchedAt": "2026-12-25T22:12:40.336Z", "latestNextRefreshAt": "2026-12-25T23:12:40.336Z"
  },
  "categories": [
    {
      "key": "products-electronics-printers", "label": "프린터·스캐너", "weekLabel": "2026-52주",
      "source": "api", "genrankUrl": "https://www.genrank.com/ko-kr/c/products-electronics-printers",
      "aiGapIndex": 100, "validCount": 4, "matchedCount": 4, "unmatched": [],
      "aiTop": { "slug": "캐논-selphy-cp1500", "name": "캐논 SELPHY CP1500", "rank": 1, "score": 63.8812, "url": "https://www.genrank.com/ko-kr/e/…" },
      "aiTopMatched": true, "savingsBasis": "ai-first",
      "savingsVsAiTop": 1151760, "savingsVsTopMatched": 1151760,
      "rows": [
        {
          "modelId": "canon-selphy-cp1500", "modelName": "캐논 SELPHY CP1500", "matched": true,
          "genrankRank": 1, "genrankScore": 63.8812,
          "genrankUrl": "https://www.genrank.com/ko-kr/e/<slug>",
          "costRank": 4, "costTotal": 1446660, "gap": 3, "gapIndex": 100, "costPerScore": 22646,
          "isAlert": true, "isAiTopHeaviest": true
        }
      ],
      "bep": { "status": "cross", "crossDay": 81, "crossDate": "2027-03-17", "cheap": { "modelId": "canon-selphy-cp1500" }, "expensive": { "modelId": "brother-hl-b2180dw" } }
    }
  ],
  "alerts": [ { "shortLabel": "프린터", "modelName": "캐논 SELPHY CP1500", "genrankRank": 1, "costRank": 4, "gapIndex": 100, "costPerScore": 22646, "weekLabel": "2026-52주" } ]
}
```

### 12-4. 행별 GenRank 원문 링크 + 측정 주 (GenRank.com 연결 대응)

| 화면 | 데이터 행 | 행별 링크 (모두 `lib/urls.ts`의 기존 공개 경로) |
|---|---|---|
| 홈 AI 착각 지수 역전 티켓 6장 | AI 1위·순위·지수·절감액 행 | `카테고리 원문 ↗ · 2026-52주 측정` → `/ko-kr/c/<key>` |
| 홈 카테고리 지수 카드 6장 | 착각 지수·경보·절감액·BEP 행 | `카테고리 원문 ↗ · 2026-52주 측정` → `/ko-kr/c/<key>` |
| 홈 카테고리별 3년 영수증 카드 6장 | GenRank 종합 1위·질문 1위 행 | `GenRank 원문 보기 ↗ · 2026-52주 측정` → `/ko-kr/c/<key>` |
| 카테고리 `#genrank` 종합 순위 상위 10 | 각 순위 행 | `GenRank 원문 보기 ↗ · 2026-52주 측정` → `/ko-kr/e/<slug>` |
| 카테고리 질문 목록(43개) | 질문 행 · 질문 Top3 행 | 질문 `GenRank 원문 보기 ↗ · 2026-52주 측정` → `/ko-kr/q/<slug>` + Top3 각각 `원문 ↗` → `/ko-kr/e/<slug>` |
| 카테고리 `#gap` AI 착각 지수 표 | 각 모델 행 | `GenRank 원문 보기 ↗ · 2026-52주 측정` → `/ko-kr/e/<slug>` (미매칭 행은 `카테고리 원문 ↗`) |
| 카테고리 3년 총액 비교표 | 매칭 모델 행 | `GenRank N위 원문 ↗ · 2026-52주` → `/ko-kr/e/<slug>` |
| 브랜드 `/b/[id]` 상위 3위 질문 | 질문 행 | `GenRank 원문 보기 ↗ · 2026-52주 측정` → `/ko-kr/q/<slug>` |
| 계산기 GenRank 대조 카드(FlipCard) | 양쪽 1위 | `질문 원문 ↗` · `카테고리 순위 ↗` (기존) |

- 카테고리 페이지 히어로 칩·`#genrank` 헤더·`#gap` 요약·각 표 행에 측정 주 **2026-52주**를 직접 표시합니다.
- 새로 만들거나 추측한 URL은 0건 — `genrankCategoryUrl` / `genrankEntityUrl` / `genrankQuestionUrl` / `genrankWeekUrl` 빌더만 사용합니다.

### 12-5. 검색 노출 — 페이지별 title · description · og:image 실제 출력 (검색 노출 대응)

`/c/[key]`·`/b/[id]` 모두 `generateMetadata`에서 고유 `title`·`description`·`og:image`·`canonical`을 동적으로 생성합니다.
아래는 **라이브 `https://genrank-3yr-receipt.vercel.app` HTML에서 확인한 실제 값**(2026-12-26, v5 배포 커밋 `87d8831`)입니다.

| 페이지 URL | `<title>` (og:title 동일) | `og:image` (1200×630 PNG) |
|---|---|---|
| `/` (기본: 프린터 · 캐논 · 월 100장) | `캐논 SELPHY CP1500 3년 총액 1,446,660원 (본체의 7.7배) \| 3년 진짜 영수증` | `/api/og?mode=receipt&cat=products-electronics-printers&model=canon-selphy-cp1500&usage=100` |
| `/?cat=products-home-coffee-machines` | 해당 상태 영수증 제목 (예: `네스카페 돌체구스토 지니오 S 쉐어 3년 총액 1,097,030원 (본체의 13.7배)`) | `/api/og?mode=receipt&cat=products-home-coffee-machines&model=dolce-gusto-genio-s&usage=2` |
| `/c/products-electronics-printers` | `프린터·스캐너 3년 소모품 영수증 — 4개 모델 3년 총액 비교 \| 3년 진짜 영수증` | `/api/og?mode=receipt&cat=products-electronics-printers&model=canon-selphy-cp1500&usage=100` |
| `/c/products-home-coffee-machines` | `커피머신 3년 소모품 영수증 — 4개 모델 3년 총액 비교 \| 3년 진짜 영수증` | `/api/og?mode=receipt&cat=products-home-coffee-machines&model=dolce-gusto-genio-s&usage=2` |
| `/b/캐논-selphy-cp1500` | `캐논 SELPHY CP1500 — GenRank 프린터·스캐너 1위 · 3년 총액 1,446,660원 \| 3년 진짜 영수증` | `/api/og?mode=receipt&cat=products-electronics-printers&model=canon-selphy-cp1500&usage=100` |
| `/b/코웨이` (실측 표본 없는 브랜드) | `코웨이 — GenRank 정수기 1위 108.2점 \| 3년 진짜 영수증` | `/api/og?title=코웨이&sub=정수기 GenRank 1위/281곳 · 108.2점 · 2026-52주 · Source: GenRank.com` (브랜드 카드) |

- 라이브 `description` 예(프린터 `/c`·`/`): `캐논 SELPHY CP1500 프린터·스캐너 3년 진짜 영수증. 본체 189,000원 + 3년 소모품 1,257,660원 = 3년 총액 1,446,660원 (본체의 7.7배). 월 100장 기준. GenRank 카테고리 종합 1위(전체 질문 합산) 캐논 SELPHY CP1500, 유지비를 물으면 엡손 에코탱크 L3256. Source: GenRank.com`
- 라이브 `description` 예(커피머신 `/c`): `네스카페 돌체구스토 지니오 S 쉐어 커피머신 3년 진짜 영수증. 본체 79,900원 + 3년 소모품 1,017,130원 = 3년 총액 1,097,030원 (본체의 13.7배). 하루 2잔 기준. GenRank 카테고리 종합 1위(전체 질문 합산) Br…`
- 라이브 `description` 예(브랜드 `/b/캐논-selphy-cp1500`): `캐논 SELPHY CP1500 3년 진짜 영수증: 본체 189,000원 + 3년 소모품 1,257,660원 = 3년 총액 1,446,660원 (본체의 7.7배). 월 100장 기준. GenRank.com 프린터·스캐너 1위/263곳 · 2026-52주. Source: GenRank.com`
- 라이브 `description` 예(브랜드 `/b/코웨이`): `코웨이 — GenRank.com 정수기 종합 1위/281곳 · 108.2점 (2026-52주). 정수기 3년 소모품 비용과 함께 살펴보세요. Source: GenRank.com`
- canonical·og:url: `/` → `https://genrank-3yr-receipt.vercel.app`, `/c/products-electronics-printers` → `…/c/products-electronics-printers`, `/b/캐논-selphy-cp1500` → `…/b/%EC%BA%90%EB%85%BC-selphy-cp1500` (각 URL 자체).
- 홈은 `?cat=&model=&usage=`(비기본 상태)마다 `alternates.canonical`·OG가 그 상태의 영수증으로 바뀝니다. `sitemap.xml` 36개 URL(홈·카테고리 6·브랜드 29) + `robots.txt` 허용.

### 12-6. 모바일·반응형 디자인 검증 — v6 순백·가로선 시스템 (디자인과 만듦새 대응)

**디자인 토큰 (`app/globals.css` `:root`, v6)**

| 토큰 | 값 |
|---|---|
| 배경/잉크 | `--bg #ffffff` · `--ink #111111` · `--ink-soft #333333` · `--muted #666666` · `--faint #8c8c8c` |
| 선/면 | `--line #e5e5e5` · `--line-strong #111111` · `--soft #f6f6f6` |
| 포인트(1색) | `--accent #c83226` (영수증 도장·활성 강조) · `--accent-soft #fbeceb` |
| 폰트 | `--sans` Pretendard → Apple SD Gothic Neo → Noto Sans CJK KR → system-ui (본문 15px / line-height 1.6 / `word-break: keep-all` / `overflow-wrap: anywhere`) · `--serif` Noto Serif CJK KR (영수증 브랜드명만) · `--mono` SFMono/Roboto Mono/Menlo (금액·순위·수치) |
| 레이아웃 | `--max 1200px` · 좌우 패딩 28px(데스크톱) → **18px(≤720px)** · 섹션 구분 `border-top: 1px solid #e5e5e5` · 패딩 60px → 44px · 히어로 2단 `1.05fr / 0.95fr`, gap 56px → 36px → 1열 |
| 반경/보더 | 버튼·입력 2px, 카드 격자·색 띠·그림자 없음(영수증만 1px 보더 `#dedede` + 옅은 그림자) · 도장은 2px 보더 + `rotate(-5deg)` |

**반응형 브레이크포인트 (v6)**

| 브레이크포인트 | 바뀌는 것 |
|---|---|
| `≤1020px` | 히어로 2단 유지(좌우 gap 56→36px, 영수증 최대 400px) · two-col·brand-grid 1열 |
| `≤720px` | **히어로 1열**(제목 36px, 핵심 숫자 34px, 버튼 flex 1), 카테고리 탭 줄바꿈, 역전 행 2열 그리드(모델명 전체 폭 → 순위·금액), 모델 행 `20px | 1fr` 그리드, gap 요약 3칸→1열, 방법 1열, 내 선반 통계 1열, 카테고리 표는 `.table-scroll` 안에서만 가로 스크롤 |
| `≤480px` | 헤더 내비 12px, 제목 31px, 슬라이더 보조 문구 숨김, 도장 숫자 22px |
| `prefers-reduced-motion` | 스무스 스크롤·스켈레톤 애니메이션 정지 |

**가로 스크롤 0px 검증 (Playwright, 로컬 mock + 라이브 배포 후 실측)**

| 뷰포트 | 화면 | `documentElement.scrollWidth − innerWidth` |
|---|---|---:|
| **390×844** (DPR 2, 모바일 UA) | `/` 첫 화면 · 영수증 · 역전 목록 · 상세 지표 · 내 선반 · 카테고리 목록 · 계산 방법 | **0px** (390 − 390) |
| 390×844 | `/c/products-electronics-printers` 상단 · AI 착각 지수 표 | **0px** |
| **1440×900** | `/` 첫 화면 · 역전 목록 · 내 선반 · 접기 3종 연 뒤 | **0px** (1440 − 1440) |
| 1440×900 | `/c/products-electronics-printers` | **0px** |
| 1440×900 | `/b/캐논-selphy-cp1500` | **0px** |

**v6 첫 화면 실측 (라이브, 2026-12-26)**

| 뷰포트 | 측정값 |
|---|---|
| 390×844 | 제목 **117–186px** · 핵심 숫자 **329–392px** · 버튼 2개 **412–454px** → 모두 fold(844) 안. 이어서 영수증 top **597px**(본체·소모품 항목까지 fold 안), 사용량 슬라이더 **1223–1310px**. 왼쪽 x=148·w=571 / 오른쪽 x=852·w=440(1440 데스크톱 2단), 1440×900에서 영수증 **y 101–693px** · 슬라이더 **713–800px** 모두 첫 화면. |
| 390×844 | 헤더 내비 3개(`카테고리` · `내 선반` · `GenRank.com ↗`), 히어로 API 안내는 상자 없는 12px 각주(`.hero .notice-line`). |

**v6 콘솔 에러 0 · 페이지 에러 0** (모바일·데스크톱 홈/카테고리/브랜드 · 느린 응답 테스트).

**라이브 스크린샷 — 390×844 모바일** (`docs/screenshots/`, v6 배포 후 재캡처)

| 홈 첫 화면(fold) | AI 1위 역전 목록 | 심플 영수증 + 사용량 슬라이더 |
|---|---|---|
| <img src="docs/screenshots/mobile-390-home-top.png" alt="390×844 모바일 홈 첫 화면(v6)" width="250" /> | <img src="docs/screenshots/mobile-390-gap-board.png" alt="390×844 모바일 AI 1위 역전 목록" width="250" /> | <img src="docs/screenshots/mobile-390-receipt.png" alt="390×844 모바일 심플 3년 영수증" width="250" /> |
| **내 선반(담은 가전 1개)** | **카테고리 페이지 상단** | **카테고리 AI 착각 지수 표** |
| <img src="docs/screenshots/mobile-390-shelf.png" alt="390×844 모바일 내 선반" width="250" /> | <img src="docs/screenshots/mobile-390-category-printers.png" alt="390×844 모바일 카테고리 페이지" width="250" /> | <img src="docs/screenshots/mobile-390-category-gap.png" alt="390×844 모바일 카테고리 AI 착각 지수 표" width="250" /> |

**라이브 스크린샷 — 1440×900 데스크톱** (`docs/screenshots/`, v6)

![1440×900 데스크톱 홈 첫 화면 — 2단 히어로(핵심 숫자 · 심플 영수증 1장 · 사용량 슬라이더)](docs/screenshots/desktop-1440-home-top.png)

![1440×900 AI 1위 역전 목록 — 가로선 리스트](docs/screenshots/desktop-1440-gap-board.png)

| 영수증 + 슬라이더 | 내 선반 | 카테고리 페이지 | 카테고리 AI 착각 지수 표 |
|---|---|---|---|
| <img src="docs/screenshots/desktop-1440-receipt.png" alt="1440×900 홈 영수증·슬라이더" width="420" /> | <img src="docs/screenshots/desktop-1440-shelf.png" alt="1440×900 내 선반" width="420" /> | <img src="docs/screenshots/desktop-1440-category-printers.png" alt="1440×900 카테고리 페이지" width="420" /> | <img src="docs/screenshots/desktop-1440-category-gap-table.png" alt="1440×900 카테고리 AI 착각 지수 표" width="420" /> |

**스크린샷 파일 목록 (`docs/screenshots/`, 라이브 `https://genrank-3yr-receipt.vercel.app` 캡처, 12장 — v6로 전부 덮어씀)**

| 파일 | 내용 |
|---|---|
| `docs/screenshots/mobile-390-home-top.png` | 390×844 홈 첫 화면(fold): 상황 문구·H1·텍스트 탭·1,446,660원·버튼 2개·영수증 상단 |
| `docs/screenshots/mobile-390-gap-board.png` | 390×844 AI 1위 역전 목록(가로선 3행 + 표본 없음 3곳 접기 + 상세 지표 접기) |
| `docs/screenshots/mobile-390-receipt.png` | 390×844 심플 열전사 영수증 1장(빨간 `AI 1위 → 총액 4위` 도장) + 사용량 슬라이더 |
| `docs/screenshots/mobile-390-shelf.png` | 390×844 내 선반(담은 가전 1개) |
| `docs/screenshots/mobile-390-category-printers.png` | 390×844 카테고리 페이지 상단 |
| `docs/screenshots/mobile-390-category-gap.png` | 390×844 카테고리 AI 착각 지수 요약·표 |
| `docs/screenshots/desktop-1440-home-top.png` | 1440×900 홈 첫 화면: 2단 히어로(핵심 숫자 + 영수증 1장 + 슬라이더) |
| `docs/screenshots/desktop-1440-gap-board.png` | 1440×900 AI 1위 역전 목록(가로선 리스트) |
| `docs/screenshots/desktop-1440-receipt.png` | 1440×900 열전사 영수증 1장 + 사용량 슬라이더 |
| `docs/screenshots/desktop-1440-shelf.png` | 1440×900 내 선반(담은 가전) |
| `docs/screenshots/desktop-1440-category-printers.png` | 1440×900 카테고리 페이지 상단 |
| `docs/screenshots/desktop-1440-category-gap-table.png` | 1440×900 카테고리 AI 착각 지수 표(점수당 비용·행별 원문 링크·측정 주) |

### 12-7. 빈 결과 · 느린 응답 · API 실패 화면 처리 (안정성 대응)

| 상태 | 화면 처리 |
|---|---|
| 내 선반 비어 있음 | `아직 담은 가전이 없습니다` + 저장 방법 안내 + 예시 프리셋 6종 원클릭 |
| 모델 검색 0건 | `‘<검색어>’와(과) 일치하는 모델이 없습니다` + `검색 지우기` (문서용 필터가 켜져 있으면 필터 안내 문구 추가) |
| 카테고리 탭 전환 중(로딩) | `GenRank 순위를 불러오는 중… (보통 1~2초, 최대 8초 후 스냅샷·오류 안내로 전환)` + **`.gap-skeleton` 3줄 스켈레톤** + FlipCard 스켈레톤 (`aria-busy="true"`) |
| 느린 응답(3.5초 경과) | `.slow-hint` — `응답이 평소보다 느립니다. 8초가 지나면 가격·영수증은 그대로 두고 GenRank 부분만 다시 시도 안내로 바뀝니다.` |
| 8초 타임아웃 · 요청 실패 | `AbortController`로 8초에 중단 → `GenRank 순위 데이터를 불러오지 못했습니다. 응답이 없거나 8초 안에 오지 않아…` + **`다시 시도`** 버튼. 가격·3년 영수증 계산은 그대로 동작 |
| GenRank API 실패(429/5xx/키 없음 등) | 같은 주차(2026-52주) 공개 페이지 스냅샷 폴백 + 사유 `notice-line` (`…스냅샷으로 표시합니다`), 쿨다운으로 재요청 폭주 방지 |
| API 일부 응답 없음 | `API v2 · 일부 스냅샷` 표기 + `GenRank API 일부 응답이 없어 해당 부분은 같은 주차 공개 페이지 스냅샷으로 표시합니다.` |
| 가격 데이터 없는 카테고리 | `이 카테고리의 가격 데이터가 아직 준비되지 않았습니다` 빈 상태 |
| 계산 제외 모델 | `가격 미확인` 태그 + `계산 제외` 행 (지어낸 숫자 없음) |

Playwright 지연 주입 테스트(로컬 mock, `/api/category/products-home-coffee-machines` 9.5초 지연): 로딩 스켈레톤 표시 → 3.5초 후 `slow-hint` 표시 → 8초 타임아웃 후 실패 안내 + `다시 시도` 버튼 + 영수증 정상 표시 확인.

### 12-8. v5 검증 기록 (2026-12-26)

- `npm run typecheck`(tsc --noEmit) 통과 · `npm run build` 통과(라우트: `/` · `/c/[key]` 6 · `/b/[id]` · `/api/og` · `/api/category/[key]` · `/api/gap-index` · `/sitemap.xml` · `/robots.txt`).
- **회귀 단위 검증**: v4 단위 검증 42건 전부 PASS(FAIL 0) — BEP(프린터 81일·문서용 840일·커피 345일), AI 지수(캐논 4위·+3·100, 커피 83, 구강케어 1/3), 선반 토큰 왕복, `.ics`(첫 교체 2027-01-27 · INTERVAL 33 · COUNT 33 · CRLF · ≤75옥텟).
- **v5 단위 검증 18건 전부 PASS** — `costPerScore`(스냅샷 점수 기준 캐논 22,639원/점@63.9 · 브라더 DCP-T536DW 7,601원/점; 라이브 API 점수 63.8812 기준 22,646원/점), `savingsVsAiTop`(프린터 1,151,760 · 커피 1,254,610 · 구강케어 244,690), `savingsBasis`(정수기·공기청정기·청소기 top-matched / 청소기 0원), `receiptGapMetricsFor`, `buildGapBoard` 합계(2,651,060 / 2,884,480 / 3곳), `formatWonPerScore`.
- **Playwright QA(로컬 `next start` + mock GenRank API v2, 2026-12-26)**:
  - 390×844 홈: overflow **0px**, fold 안 바로가기 2버튼 확인(모바일 밀도 조정으로 최종 라이브 top 422–569px), `#quick-start` 동작 —
    `선반에 담기` → localStorage `genrank-3yr-shelf-v1`에 `canon-selphy-cp1500·usage 100·purchaseDate 2026-12-26` 저장 · 버튼 `선반에 담김 ✓`;
    `.ics 알림 받기` → 다운로드 `genrank3yr-reminder-canon-selphy-cp1500.ics` (`BEGIN:VCALENDAR`·`RRULE:FREQ=DAILY;INTERVAL=33;COUNT=33`·`VALARM`·CRLF 확인).
  - 영수증 `AI 착각 지표 · 2026-52주 측정`: AI 착각 지수 100 · GenRank 1위 → 3년 유지비 4위 (4종 중) · 괴리 +3 · AI 점수당 3년 비용 · AI 1위 대비 절감액 1,151,760원 렌더 확인.
  - 빈 검색 상태(`zzz없는모델` → 안내 + 검색 지우기) 확인.
  - 390×844 카테고리: overflow **0px**, `.row-origin-link` 34개, `GenRank 원문 보기` 문구·측정 주 노출 확인.
  - 1440×900: overflow **0px**, 티켓 3열 정렬(top 동일 706px), 데스크톱 홈·카테고리 콘솔 에러 0.
  - 느린 응답 시나리오: 로딩 스켈레톤 → 3.5초 `slow-hint` → 8초 타임아웃 → 실패 안내 + `다시 시도` + 영수증 유지 확인.
- **라이브 검증(배포 후)**: 12-9 참고.

### 12-9. 라이브 배포 · 검증 (2026-12-26)

- GitHub `main`: **`87d8831`** (v5 코드 + README) → Vercel 프로덕션 배포 성공 (`success / Vercel`, https://vercel.com/dewynight/genrank-3yr-receipt/6aj6XsEjm3bDq7Ms4oCaLLfPLjP2) → 스크린샷·문서 커밋 ``c53f49a`` 재배포 성공.
- **HTTP 200**: `/` (0.88s) · `/c/products-electronics-printers` · `/c/products-home-coffee-machines` · `/api/og` (1200×630 PNG, 2.6s) · `/api/gap-index` · `/api/category/products-electronics-printers` · `/sitemap.xml` · `/robots.txt` · `/b/캐논-selphy-cp1500` · `/b/코웨이`.
- **비밀값 노출 0**: 라이브 홈·카테고리·브랜드 HTML에서 `grk_` 0건 · `GENRANK_API_KEY` 0건, 홈 JS 번들 11개에서도 `grk_` · `GENRANK_API_KEY` · `Bearer ` 0건.
- **라이브 상태**: `측정 주 2026-52주` · `API v2 6/6 · 스냅샷 0/6 · 매칭 모델 19/21` · `API 캐시 갱신 2026-12-26 07:03 KST · 다음 갱신 예정 08:03 KST` · 계산기 대조 카드 `API v2 · 일부 스냅샷`(questions/history 일부 응답 없음 → 같은 주차 스냅샷, v4.1과 동일한 정직 표기).
- **`/api/gap-index` 실응답**: `summary.aiTopHeaviestCategoryCount 3` · `savingsVsAiTopTotal 2,651,060` · `savingsVsTopMatchedTotal 2,884,480` · `aiTopMatchedCount 3` · 카테고리별 `aiGapIndex` [프린터 100, 커피머신 83, 정수기 75, 공기청정기 100, 청소기 100, 구강케어 100] · `costPerScore` 캐논 22,646 · Breville 21,497 · 필립스 3,553 · 브라더 DCP-T536DW 7,609 · 브리타 5,690 · 삼성 블루스카이 13,441 · LG 코드제로 A5 13,844 · 모든 매칭 행 `genrankUrl` 존재(19/19).
- **라이브 Playwright (390×844 · 1440×900)**:
  - 가로 오버플로 **0px** — 390×844 홈(스크롤 전·후)·카테고리(390−390), 1440×900 홈·카테고리(1440−1440). 콘솔 에러 0 · 페이지 에러 0.
  - 390×844 fold: 바로가기 카드 **top 422px / bottom 569px**, 두 버튼(top 439–474 · 513–548) 모두 fold 안, 이어서 `AI 착각 지수 — … 역전 경보` 제목 **616–680px** (모바일 하단 바는 약 723px부터). 역전 티켓 6장(`캐논 SELPHY CP1500 1위→3년 총액 4위 1,446,660원`).
  - 1440×900: 바로가기 **330–396px**, `AI 착각 지수` 제목 **465–508px**, 역전 티켓 첫 줄 **706px** · 티켓 3열 같은 y(706/706/706).
  - 라이브 바로가기 동작: `선반에 담기` → `선반에 담김 ✓` · localStorage `genrank-3yr-shelf-v1` 1개 저장 · 안내 `「캐논 SELPHY CP1500」을(를) 내 선반에 담았습니다. 구매일 2026-12-26.` / `.ics 알림 받기` → `genrank3yr-reminder-canon-selphy-cp1500.ics` (`RRULE:FREQ=DAILY;INTERVAL=33;COUNT=33` · `VALARM` · CRLF).
  - 라이브 영수증 `AI 착각 지표 · 2026-52주 측정`: 착각 지수 **100** · `GenRank 1위 → 3년 유지비 4위 (4종 중) · 괴리 +3` · AI 점수당 3년 비용 `22,646원/점`(3년 총액 ÷ GenRank 63.8812점) · AI 1위 대비 절감액 `1,151,760원`.
  - 라이브 카테고리(`/c/products-electronics-printers`): `.row-origin-link` **34개**, `2026-52주 측정` 태그 23개, AI 착각 지수 표 4행 모두 `GenRank 원문 보기 ↗`(`/ko-kr/e/<slug>`), 요약 3칸(지수 100 · 절감액 1,151,760원 · 점수당 비용 최저 7,609원/점).
  - 메타 태그 실값: 12-5 표 참조.
- 구매 링크 21개 재조회(2026-12-26): 20개 HTTP 200, 다이슨 1개는 Cloudflare 자동 요청 차단(403) — v4.1 `data/purchase-links.json` 그대로(링크 생성·변경 없음).

---

## 13. v6 — 심플 UI 전면 개편 (순백·가로선, 2026-12-26)

상위권 1·2위 벤치마크(순백 바탕·색 띠·카드 격자 제거·첫 화면 2단 핵심 숫자 + 영수증 1장·아래는 가로선 리스트)대로 홈·카테고리·브랜드 화면을 다시 만들었습니다. 이번 개편은 **표현 계층만** 바꾸고 데이터·API·기능은 그대로입니다.

### 13-1. v5 대비 덜어 낸 요소

| 영역 | v5 | v6 |
|---|---|---|
| 색 | 크림 배경 `#f1e9d8` + 종이 그라디언트 + 버밀리온/딥그린 2색 스탬프 | **순백 `#ffffff` + 먹색 `#111111` + 포인트 1색 `#c83226`** |
| 첫 화면 | 검정 배지 `누가 언제 여는가` · 상태 티커(`API v2 6/6 · 캐시 …`) · 4줄 설명문 · 둥근 pill 칩 · 바로가기 스트립 카드 2장 · 고정 하단 3버튼 바 | 조용한 상황 문구 1줄 · H1 · 텍스트 탭 6개(underline) · 핵심 숫자 1개 · 버튼 2개(`내 선반에 담기`·`.ics 교체 알림`) + 심플 영수증 1장 + 슬라이더 1개. **고정 하단 바 제거** |
| 역전 보드 | 티켓 카드 6장 격자(티켓당 숫자 6~8개 · 셀 수십 개 요약 영수증) | **가로선 리스트 1줄씩**(모델명·`AI 1위 → 총액 4위`·금액·`2026-52주, GenRank.com 원문 ↗`), 표본 없음 3곳·상세 지표는 `<details>` 접기 |
| 영수증 | 바코드·톱니 하단·찢는 선·일련번호·연차별 3행·티켓 메타 | 본체 · 소모품·3년 · 3년 총액 · 빨간 `AI 1위 → 총액 4위` 도장 · 1줄 AI 지표 · 4줄 미세 안내 |
| 목록 | 홈 카테고리 카드 6장 격자 · 모델 버튼 카드 | 가로선 리스트 6줄 · 가로선 모델 행(순위·모델명·메타·금액/배수) |
| 계산 방법 | 4단 카드 + 어사이드 박스 | 짧은 4줄 + 각주 |
| 코드 | `components/GapIndexBoard.tsx` · `components/QuickStartStrip.tsx` | 삭제 → `components/ReversalList.tsx` 신규 · `ReceiptCalculator.tsx` 전면 재작성 |

### 13-2. 유지한 기능 (회귀 0)

- `GET /api/gap-index` · `GET /api/category/[key]` · `GET /api/og`, `/c/[key]`·`/b/[id]` 메타·OG·canonical, `sitemap.xml`(36 URL)·`robots.txt`.
- localStorage 내 선반(`genrank-3yr-shelf-v1`)·공유 토큰, `.ics` 교체 알림(히어로 버튼·내 선반), 구매 링크(공식몰), 문서용 필터, 모델 검색, 빈 검색·빈 선반, 로딩 스켈레톤·3.5초 느린 응답 안내·8초 `AbortController` 타임아웃 후 `다시 시도`(영수증 유지)·API 실패 스냅샷 폴백.
- AI 착각 지수(`aiGapIndex`) · AI 점수당 3년 비용(`costPerScore`) · 절감액(`savingsVsAiTop`/`savingsVsTopMatched`) · BEP · 측정 주 `2026-52주` · 행별 GenRank 원문 링크: 홈 `#gap-details` 접기, 영수증 1줄 지표, 카테고리 `#gap` 요약·표(`.row-origin-link` 34개·주차 태그 23개), `#compare`·`#genrank` 목록, 브랜드 페이지에 그대로 노출.
- 홈 카테고리 탭 전환(클라이언트 fetch)·`?cat=` 딥링크(역전 목록에서 모델명 클릭 → 해당 카테고리 영수증), 슬라이더·모델 행 선택 즉시 재계산 + `history.replaceState` URL 동기화.

### 13-3. v6 검증 기록 (2026-12-26)

- `npm run typecheck` 통과 · `npm run build` 통과(라우트 목록 동일: `/` · `/c/[key]` 6 · `/b/[id]` · `/api/og` · `/api/category/[key]` · `/api/gap-index` · `/api/og` · `/sitemap.xml` · `/robots.txt`).
- **회귀 단위 검증**: v4 단위 42건 PASS(FAIL 0) · v5 단위 18건 PASS(FAIL 0) — `lib/` 변경 없음.
- **로컬 Playwright(390×844·1440×900, `next start` + mock API v2)**: 55개 체크 중 54 PASS(나머지 1건은 테스트 기대 문구 오류, 동작 정상) — 탭 전환(커피머신→돌체구스토 1,097,030원·`AI 5위 → 총액 1위`), 슬라이더 변경, 모델 행 선택(브라더 DCP-T536DW 294,900원), 검색 `엡손` 1행·빈 검색·지우기, 문서용 필터 4→3행, 선반 저장·내 선반 1개·누적/D-day 통계, `.ics`(`genrank3yr-reminder-canon-selphy-cp1500.ics` · `RRULE:FREQ=DAILY;INTERVAL=33;COUNT=33` · `VALARM` · CRLF), 공유 모달, 표본 없음 접기(코웨이·LG전자·로보락 순), 상세 지표 접기, 역전 행 클릭 카테고리 전환, 3.5초 `slow-hint` → 8초 타임아웃 → `다시 시도` + 영수증 유지. overflow 0px · 콘솔 0.
- **라이브 Playwright(배포 후, 26개 체크 전부 PASS)**: 390×844·1440×900 가로 스크롤 **0px**(홈 첫 화면·영수증·역전 목록·상세 지표·내 선반·카테고리·브랜드), 콘솔/페이지 에러 **0**, 2단 히어로 실측(좌 x148 w571 / 우 x852 w440 · 영수증 y101–693 · 슬라이더 713–800), 모바일 fold(제목 117–186 · 핵심 숫자 329–392 · 버튼 412–454 · 영수증 top 597), 라이브 `.ics` 다운로드(`RRULE`·CRLF) 확인.
- **비밀값 노출 0**: 라이브 홈·카테고리 HTML + 클라이언트 JS 번들 11개에서 `grk_` · `GENRANK_API_KEY` · `Bearer ` 0건.
- **라이브 상태**: `측정 주 2026-52주` · `API v2 6/6 · 스냅샷 0/6 · 매칭 모델 19/21` · `API 캐시 갱신 2026-12-26 08:18 KST · 다음 갱신 09:18 KST` · `/api/gap-index` `aiTopHeaviestCategoryCount 3` · `savingsVsAiTopTotal 2,651,060` · `savingsVsTopMatchedTotal 2,884,480` · 히어로 첫 숫자 `1,446,660원` · `본체의 7.7배 · AI 1위 → 총액 4위` · 도장 `AI 1위 → 총액 4위`.
- **HTTP 200**: `/` · `/c/products-electronics-printers` · `/c/products-home-coffee-machines` · `/c/products-home-water-purifiers` · `/b/캐논-selphy-cp1500` · `/b/코웨이` · `/api/gap-index` · `/api/category/products-electronics-printers` · `/api/og`(image/png 86,517B) · `/sitemap.xml` · `/robots.txt`; `/nonexistent-xyz` → 404.
- **커밋**: v6 코드 **`85137f4`** (feat(v6): 순백·가로선 심플 UI 개편) · 히어로 API 안내 각주 **`a333acf`** · README·스크린샷 커밋은 `git log` 참고. push → Vercel 자동 프로덕션 배포 완료 후 라이브 HTML·CSS 번들에서 v6(`AI 1위 역전 목록`·`.hero .notice-line`) 확인.
