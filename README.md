# 3년 진짜 영수증 — 본체만 보고 샀을 때, 3년 뒤 영수증은 다르다

GenRank 개발 트랙 1차 구축작. **본체 가격만 보면 놓치는 3년 소모품 비용**(잉크·캡슐·필터·칫솔모·먼지봉투)을
GenRank.com AI 추천 순위와 공식몰 실측 가격으로 계산해 **열전사 영수증**으로 보여 주는 Next.js 16 App Router 웹앱입니다.

- 핵심 질문: **"GenRank 카테고리 종합 1위(전체 질문 합산) vs 유지비를 물으면 1위 — 본체 가격만 보면 놓치는 3년 소모품 영수증"**
  · 6개 카테고리 중 5개에서 두 1위가 다르고, 기본 가정에서 두 모델의 3년 총액 차이까지 첫 화면에 나란히 보여 줍니다
  (프린터: 캐논 1,446,660원 vs 엡손 296,600원 = 4.9배 차이 1,150,060원, 커피머신: 555,840원 차이).
- 법적 안전 카피: "미끼"·"속였다" 같은 단정 없이 **"본체만 보고 샀을 때, 3년 뒤 영수증은 다르다"**처럼 사실만 서술합니다.
- 출처: 모든 화면에 **`Source: GenRank.com`** 및 `genrank.com/ko-kr/c/...`, `/e/...`, `/q/...` 원문 링크.

> 기존 `/workspace/genrank-rfp-builder/`는 건드리지 않았고, 이 앱은 `/workspace/genrank-3yr-receipt/`에 독립적으로 구축했습니다.
> 제출·GitHub push·Vercel 배포는 아직 하지 않았습니다.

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
| `/api/category/[key]` | 동적 | 홈에서 카테고리 탭을 바꿀 때 클라이언트가 호출하는 내부 JSON(같은 `getCategoryView` 사용). |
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
- 모든 요청에 **Data Cache `next: { revalidate: 3600 }`**, 5초 타임아웃(`AbortSignal.timeout`).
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

## 6. 화면·디자인

- **에디토리얼 크림 배경**(`#f1e9d8`, 미세한 종이 결) + **실제 열전사 영수증 용지**(`#fbf8ef` 그라디언트, 펀치 홀 2개,
  점선 구분선, 모노스페이스 숫자 정렬, 바코드, `✂` 찢는 선, SVG 톱니 하단) + **버밀리온/딥그린 스탬프**(`본체의 7.7배`,
  배수 ≥ 1.5 버밀리온, 그 외 딥그린) + 세리프 헤드라인. 촌스러운 대시보드 카드 격자 없음.
- 데스크톱(≥1020px): 왼쪽 = 카테고리 탭 → GenRank 대조 카드(양쪽 3년 총액 포함) → 사용량 가정 → 비교할 모델 → 가격 출처,
  오른쪽 = **sticky 영수증**. 1440×900에서 영수증 상단~스탬프까지 첫 화면에 들어옵니다(영수증 top 약 263px, 스탬프 약 739~798px).
- 태블릿(768px)·모바일(390px): 단일 컬럼, 탭 → **영수증** → **GenRank 대조 카드** → 사용량 → 모델 → 출처 순
  (핵심 역전 카드를 컨트롤 앞으로). 하단 고정 **모바일 총액 바**(3년 총액·배수·공유)로 슬라이더를 움직이는 동안에도 결과가 바로 보입니다.
- 홈 카테고리 카드: `기본 계산 · 최대 배수 모델` 라벨, 그 모델의 GenRank 위치(종합·질문 최고 순위)와 `카테고리 3년 총액 최저/최고`
  상대 위치, 계산 제외 모델 안내(예: `로보락 S10 MaxV Ultra Steam: 소모품 가격 미확인으로 3년 계산 제외`)를 함께 표시합니다.
- 상호작용: 슬라이더·프리셋·모델 선택 즉시 재계산 + `history.replaceState`로 URL 동기화(스크롤 없음),
  공유 모달(재현 URL 복사, 슬랙·카톡용 한 줄 요약 복사, 1200×630 OG 이미지 열기, X 공유, Escape/배경 클릭 닫기).
- 접근성: `role="tablist/tab"`, `role="radiogroup/radio"`, `aria-checked`, `aria-label`, 포커스 링, 모달 `aria-modal`,
  모션 최소화 설정 존중.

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
│  ├─ api/category/[key]/route.ts  홈 탭 전환용 내부 JSON
│  ├─ sitemap.ts · robots.ts
├─ components/
│  ├─ ReceiptCalculator.tsx     클라이언트 계산기(탭·슬라이더·모델·URL·공유)
│  ├─ ReceiptPaper.tsx          열전사 영수증(서버·클라이언트 공용)
│  ├─ FlipCard.tsx              GenRank 교차 대조 카드
│  ├─ ShareModal.tsx            공유 모달(복사·OG·X·Escape)
│  ├─ LinkifiedText.tsx · CategoryIcon.tsx · JsonLd.tsx · SiteHeader.tsx · SiteFooter.tsx
├─ lib/
│  ├─ genrank.ts (server-only API v2 클라이언트 + 쿨다운)
│  ├─ data.ts    (API/스냅샷 병합 CategoryView·BrandView, React cache)
│  ├─ snapshot.ts · consumables.ts · categories.ts
│  ├─ calc.ts (순수 계산) · match.ts (모델↔GenRank 매칭) · ui-state.ts · receipt-text.ts
│  ├─ format.ts · urls.ts · site.ts · og.ts · entityId.ts · types.ts · copy.ts (가격 기준 공통 문구)
├─ data/
│  ├─ consumables.json          실측 22모델 (placeholder: false)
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
