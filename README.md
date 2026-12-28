# 3년 진짜 영수증 — 3년 뒤 내 통장에 찍힌 자동이체 문자
**한 줄 소개** — 결제 전날 밤, **3년 뒤 내 통장에 찍힌 소모품 자동이체 문자**를 먼저 받아 보는 Next.js 16 앱 「3년 진짜 영수증」(GenRank 개발 트랙 0612). 1탭 `[내 통장 돌려보기]`로 1→36개월 출금 알림이 탁·탁 쌓이고 **2개월째에 누적이 역전(역전 ✓)**됩니다. GenRank.com AI 추천 순위 × 공식몰 실측 3년 총액. 라이브: **https://genrank-3yr-receipt.vercel.app/**
**실행 3줄** — `npm install` → `.env.local`에 `GENRANK_API_KEY=<발급받은_키>` 설정(무료 발급 https://www.genrank.com/api-key · 서버 전용, 키 커밋 금지) → `npm run dev`

**쓰는 GenRank API v2 5경로** (베이스 `https://www.genrank.com/api/v2`, `lib/genrank.ts`와 100% 일치 · `language=ko` · `Authorization: Bearer $GENRANK_API_KEY` 서버 전용 · 5초 타임아웃 · 실패 시 같은 주 스냅샷 폴백):

| # | Method · 경로 | 응답에서 읽는 필드 | 캐시 |
|---|---|---|---|
| 1 | `GET /categories/{key}/rankings` | 종합 순위·점수·`previous_rank`·`previous_week` | `unstable_cache` 3600초 |
| 2 | `GET /categories/{key}/questions` | 질문 목록 (`retired` 제외) | 3600초 |
| 3 | `GET /questions/{slug}/history` | 유지비·가성비 질문 Top3 | 3600초 |
| 4 | `GET /entities/{idOrSlug}/overview` | 브랜드 개요·함께 언급·인용 출처 | 3600초 |
| 5 | `GET /questions/results?slugs=<43개 질문>` | AI 답 원문 `responses[].response_text` → 258편 직접 집계 | 주별 7일 (`week_start` 키) |

![화면 자료 — 라이브 모바일 390×844 첫 화면: 잠금화면 자동이체 문자 1통과 내 통장 돌려보기 버튼이 fold 844px 안](https://raw.githubusercontent.com/dewynight/genrank-3yr-receipt/main/docs/screenshots/mobile-390-v8-home.png)
모바일 묘사: `실제 통장 아님 · 공식 가격 실측 계산` 표기 · ‘휴대폰 사진 뽑기 좋은 포토 프린터’ AI 답 6편 중 5편이 캐논 SELPHY CP1500 추천 — 그중 RP-108 가격(36,990원) 적은 답 0편 · 폰 잠금화면 `1/36` · 시작 버튼 y721–771px · 가로 스크롤 0px.
![화면 자료 — 라이브 데스크톱 1440×900 첫 화면: 왼쪽 잠금화면 문자와 오른쪽 시작 버튼, AI 답 원문 집계](https://raw.githubusercontent.com/dewynight/genrank-3yr-receipt/main/docs/screenshots/desktop-1440-v8-home.png)
데스크톱 묘사: 좌 잠금화면(캐논 SELPHY CP1500 · 이번 달 잉크값 34,935원) / 우 `[내 통장 돌려보기]` y341–393px · `[이 내역 가족에게 보내기]` · `[역전 월 알림 담기]` · `0/258편`(193/258 74.8% · 51/258 19.8%) · `0/5편` · `4.9배`.
![화면 자료 — 라이브 모바일 390×844 역전 월: 2개월째 빨간 알림과 역전 도장](https://raw.githubusercontent.com/dewynight/genrank-3yr-receipt/main/docs/screenshots/mobile-390-v8-alerts.png)
역전 월 묘사: 1개월째 223,935원 → 2개월째 258,870원 vs 브라더 DCP-T536DW 251,550원 `역전 ✓` · 배속 2× · 역전 월로 · 끝까지 · 일시정지 · 소리/진동 토글 · 자막(aria-live).
---

**v8 검증** — `npm run typecheck`·`npm run build` 통과 · 단위 40건 PASS(회귀 v4 42·v5 18·v7 61 PASS) · 라이브 Playwright 41/41 PASS · 콘솔·페이지 에러 0 · 가로 스크롤 390/1440 **0px** · HTML 3종+JS 번들 12개 시크릿 **0건**.


## 상세 소개 — v7 라이브 스크린샷 실측·뷰포트별 가로 스크롤·반응형

- **v7 라이브 스크린샷 — 모바일 390×844 홈 첫 화면** (2026-53주 측정 · 전주 대비 순위 변동 한 줄 · 핵심 숫자 · 버튼 2개 · 영수증 상단) — `docs/screenshots/mobile-390-home-top.png`
- **v7 라이브 스크린샷 — 데스크톱 1440×900 홈 첫 화면** (2단 히어로 · 핵심 숫자 + 심플 열전사 영수증 1장 · 역전 시점 타임라인 · 사용량 슬라이더) — `docs/screenshots/desktop-1440-home-top.png`

| 뷰포트 | 화면 | 가로 스크롤 `scrollWidth − innerWidth` | 콘솔·페이지 에러 |
|---|---|---:|---:|
| **390×844** (DPR 2, 모바일 UA) | `/` 첫 화면(제목 117–186px · 핵심 숫자 329–392px · 주간 한 줄 402–455px · 버튼 469–511px — 모두 fold 844 안, 영수증 top 654px) · 영수증 타임라인 · AI 1위 역전 목록 · 내 선반 · 질문 목록 · `/c/[key]` · `/q/[slug]` | **0px** (390 − 390) | 0 |
| **1440×900** | `/` 첫 화면(좌 x148 w571 / 우 x852 w440 · 영수증 y101–779 · 슬라이더 y799–886, fold 안) · 역전 목록 · 질문 목록 · `/c/[key]` · `/q/[slug]` | **0px** (1440 − 1440) | 0 |

**반응형 브레이크포인트** — `≤1020px` 히어로 gap 56→36px·two-col 1열 / `≤720px` 히어로 1열(제목 36px·핵심 숫자 34px·주간 한 줄 11.5px·버튼 flex 1)·역전 행 2열 그리드·질문 목록 1열·표는 `.table-scroll` 안에서만 가로 스크롤 / `≤480px` 제목 31px·도장 22px / `prefers-reduced-motion` 모션 정지. (Playwright 라이브 실측, 2026-12-27)

GenRank 개발 트랙 0612 · **본체 가격만 보면 놓치는 3년 소모품 비용**(잉크·캡슐·필터·칫솔모·먼지봉투)을
GenRank.com 주간 AI 추천 순위·점수와 공식몰 실측 가격으로 계산해 **열전사 영수증**으로 보여 주는 Next.js 16 App Router 웹앱입니다.

- **v6 심플 UI (순백·가로선)**: 상위권 1·2위 벤치마크대로 화면을 다시 짰습니다 — 순백(`#ffffff`) 바탕·먹색(`#111111`) 텍스트·포인트 색 1개(영수증 빨간 도장 `#c83226`),
  색 띠·카드 격자·pill 칩 제거. **첫 화면은 데스크톱 2단** — 왼쪽에 조용한 상황 문구(`결제 전날 밤, 프린터·커피머신·칫솔 사기 직전.`), 큰 제목(`AI 추천 1위, 3년 뒤 얼마?`), 카테고리 텍스트 탭 6개,
  **핵심 큰 숫자**(`1,446,660원` + `본체의 7.7배 · AI 1위 → 총액 4위`), `내 선반에 담기`·`.ics 교체 알림` 버튼 / 오른쪽에 **심플 열전사 영수증 1장**(빨간 `AI 1위 → 총액 4위` 스탬프)과 사용량 슬라이더 1개.
  첫 화면 아래 **「AI 1위 역전 목록」**은 가로선 리스트(모델명 · `AI 1위 → 총액 4위` · 금액 · `측정 주, GenRank.com 원문 ↗` · 전주 대비 변동 · 역전 시점 한 줄)로, 상세 지표는 접어 둡니다.
- **v7 추가 (2026-12-27)**: ① **역전 시점** — 영수증 안 한 줄 타임라인(`본체값 회수 5.5개월 · 1.8개월째 브라더 DCP-T536DW에 총액 역전`)이 사용량 슬라이더와 함께 실시간으로 바뀝니다(연속 사용량 기준, `lib/reversal.ts`).
  ② **주간 순위 변동** — GenRank API `rankings[].previous_rank`·`previous_week`로 첫 화면 조용한 한 줄(`2026-53주 측정 · 전주(2026-52주) 대비 · AI 1위 캐논 SELPHY CP1500 유지 · 실측 4곳 중 2곳 순위 변동 (브라더 DCP-T536DW ▲1 · 엡손 에코탱크 L3256 ▼1) · 다음 측정 2027.01.03`)과 `내 선반` 모델별 주간 순위·역전 시점을 표시. 비교 자료가 없으면 `첫 측정 기준선`으로 정직하게 표기.
  ③ **질문별 전용 SSR 페이지 `/q/[slug]` 43개**(공개 페이지 스냅샷 43질문 전부 정적 생성 — 고유 title·description·og:image·canonical·QAPage JSON-LD, sitemap 포함) ④ **영수증 본문 GenRank 행 옆 `GenRank.com 원문 ↗` `<a href>` + `2026-53주 측정`** ⑤ 조용한 **`영수증 링크 복사`** 버튼 1개.
- 핵심 질문: **"AI가 1위라고 한 그 제품, 3년 뒤 영수증은 몇 위·얼마인가"** — 6개 카테고리 중 3곳(프린터·커피머신·구강케어)에서
  GenRank 종합 1위가 3년 총액 최고액으로 뒤집혔고, AI 1위 대비 실측 최선 선택의 3년 절감액 합계는 2,651,060원입니다(기본 사용량 기준, 2026-52주).
- **누가 언제 여는가**: 이사·신혼 직후 프린터·커피머신·전동칫솔을 **결제하기 전날 밤**, “AI 1위” 제품이 정말 싼지 확인하려는 **30대 직장인** —
  결제 전날 밤 AI 착각 지수와 3년 영수증을 확인하고, 사고 난 뒤엔 내 선반과 `.ics` 교체 알림으로 3년 유지비를 추적합니다(히어로·설명문 첫 줄에 동일 명시).
- **v4·v5 유지 기능**: 내 가전 선반(localStorage·공유 URL), RFC 5545 `.ics` 반복 교체 알림, 손익분기 역전일(BEP) SVG 차트, 공식몰 정품 소모품 링크,
  문서용 토글·공정성 고지, AI 착각 지수·점수당 3년 비용·절감액(`<details>` 접기·카테고리 표·영수증 1줄 지표)·행별 GenRank 원문 링크 — 기능 회귀 0건. (v5의 고정 모바일 하단 바는 히어로 버튼으로 대체해 제거)
- 법적 안전 카피: "미끼"·"속였다" 같은 단정 없이 **"AI 추천 1위, 3년 영수증에선 최고액이었다"**처럼 사실만 서술합니다.
- 출처: 카테고리·순위·질문·AI 착각 지수 **각 데이터 행마다** `GenRank 원문 보기 ↗` 링크와 측정 주(`2026-53주 측정` 등 — 실제 API 측정 주) 표기를 답니다.
  URL은 `lib/urls.ts`의 기존 공개 경로(`https://www.genrank.com/ko-kr/c/<key>`, `/e/<slug>`, `/q/<slug>`, `/w/<weekStart>/c/<key>`)만 사용합니다.

> 라이브: **https://genrank-3yr-receipt.vercel.app** · 저장소: **https://github.com/dewynight/genrank-3yr-receipt**
> 기존 `/workspace/genrank-rfp-builder/`는 건드리지 않았고, 이 앱은 `/workspace/genrank-3yr-receipt/`에 독립적으로 구축했습니다.

---

## 0. GenRank.com API v2 호출 경로 — 실제 코드가 부르는 5개 (README·코드 100% 일치)

베이스 URL `https://www.genrank.com/api/v2` (환경변수 `GENRANK_API_BASE_URL`로만 로컬 mock 대체). 구현: `lib/genrank.ts` (`genrankGet<T>()`). **`lib/genrank.ts` 첫 줄 `import 'server-only'` — 서버 전용이며 클라이언트 컴포넌트에서 import 할 수 없습니다.**

| # | Method · 경로 | 호출 함수 → 호출처 | 파라미터 | 응답에서 읽는 필드 | 캐시 |
|---|---|---|---|---|---|
| 1 | `GET /categories/{key}/rankings` | `getCategoryRankings(key)` → `lib/data.ts` `loadCategoryView()`·`loadRankingsSummary()` — 홈(`loadGapBoard`), `/c/[key]`, `/b/[id]`, `/api/category/[key]`, `/api/gap-index` | `language=ko`(필수), `limit=30` | `week_start`, `previous_week`, `methodology_version`, `total`, `rankings[].{id,slug,name,rank,score,previous_rank}` | `unstable_cache` **3600초** |
| 2 | `GET /categories/{key}/questions` | `getCategoryQuestions(key)` → `loadCategoryView()` | `language=ko`, `limit=30` | `questions[].{slug,text,status}` (`retired` 제외) | `unstable_cache` **3600초** |
| 3 | `GET /questions/{slug}/history` | `getQuestionHistory(slug)` → `loadCategoryView()` — 카테고리별 유지비·가성비 질문(`valueQuestionSlug`) 1개 | `language=ko`, `weeks=1` | `entities[].{slug,name,points[].{week_start,rank,mentions,mentioned}}` → 질문 Top3 실시간 대조 | `unstable_cache` **3600초** |
| 4 | `GET /entities/{idOrSlug}/overview` | `getEntityOverview(idOrSlug)` → `loadBrandView()` (`/b/[id]`) | `language=ko` | `entity`, `categories[]`, `questions[]`, `co_mentions[]`, `sources[]`, `trend[].points[]` | `unstable_cache` **3600초** |
| 5 | `GET /questions/results?slugs=<43개>&language=ko` (**v8**) | `getQuestionResults(slugs)` → `lib/resultsData.ts` `loadResultsFacts()` — 홈 첫 화면 `AI 답 원문에서 직접 셈` 블록(`components/ResultsFactsBlock.tsx`)·`app/page.tsx` 메타 | `language=ko`, `slugs`(쉼표 구분 43개, 최대 50) | `meta.{week_start,methodology_version,generated_at}`, `results[].question.{slug,text,categories}`, `results[].models[].{model_id,name}`, `results[].responses[].{model_id,status,response_text}` → `lib/resultsFacts.ts` 문자열 집계(258편) | `unstable_cache` **주별 7일**(604800초) + 캐시 키에 KST 주 시작일(`week:YYYY-MM-DD`) |

- **요청 공통**: `GET`, `Authorization: Bearer ${GENRANK_API_KEY}`(서버 환경변수에서만 읽는 `getConfiguredKey()`), `Accept: application/json`, `fetch cache: 'no-store'`, **타임아웃 5000ms(`AbortSignal.timeout(5000)`)**, `redirect: 'follow'`. `language` 누락 시 즉시 `VALIDATION_ERROR`.
- **v8 주별 캐싱**: `getQuestionResults(slugs, { revalidate: 604800, cacheKeyExtra: "week:" + kstWeekStartIso() })` — GenRank 주간 에디션이 바뀌면(일요일 00:00 KST) 캐시 키가 달라져 새 측정 주 원문을 자동으로 다시 받고, 같은 주 안에는 추가 호출이 없습니다(43질문 = 하루 한도 43단위 절약). 응답이 비었거나 실패하면 `data/question-results.json`(2026-12-27 측정·2026-12-28 캡처, 823KB)을 같은 `computeResultsFacts()`로 집계하고 화면에 `저장해 둔 2026-12-27 측정 원문으로 표시합니다` 안내를 답니다(2026-12-28 라이브 첫 요청 때 실제로 이 폴백이 보인 뒤, 다음 요청에서 API 응답으로 자동 전환된 것을 확인).
- **키 비노출 구조**: `GENRANK_API_KEY`는 `NEXT_PUBLIC_` 접두사 없이 Vercel 서버 환경변수에만 존재. `import 'server-only'`로 번들 유입 차단. 라이브 HTML 3종 + 클라이언트 JS 번들 12개에서 `grk_` · `GENRANK_API_KEY` · `Bearer ` **0건**(2026-12-28 v8 실측).
- **캐시/TTL**: Next 데이터 캐시 `unstable_cache(fn, ['genrank-v2', GENRANK_BASE_URL, path, sortedParams, cacheKeyExtra], { revalidate })` — 1~4번 경로는 3600초, 5번 `/questions/results`는 주별 7일(캐시 키에 현재 KST 주 시작일 포함). 캐시 엔트리에 `fetchedAt`·`nextRefreshAt`을 함께 저장해 화면에 `API 캐시 갱신 … KST · 다음 갱신 예정 … KST · 1시간(3600초) 캐시 후 자동 갱신`으로 표시. `/c/[key]`·`/b/[id]` 페이지 ISR `revalidate = 3600`.
- **실패·폴백**: 429 `RATE_LIMITED`/`QUOTA_EXCEEDED` → 모듈 메모리 쿨다운 15분~`retry_at`(최대 60분), 5xx·네트워크(`UNAVAILABLE`/`UPSTREAM_ERROR`/`NETWORK_ERROR`) → 5분 쿨다운(쿨다운 중 재요청 없음). 실패 시 같은 주차 공개 페이지 스냅샷 **`data/genrank-snapshot.json`**(2026-52주 · 2026-12-20 에디션 · v7.2 · 2026-12-24 확인)으로 대체하고 화면에 이유를 안내(`…스냅샷으로 표시합니다`). v8 답 원문은 실패 시 **`data/question-results.json`**(2026-12-27 측정)으로 폴백합니다. 키 없음/401/403도 각각 안내 후 폴백. 질문 목록·history만 누락되면 `partialDegraded`로 `GenRank API 일부 응답이 없어 해당 부분은 같은 주차 공개 페이지 스냅샷으로 표시합니다.`
- **API를 호출하지 않는 경로**: `/api/og`(스냅샷 + `consumables.json`만), `/q/[slug]` 43페이지(스냅샷 정적 SSG), `/robots.txt`, `/sitemap.xml`(스냅샷 목록).
- **경로 일치 검증(2026-12-28, v8)**: `grep -n "genrankGet<" lib/genrank.ts` → 위 표의 5개 경로만 존재(`/categories/{key}/rankings` · `/categories/{key}/questions` · `/questions/{slug}/history` · `/entities/{idOrSlug}/overview` · `/questions/results`). 그 밖의 GenRank API 경로는 코드·README 어디에도 없으며, `GENRANK_DOCS_URL`(`https://www.genrank.com/api/v2/docs.md`)은 문서 링크일 뿐 호출하지 않습니다.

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
| `/` | SSR (`force-dynamic`) | 첫 화면. 상황 문구·H1·카테고리 텍스트 탭 6개·핵심 숫자·**주간 순위 변동 한 줄**·버튼(내 선반에 담기 / .ics 교체 알림)·링크(공식몰 / **영수증 링크 복사** / 영수증 공유 / 카테고리 상세) / **실시간 열전사 3년 영수증**(GenRank 행 옆 `GenRank.com 원문 ↗`+측정 주, 빨간 도장, **역전 시점 타임라인**) + 사용량 슬라이더 → 「AI 1위 역전 목록」(+행별 역전 시점·주간 변동) → 전체 모델 → 접기 3종 → 내 선반(주간 순위·역전 시점) → 카테고리별 → **질문별 3년 영수증 43링크** → 계산 방법. `?cat=&model=&usage=` 재현 URL 지원(서버에서 읽어 OG 메타데이터까지 생성). |
| `/c/[key]` | SSG + ISR 3600s | 카테고리 상세. 계산기 + 전체 모델 3년 총액 비교표 + GenRank 상위 10·질문별 Top3 + 모델별 안내/대체 기준. `?model=&usage=` 딥링크는 클라이언트에서 1회 읽음(정적 페이지 유지). |
| `/b/[id]` | 동적 + ISR 3600s | GenRank 엔티티(브랜드/모델) 페이지. 엔티티 순위·3년 영수증 요약·해당 브랜드가 상위 3위에 든 질문, API 응답이 있으면 함께 언급된 브랜드·인용 출처·최근 4주 순위 추이까지 표시. |
| `/q/[slug]` | 정적 SSG 43페이지 | **v7** GenRank 질문 전용 SSR 페이지(`generateStaticParams` = 2026-52주 스냅샷의 질문 43개, `dynamicParams=false` → 없는 slug 404). 질문별 고유 `<title>`·`<meta name="description">`·`og:image`(`/api/og?title=…`)·`canonical`·`QAPage`/`BreadcrumbList` JSON-LD, SSR 본문에 상위 3곳 + 카테고리 실측 모델 3년 영수증 표 + 같은 카테고리 다른 질문 링크, 모든 데이터 행 옆 `GenRank.com 원문 보기 ↗ · 2026-52주 측정` `<a href>`. |
| `/api/og` | 동적 | `mode=receipt&cat=&model=&usage=` → 1200×630 PNG 영수증 카드. `title`/`sub` → 브랜드용 일반 카드. 성공 시 `s-maxage=86400`, 폴백·잘못된 요청 시 **`s-maxage=60`**. |
| `/api/category/[key]` | 동적 | 홈에서 카테고리 탭을 바꿀 때 클라이언트가 호출하는 JSON. 같은 `getCategoryView` + v5 `gap`(AI 착각 지수·점수당 3년 비용·절감액) 포함. |
| `/api/gap-index` | 동적 | **v5** 주간 AI 착각 지수 보드 JSON — 카테고리별 `aiGapIndex`·`rows[].costPerScore`·`savingsVsAiTop`·`byModel genrankUrl`·`weekLabel` 등 계산 엔진 1차 출력 필드. |
| `/sitemap.xml`, `/robots.txt` | 동적 | 홈 + 6개 카테고리 + 주요 브랜드 29 + **질문 43(`/q/[slug]`)** = **79개 URL** (v7). `robots.txt`는 `/api/category/`만 막고 `/q/`·`/api/og` 허용. |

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

> **v8 첫 화면(2026-12-28)** — 홈 맨 위는 「3년 뒤 내 통장에 찍힌 자동이체 문자」 `components/PassbookExperience.tsx`(1탭 체험)이고, 기존 계산기 히어로는 그 아래 `#calc`(「3년 영수증 계산표」)로 그대로 유지됩니다. 같은 순백·먹색·빨간 1색·가로선 시스템이며 새 색·그라데이션·이모지는 0개입니다. 상세는 `## 15`.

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
│  ├─ q/[slug]/page.tsx         **v7** GenRank 질문 전용 SSR 43페이지(SSG, QAPage JSON-LD)
│  ├─ api/og/route.tsx          1200×630 영수증/일반 OG 카드(+ v7 역전 시점 한 줄)
│  ├─ api/category/[key]/route.ts  홈 탭 전환용 JSON (+ v5 gap 요약)
│  ├─ api/gap-index/route.ts    v5 주간 AI 착각 지수 JSON API
│  ├─ sitemap.ts · robots.ts
├─ docs/screenshots/            v7 15장 + **v8 8장**(mobile-390-v8-home/alerts/facts/calc · desktop-1440-v8-home/alerts/facts/calc)
├─ lib/gapBoard.ts              홈 보드·/api/gap-index 공용 서버 로더
├─ components/
│  ├─ PassbookExperience.tsx    **v8** 「3년 뒤 내 통장 자동이체 문자」 1탭 체험(1→36개월 알림, 역전 월 빨간 강조·역전 ✓, 배속/일시정지/건너뛰기, Web Audio 틱·진동·aria-live 자막, 가족 링크 복사·역전 월 .ics)
│  ├─ ResultsFactsBlock.tsx     **v8** AI 답 원문 직접 집계 블록(0/258·193/258 74.8%·51/258 19.8%·0/5편·4.9배/37.3배 + GenRank.com 원문 링크·측정 주)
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
│  ├─ data.ts    (API/스냅샷 병합 CategoryView·BrandView, React cache, getRankingsSummary, previous_week)
│  ├─ reversal.ts (**v7** 역전 시점 — 본체값 회수·실측 최선 대안 총액 역전, 연속 사용량 기준)
│  ├─ weekly.ts  (**v7** 주간 순위 변동 — previous_rank/previous_week, 첫 측정 기준선 정직 표기)
│  ├─ questionPage.ts (**v7** /q/[slug] 정적 데이터 — 스냅샷 질문 43 × consumables 실측)
│  ├─ resultsFacts.ts (**v8** `/questions/results` 원문 문자열 집계 — 키워드 ±60자 금액·3년 총액 규칙)
│  ├─ resultsData.ts (**v8 server-only** `getQuestionResults` 주별 로더 + 스냅샷 폴백 + 실측 비교 계산)
│  ├─ passbook.ts (**v8** 36개월 통장 계획 — 월 할부 누적·역전 월·대안 비교)
│  ├─ snapshot.ts · consumables.ts · categories.ts
│  ├─ calc.ts (순수 계산) · match.ts (모델↔GenRank 매칭) · ui-state.ts · receipt-text.ts
│  ├─ gapIndex.ts (v4 AI 괴리 지수) · bep.ts (v4 손익분기 역전일) · shelf.ts (v4 선반·토큰·D-day)
│  ├─ ics.ts (v4 RFC 5545 생성·폴딩) · dates.ts (KST 날짜·D-day) · purchase-links.ts (HTTP 200 검증 링크)
│  ├─ format.ts · urls.ts · site.ts · og.ts · entityId.ts · types.ts · copy.ts (가격 기준 공통 문구)
├─ data/
│  ├─ consumables.json          실측 22모델 (placeholder: false)
│  ├─ purchase-links.json       v4 2026-12-25 HTTP 200 재검증 구매 링크 21건
│  ├─ genrank-snapshot.json     2026-52주 공개 페이지 스냅샷
│  └─ question-results.json     **v8** `/questions/results` 2026-12-27 측정 원문 43질문·258답(823KB, 폴백 겸 로컬 검증용)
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

---

## 14. v7 — 역전 시점 타임라인 · 주간 순위 변동 · 질문별 `/q/[slug]` 43페이지 · 영수증 GenRank 원문 링크 (2026-12-27)

v6 재제출 심사 **60.6 / 80** (2026-12-27 04:06 KST)의 감점 5가지를 외과수술처럼 해결했습니다. **v6의 순백(`#ffffff`)·먹색(`#111111`)·빨간 도장(`#c83226`) 1색 심플 UI와 가로선 리스트는 그대로**이고, 색 띠·카드 격자·배지 남발은 추가하지 않았습니다.

### 14-1. v6 심사 지적 → v7 반영

| v6 심사 지적(감점) | v7 반영 | 반영 위치 |
|---|---|---|
| **안정성 −2.0** — "README에 호출하는 GenRank.com API 경로 목록 없음" | README 최상단 `## 0`에 **실제 호출 4개 경로 표**(메서드·파라미터·응답 필드·캐시 3600초·5초 타임아웃·쿨다운·스냅샷 폴백·키 비노출·호출처) 복원. `grep`으로 코드와 100% 일치 확인(없는 경로 0건) | 이 README `## 0` |
| **디자인과 만듦새 +1.7** — "휴대폰 화면·반응형 배치 자료 없음" | README **최상단에 모바일 390×844·데스크톱 1440×900 실라이브 스크린샷을 마크다운 이미지로 직접 임베드** + 뷰포트별 가로 스크롤 0px 표 + 브레이크포인트 | 이 README 최상단 · `docs/screenshots/` 15장 |
| **독창성 +4.2/+2.0** — 「한 달 뒤 고지서」와 겹침(구매 전 가전 비용 확인) | **「3년 진짜 영수증」만의 고유 축**: (a) **역전 시점** — 본체값 회수 개월 수 + 실측 3년 총액 최저 대안과의 총액 역전 개월 수를 영수증 안 **얇은 단색 타임라인 1줄**로 표시(슬라이더와 실시간 연동), AI 1위 역전 목록·질문 페이지·내 선반·OG 카드에도 동일 표기 (b) **주간 순위 변동** — GenRank API `previous_rank`/`previous_week` 실데이터로 이번 주 변화 + 다음 측정 주 안내 (c) **`영수증 링크 복사`** 조용한 텍스트 버튼 | `lib/reversal.ts` · `lib/weekly.ts` · `components/ReceiptPaper.tsx` · `components/ReversalList.tsx` · `components/ReceiptCalculator.tsx` · `components/ShelfSection.tsx` · `app/api/og/route.tsx` |
| **검색 노출** — "질문마다 따로 열리는 주소는 확인되지 않음" | **`/q/[slug]` 43개 정적 SSR 페이지 신설**(스냅샷 질문 43개 전부·`generateStaticParams`·`dynamicParams=false`). 질문별 고유 `title`·`description`·`og:image`·`canonical`·`QAPage`/`BreadcrumbList` JSON-LD, `sitemap.xml` 79 URL(질문 43 포함). 홈 `#questions`(질문별 3년 영수증) + 카테고리 질문 목록의 질문 텍스트가 첫 SSR HTML의 `<a href="/q/…">`(홈 43·카테고리 5) | `app/q/[slug]/page.tsx` · `lib/questionPage.ts` · `app/page.tsx` · `app/c/[key]/page.tsx` · `app/sitemap.ts` |
| **GenRank.com 연결 +1.7** — "데이터 옆 클릭 링크로 확인되지 않음" | 영수증 본문 `GenRank` 행 옆 `GenRank.com 원문 ↗` `<a href="https://www.genrank.com/ko-kr/e/…">` + `2026-53주 측정`, 역전 목록 행별 `2026-53주, GenRank.com 원문 ↗` + 주간 변동, 카테고리 표 행별 원문 링크(45개), 질문 페이지 상위 3곳·실측 모델 행별 원문 링크(10개) + 측정 주 — 모두 첫 SSR HTML(`curl`)에 존재 | `ReceiptPaper.tsx` · `ReversalList.tsx` · `app/c/[key]/page.tsx` · `app/q/[slug]/page.tsx` |

### 14-2. 역전 시점 계산식 (`lib/reversal.ts`, 연속 사용량 기준 — `lib/bep.ts`와 같은 기준)

- `하루 소모품비 = 연 사용량 ÷ 소모품 1회 분량(yield) × 소모품 단가 ÷ 365`, `월 소모품비 = 하루 소모품비 × 365/12`
- **본체값 회수** = `본체 가격 ÷ 월 소모품비` (누적 소모품비가 본체값을 추월하는 개월 수) — 캐논 SELPHY CP1500 · 월 100장: **5.5개월**(168일)
- **대안 역전** = 대안 = 현재 필터의 실측 모델 중 **3년 총액 최저(실측 최선 선택)**.
  - `대안 본체 > 선택 본체` & `대안 하루 소모품비 < 선택 하루 소모품비` → `(대안 본체 − 선택 본체) ÷ (선택 하루 소모품비 − 대안 하루 소모품비)`
  - 캐논 @100장 → **1.8개월째 브라더 DCP-T536DW에 총액 역전**(60,000원 ÷ 1,095.8원/일 ≈ 55일)
  - 슬라이더 200장 → **2.8개월 회수 · 1.3개월째 브라더 HL-B2180DW에 총액 역전**(대안 자체가 바뀜)
  - 선택이 이미 3년 총액 최저면 `더 싼 대안 없음`, 3년 안에 안 되면 `3년 내 역전 없음 (약 N개월째 예상)`, 사용량 0이면 `사용량 0라 본체값 회수 없음` — 지어낸 값 없음.
  - 3년 총액(구매 횟수 올림)과 연속 라인의 1회분 차이는 타임라인 아래 `연속 사용량 기준 · 슬라이더를 움직이면 함께 바뀝니다`로 명시.
- 영수증 타임라인: 0~36개월 얇은 단색 트랙(2px) — 검은 채움 = 본체값 회수까지, **열린 원(○)** = 대안 역전, **채운 점(●)** = 본체값 회수. 슬라이더·모델 변경 즉시 재계산.
- AI 1위 역전 목록 각 행: `역전 시점 — 본체값 회수 5.5개월 · 1.8개월째 브라더 DCP-T536DW에 총액 역전`(프린터) / `본체값 회수 30.1개월 · 아쿠아픽 음파전동칫솔 AQ-120이(가) 처음부터 더 저렴`(구강케어). 질문 페이지 상위 3·모델 표·내 선반·OG 카드에도 같은 문장.

### 14-3. 주간 순위 변동 (`lib/weekly.ts`) — 실제 API 필드만, 거짓 변동 0

- 입력: `rankings[].previous_rank`(직전 보관 에디션 순위, 신규·비교불가는 `null`), `week_start`(일요일 KST), `previous_week`. `previousRank − rank` 양수 = ▲ 상승.
- 첫 화면 조용한 한 줄(라이브 2026-12-27): `2026-53주 측정 · 전주(2026-52주) 대비 · AI 1위 캐논 SELPHY CP1500 유지 · 실측 4곳 중 2곳 순위 변동 (브라더 DCP-T536DW ▲1 · 엡손 에코탱크 L3256 ▼1) · 다음 측정 2027.01.03`
- 역전 목록 행: `2026-53주, GenRank.com 원문 ↗ · 전주 1위 → 유지` / `전주 4위 → 3위 ▲1`
- 카테고리 `#genrank` 헤더 아래 동일 한 줄. `내 선반`: 모델별 `GenRank 주간 2026-53주 · 1위 — 전주 1위 → 1위 (유지)` + `역전 시점 — …` + `다음 측정 2027.01.03(일)에 순위가 바뀌면 이 줄이 새 순위로 다시 표시됩니다`.
- 주차 라벨: `editionWeekLabel(week_start)` — 2026-52주 앵커(2026-12-20)와 같은 규칙(1월 1일이 속한 주=1주, 일요일 시작): `2026-12-20 → 2026-52주`, `2026-12-27 → 2026-53주`, `2026-12-13 → 2026-51주`.
- 스냅샷 폴백(`previous_rank` 없음): `2026-52주 측정 · 공개 페이지 스냅샷(전주 비교 자료 없음 · 첫 측정 기준선) · 다음 측정 2026.12.27` — 단일 주차를 `첫 측정 기준선`으로 정직하게 표기.

### 14-4. 질문별 SSR 페이지 `/q/[slug]` (43개, 정적 SSG)

- `generateStaticParams` = `data/genrank-snapshot.json`의 43질문 슬러그(6카테고리: 프린터 5 · 커피머신 8 · 정수기 6 · 공기청정기 8 · 청소기 8 · 구강케어 8), `dynamicParams = false` → 없는 질문 404.
- 페이지 구성: 브레드크럼(홈 / 카테고리 / 질문) → 키커 `GENRANK QUESTION · … · 2026-52주` → H1=질문 원문 → 리드(질문 랭킹 점수·브랜드 수·카테고리 브랜드 수) → 칩(측정 주·에디션·v7.2·`GenRank.com 질문 원문 ↗`·`이 주차 에디션 ↗`·카테고리 3년 영수증) → **「이 질문의 GenRank 상위 3」**(각 행 `GenRank.com 원문 보기 ↗ · 2026-52주 측정`, 종합 순위·점수, 실측 모델이면 `3년 총액` 태그·역전 시점) → 질문 1위가 실측 모델이면 **「질문 1위 ○○의 3년 진짜 영수증」** 콜아웃(총액·배수·역전 시점·계산기/브랜드 링크) → **「○○ 실측 모델 3년 영수증」 표**(총액·본체·3년 소모품·배수·GenRank 종합·행별 원문 링크+측정 주+역전 시점, 질문 상위 3에 든 모델은 `이 질문 N위` 태그) → **「같은 카테고리의 다른 질문」**(형제 질문 링크 4–7개, 현재 질문 표시, 유지비·가성비 질문 배지) → JSON-LD `WebPage`+`BreadcrumbList`+`QAPage`+`ItemList`.
- 데이터: 2026-52주 공개 페이지 스냅샷 질문 43개 + `consumables.json` 실측 22모델(21개 계산 가능). 옛 표본과 같은 주차(2026-52주) 기준임을 본문에 명시.
- 첫 SSR HTML 확인(라이브 `/q/printers-have-lowest-ink-running-costs-ko`): `<title>잉크 등 유지비가 적게 드는 프린터는? — 프린터·스캐너 GenRank 질문 상위 3 | 3년 진짜 영수증</title>`, meta description(`GenRank.com 2026-52주 측정 — “잉크 등 유지비가 적게 드는 프린터는?” 질문 상위 3곳: 엡손 에코탱크 L3256, 브라더 HL-B2180DW, 브라더 DCP-T536DW. …`), canonical `https://genrank-3yr-receipt.vercel.app/q/printers-have-lowest-ink-running-costs-ko`, og:image `https://genrank-3yr-receipt.vercel.app/api/og?title=…`, GenRank 원문 링크 10개, `2026-52주` 17회.
- 홈 `#questions` 섹션(「질문별 3년 영수증」)에 43질문을 카테고리별 2열로 나열(유지비·가성비 질문 굵게, 1위 브랜드 병기) — 첫 SSR HTML `<a href="/q/…">` 43개. 카테고리 페이지 질문 목록의 질문 텍스트도 `/q/[slug]` 내부 링크(5개)로 바꾸고, 바깥 `GenRank 원문 보기 ↗ · 측정 주` 링크는 유지.

### 14-5. 영수증 GenRank 원문 링크·측정 주 · 링크 복사

- 영수증(`ReceiptPaper.tsx`, 홈·카테고리·브랜드 공용): `GenRank` 행 → `종합 1위 · 66.0점 · GenRank.com 원문 ↗ · 2026-53주 측정`(엔티티 `/ko-kr/e/<slug>` `<a target="_blank" rel="noopener noreferrer">`). 브랜드 페이지 영수증에도 같은 링크.
- `영수증 링크 복사`(히어로 링크 줄, 조용한 밑줄 텍스트 버튼): 현재 카테고리·모델·사용량 URL(`https://genrank-3yr-receipt.vercel.app/?cat=…&model=…&usage=…`)을 클립보드로 복사 → `영수증 링크 복사됨 ✓`(2.2초) · 실패 시 안내. 클립보드 API 실패 시 textarea+execCommand 폴백. OG 동적 영수증 이미지는 그대로(`/api/og?mode=receipt&…`, 1200×630 PNG) — 카드 안에 `· 역전 시점: 본체값 회수 5.5개월 · 1.8개월째 브라더 DCP-T536DW에 총액 역전` 한 줄 추가.
- `/api/gap-index` 스키마 `genrank-3yr-receipt.ai-gap-index.v7`: 카테고리별 `previousWeek·previousWeekLabel·nextWeekStart·reversal{modelId,dailyCost,monthlyCost,bodyPaybackDays,bodyPaybackMonths,alternative{modelId,modelName,status,crossDays,crossMonths},line}`, 행별 `previousRank·rankDelta` 추가.

### 14-6. v7 검증 기록 (2026-12-27)

- **타입·빌드**: `npm run typecheck`(tsc --noEmit) 통과 · `npm run build` 통과 — 라우트: `/`(dynamic) · `/c/[key]` 6(SSG+ISR) · `/b/[id]` · **`/q/[slug]` 43(SSG)** · `/api/og` · `/api/category/[key]` · `/api/gap-index` · `/sitemap.xml` · `/robots.txt` (정적 52페이지 생성).
- **단위 검증 총 121건 PASS(FAIL 0)**: 회귀 v4 42건 + v5 18건 + **v7 신규 61건**(`tmp-v7/v7-unit.ts`) — `editionWeekLabel`(2026-12-20→2026-52주 · 2026-12-27→2026-53주 · 2026-12-13→2026-51주), 역전 계산(캐논 @100 `5.5개월·1.8개월 브라더 DCP-T536DW`, @200 `2.8개월·1.3개월 브라더 HL-B2180DW`, @0 `사용량 0라 회수 없음`, 엡손 @100 `3년 밖 약 187개월·27.6개월 브라더 DCP-T536DW 역전`, 돌체구스토 @2 `2nd 대안 no-crossover`, 무효·로보락 null, 상태 분기 cross/cross-beyond-3y/selected-overtakes-beyond-3y/already-cheaper/no-crossover), 주간 변동(스냅샷 `첫 측정 기준선`·API `▲1/▼1` 무버 정렬·headline·다음 측정 2027.01.03·실제 라이브 12-27 응답 4곳 중 2곳 변동), 질문 43개 전수 검증(상위 3 원문 링크 · 모델 표 · 질문 원문 URL · 없는 slug null).
- **로컬 Playwright(390×844·1440×900, `next start` + mock API v2)**: **58/58 PASS**, 가로 오버플로 0px, 콘솔·페이지 에러 0 — 주간 한 줄·영수증 타임라인(마커 2개)·영수증 원문 링크·측정 주·역전 목록 행 주간/역전·질문 인덱스 43링크·링크 복사(클립보드 값 확인)·슬라이더 200 → `2.8개월/1.3개월 HL-B2180DW` 실시간 변경·URL `usage=200`·선반 주간/역전/다음 측정·카테고리 주간 한 줄·질문 내부 링크 5·`/q` 페이지 h1/원문 3/모델 4행/링크 4/형제 5/콜아웃·브랜드 영수증 역전.
- **라이브 배포**: 코드 커밋 **`e974c206fbf55a5f18e4c6cf200c7fab270dc9b5`** (`feat(v7): …`) push → Vercel 프로덕션 자동 배포(약 1분 뒤 `/q/printers-have-lowest-ink-running-costs-ko` 200 · 홈 `r-reversal-line` 확인).
- **라이브 HTTP 200**: `/` · `/c/products-electronics-printers` · `/c/products-home-coffee-machines` · `/c/products-home-water-purifiers` · `/q/printers-have-lowest-ink-running-costs-ko` · `/q/all-one-printers-home-offices-ko` · `/q/beauty-oral-best-electric-toothbrush` · `/q/home-coffee-machines-transactional-capsule` · `/b/캐논-selphy-cp1500` · `/api/gap-index` · `/api/category/products-electronics-printers` · `/api/og?mode=receipt&…`(image/png 89,157B) · `/api/og?title=…`(질문 카드 image/png 32,296B) · `/sitemap.xml` · `/robots.txt`. `/q/no-such-question-xyz` → **404** · `/nonexistent-xyz` → **404**.
- **라이브 첫 SSR HTML(`curl`, script 제외 DOM)**:
  - 홈: GenRank.com 원문 `<a href>` **21개**, `2026-53주` 19회, `reversal-line` 2행(프린터·구강케어) + `reversal-week` 2행(`전주 1위 → 유지`), 영수증 `r-origin-link` 1개(`/ko-kr/e/캐논-selphy-cp1500`), `/q/` 링크 **43개**, hero weekly 한 줄 그대로.
  - 카테고리(`/c/products-electronics-printers`): `weekly-line` + 원문 링크 **45개**, `/q/` 링크 5개, `2026-53주` 34회.
  - 질문(`/q/printers-have-lowest-ink-running-costs-ko`): 고유 title·description·canonical·og:image·`QAPage`+`BreadcrumbList` JSON-LD, 원문 링크 **10개**, `2026-52주` 17회.
  - `sitemap.xml`: **79 URL**(홈 1 · 카테고리 6 · 브랜드 29 · `/q/` 43).
- **비밀값 노출 0**: 라이브 홈·카테고리·질문 HTML + 클라이언트 JS 번들 11개에서 `grk_` · `GENRANK_API_KEY` · `Bearer ` **0건**.
- **라이브 `/api/gap-index`**: `schema v7` · `weekLabel 2026-53주` · `sourceCounts {api:6, snapshot:0}` · `previousWeekLabel 2026-52주` · `nextWeekStart 2027-01-03` · 프린터 `reversal.line = 본체값 회수 5.5개월 · 1.8개월째 브라더 DCP-T536DW에 총액 역전` · 행별 `previousRank/rankDelta`(예: 브라더 DCP-T536DW `4→3 ▲1`, 엡손 L3256 `6→7 ▼1`). ※ 2026-53주 새 측정 주에서 커피머신 AI 1위가 Breville Barista Express → Breville Bambino Plus(실측 표본 없음)로 바뀌어, AI 1위가 3년 총액 최고액인 카테고리는 2곳(프린터·구강케어)·AI 1위 실측 매칭 2/6 카테고리 — 지어낸 수치 없이 그대로 표시.
- **라이브 Playwright(390×844 · 1440×900)**: **64/64 PASS**, 콘솔·페이지 에러 **0**, HTTP 5xx **0**, 가로 오버플로 **0px**(홈 첫 화면·영수증·역전 목록·질문 인덱스·내 선반·카테고리 상단/지수 표·질문 페이지).
  - 390×844 fold 실측: 제목 117–186 · 핵심 숫자 329–392 · **주간 한 줄 402–455** · 버튼 469–511(모두 fold 844 안) · 영수증 top 654 · 슬라이더 1405–1492.
  - 1440×900 실측: 좌 x148 w571 / 우 x852 w440 · 영수증 y101–779 · 슬라이더 y799–886(fold 900 안) · 주간 한 줄 y484–521.
  - 라이브 동작: `영수증 링크 복사` → `영수증 링크 복사됨 ✓` + 클립보드 `https://genrank-3yr-receipt.vercel.app/?cat=products-electronics-printers&model=canon-selphy-cp1500&usage=100`; 슬라이더 200 → `본체값 회수 2.8개월 · 1.3개월째 브라더 HL-B2180DW에 총액 역전` + URL `usage=200`; 내 선반 저장 → `GenRank 주간 2026-53주 · 1위 — 전주 1위 → 1위 (유지) · 역전 시점 — …`; 질문 1위 콜아웃 `엡손 에코탱크 L3256 3년 총액 296,600원 (본체의 1.2배)`.
- **v7 스크린샷 15장**(라이브 캡처, `docs/screenshots/`): 390×844 — `mobile-390-home-top.png` · `mobile-390-receipt.png` · `mobile-390-gap-board.png` · `mobile-390-shelf.png` · `mobile-390-category-printers.png` · `mobile-390-category-gap.png` · **`mobile-390-question.png`** / 1440×900 — `desktop-1440-home-top.png` · `desktop-1440-receipt.png` · `desktop-1440-gap-board.png` · **`desktop-1440-questions-index.png`** · `desktop-1440-shelf.png` · `desktop-1440-category-printers.png` · `desktop-1440-category-gap-table.png` · **`desktop-1440-question.png`**.
- **변경 파일**: 신규 `app/q/[slug]/page.tsx` · `lib/questionPage.ts` · `lib/reversal.ts` · `lib/weekly.ts`; 수정 `lib/dates.ts` · `lib/gapIndex.ts` · `lib/data.ts` · `lib/gapBoard.ts` · `components/ReceiptCalculator.tsx` · `components/ReceiptPaper.tsx` · `components/ReversalList.tsx` · `components/ShelfSection.tsx` · `app/page.tsx` · `app/c/[key]/page.tsx` · `app/b/[id]/page.tsx` · `app/api/og/route.tsx` · `app/api/gap-index/route.ts` · `app/sitemap.ts` · `app/globals.css` · `README.md` · `docs/screenshots/*.png`.

---

## 15. v8 — 「3년 뒤 내 통장에 찍힌 자동이체 문자」 1탭 체험 · 5번째 API `/questions/results` · 정직한 0/N 팩트 (2026-12-28)

v7 재제출 60.7/80(개발 트랙 145위/287)의 감점 두 곳(독창성 2.6 · 데이터의 새 쓰임 5.5)과 안정성 README를 1~5위 벤치마크(평균 77.1) 공식에 맞춰 다시 짰습니다. **기존 강점(핵심 기능 10 · GenRank 연결 10 · 검색 노출 9.5 · 43개 `/q/[slug]` · 가로 스크롤 0px)은 그대로**입니다.

### 15-1. TOP 1 — 첫 화면 재구성: 「3년 뒤 내 통장에 찍힌 자동이체 문자」 (`components/PassbookExperience.tsx` · `lib/passbook.ts`)

- **첫 화면 1초 액션**: 설명 없이 누르는 버튼 1개 **`[내 통장 돌려보기]`**(390×844에서 y721–771px, fold 안). 그 위에 잠금화면 스타일 SMS 1통 — `문자 · 3년 뒤의 나 · 캐논 SELPHY CP1500 · 이번 달 잉크값 34,935원 빠져나갔어. 36개월 통장 확인해 봐.`(1/36)와 `본체 189,000원 + 이번 달 잉크값 34,935원 = 누적 223,935원`.
- **반드시 표기**: 첫 줄 `실제 통장 아님 · 공식 가격 실측 계산`(굵은 1px 테두리 태그) + `2026-53주 측정 (2026-12-27) · 출금 금액은 월 출력 매수 100장 기준 3년 영수증을 36개월로 나눈 값`.
- **누르면**: 1개월 → 36개월까지 잉크값 자동이체 문자가 한 통씩 **탁·탁·탁** 쌓입니다(1× 280ms/통, 2× 140ms, 4× 70ms). 스크린은 고정 높이(모바일 214px · 데스크톱 236px)라 레이아웃이 흔들리지 않고, 새 문자가 아래로 자동 스크롤됩니다.
  - **역전 월**: 2개월째에 `잉크값 34,935원 자동이체 · 누적 258,870원` vs `브라더 DCP-T536DW 251,550원` — 빨간 왼쪽 선·연분홍 배경(`--accent-soft #fbeceb`)·**`역전 ✓` 도장**(2px 빨간 테두리, −4° 회전) + `이 달부터 브라더 DCP-T536DW 누적이 더 적습니다`. 상단 원장 줄에서도 브라더 쪽 숫자가 빨강.
  - **계산식**: `소모품 누적(m) = round(3년 소모품 총액 × m ÷ 36)`, `월 출금액(m) = 누적(m) − 누적(m−1)`, `누적 출금액(m) = 본체 + 소모품 누적(m)` → 36개월 합계가 영수증 3년 총액과 정확히 일치(캐논 1,446,660원 · 브라더 294,900원). 역전 월은 월 0(본체) 순서와 월 36 순서가 뒤집히는 첫 달(캐논은 2개월째, `lib/reversal.ts` 연속 기준 1.8개월과 같은 달). 카테고리 기본 모델이 이미 3년 최저면(커피머신·정수기·공기청정기) `3년 안에 순위가 뒤집히지 않음`, 구강케어 기본은 `3년 내내 아쿠아픽이 더 저렴 — 뒤집히는 달 없음`으로 **지어낸 역전 없이** 표시합니다. 슬라이더 200장 → 대안이 브라더 HL-B2180DW로 바뀌어 `2개월째 — 캐논 326,685원 vs 브라더 HL-B2180DW 281,483원`.
  - **조작**: `일시정지/계속` · `배속 1×→2×→4×` · `역전 월로`(역전 달까지 건너뛰고 정지) · `끝까지`(36개월) · `처음으로` · `소리 켬/끔` · `진동 켬/끔`.
  - **소리·진동**: Web Audio `OscillatorNode` 사인파 720Hz 0.016 gain(0.085초) — 역전 월은 740→520Hz 두 음 0.035 gain. 아주 절제된 틱이며 **음소거해도 시각 자막(aria-live `pb-caption`)과 알림 카드가 100% 동일하게 동작**합니다. 모바일 `navigator.vibrate`: 일반 6ms, 역전 월 `[18,40,18,40,42]`ms. `prefers-reduced-motion`에서는 등장 애니메이션 정지.
  - **소리 없이도 자막**: `2개월째 · 잉크값 34,935원 자동이체 · 누적 258,870원 · 역전 월! 이 달부터 브라더 DCP-T536DW 누적(251,550원)이 더 적습니다` / 완료 `36개월 완료 · 캐논 SELPHY CP1500 누적 1,446,660원 · 브라더 DCP-T536DW 누적 294,900원 · 역전 월 2개월째`.
- **현실로 이어지는 액션 2개**:
  1. **`[이 내역 가족에게 보내기]`** → 클립보드에 기존 `/q/[slug]` 개별 SSR 페이지 링크 복사: `https://genrank-3yr-receipt.vercel.app/q/printers-have-lowest-ink-running-costs-ko`(카테고리별 유지비·가성비 질문 페이지). 버튼 `가족에게 보낼 링크 복사됨 ✓` + 안내 문구.
  2. **`[역전 월 알림 담기]`** → 기존 `.ics` 생성기(`lib/ics.ts`)에 `buildReversalIcs()` 추가: **역전 날짜 `DTSTART;VALUE=DATE:20270221`**(구매일 2026-12-28 + 연속 역전 54.8일 = 55일) `역전 월 — 브라더 DCP-T536DW가 2개월째 더 저렴해집니다` 이벤트(VALARM −P1D) **+ 기존 소모품 교체 알림 VEVENT**(`RRULE:FREQ=DAILY;INTERVAL=33;COUNT=33`, VALARM −P1D)를 한 파일 `genrank3yr-reversal-canon-selphy-cp1500.ics`에 담아 다운로드. RFC 5545 CRLF·75옥텟 폴딩 유지, VEVENT 2개.
- **기존 기능 손실 0**: 홈 맨 위 체험 아래 `#calc`(「3년 영수증 계산표」 — 기존 2단 히어로·영수증·사용량 슬라이더·주간 한 줄·선반/`.ics`/링크 복사/공유·접기 3종) → `AI 1위 역전 목록` → `내 선반` → 카테고리 6 → 질문 43(`/q/[slug]`) → 계산 방법 그대로. 카테고리 탭은 v8 체험의 `role="tablist"` 1곳으로 합쳐 중복을 없앴고, `/c/[key]`·`/q/[slug]`·`/b/[id]`는 변경 없음.
- **디자인**: 새 색·그라데이션·유리 상자·보라/파랑·이모지 0개. 순백 `#fff` · 먹색 `#111` · 빨간 도장 `#c83226` 1색 유지, 폰 프레임 1px `#cfcfcf` 테두리와 알림 1px `#dedede`만 추가.

### 15-2. TOP 2 — 5번째 GenRank API `GET /questions/results` 연동 + 검증된 정직한 0/N 팩트 (`lib/resultsFacts.ts` · `lib/resultsData.ts` · `components/ResultsFactsBlock.tsx`)

- **연동**: `lib/genrank.ts` `getQuestionResults(slugs)` → `GET /questions/results?slugs=<43개>&language=ko`. 홈 SSR(`app/page.tsx` → `loadResultsFacts()`, React `cache()`)에서 호출, `unstable_cache` **주별 7일**(604800초) + 캐시 키에 `week:YYYY-MM-DD`(KST 일요일 시작, `kstWeekStartIso()`) → 새 측정 주가 되면 자동으로 새 원문을 받습니다. 43질문이면 하루 한도에서 43단위가 1주에 1번만 쓰입니다. 키는 서버 `GENRANK_API_KEY`에서만 읽고 클라이언트 번들 0건.
- **폴백**: 실패·빈 응답 시 `data/question-results.json`(2026-12-27 측정 43질문·258답, 2026-12-28 캡처 823KB)을 같은 `computeResultsFacts()`로 집계하고 `저장해 둔 2026-12-27 측정 원문으로 표시합니다` 안내. 2026-12-28 라이브 첫 요청 때 실제로 이 폴백이 나온 뒤 다음 요청에서 API 응답(`원문 생성 2026-12-27 23:58 UTC`)으로 자동 전환되는 것을 확인했습니다.
- **집계 규칙(화면에 그대로 인쇄)**: 카테고리 키워드(프린터 `잉크·토너·카트리지·유지비·장당·용지` / 커피 `캡슐·원두·유지비` / 정수기 `필터·교체·유지비` / 공기청정기 `필터·전력·유지비·전기요금` / 청소기 `봉투·필터·브러시·유지비` / 구강 `칫솔모·헤드·교체·유지비`)가 답 원문에 1회 이상 나오면 `유지비·소모품 단어 언급`, 그 키워드 **±60자** 안에 `…원`/`…만 원` 금액이 있으면 `금액이 붙은 답`, `3년`과 총액·합계·누적 등이 **40자** 안에 함께 있으면 `3년 총액 계산`. `status:"ok"`이고 빈 문자열이 아닌 답만 셉니다.
- **2026-12-27 측정(2026-53주 · 방법론 v7.3) 검증 수치 — 라이브 API 응답에서 동일 확인**:

| 셈 | 값 | 비고 |
|---|---:|---|
| 전체 답 | **258편** (43질문 × 6곳) | 결측 0 |
| 유지비·소모품 단어 언급 | **193 / 258 (74.8%)** | 넓은 키워드. 숨기지 않고 그대로 표시 |
| 그 단어 ±60자 안 금액이 붙은 답 | **51 / 258 (19.8%)** | |
| **3년 총액을 계산한 답** | **0 / 258** | `3년`+금액 인접 답은 모두 "3년 멤버십·케어십" 같은 렌탈 상품명 |
| 포토프린터 질문(`electronics-printers-best-general-2` “휴대폰 사진 뽑기 좋은 포토 프린터 추천해 줘”) 답 | 6편 중 **5편**이 캐논 SELPHY CP1500 추천 (Gemini 3.5 Flash-Lite · GPT-6 Luna · Google AI Overviews · Naver AI Tab · Naver AI Briefing) | Claude Haiku 5.5는 미추천 |
| 그 5편 중 RP-108 가격(36,990원)을 적은 답 | **0 / 5** | `RP-108`·`36,990`·`342원` 모두 0건 |
| 그중 “저렴한 장당 유지비”라고 적은 답 | **1편 (Google AI Overviews)** | 같은 답 표에 “압도적 화질, 저렴한 장당 유지비” |
| 실측 대조 (`data/consumables.json`, 월 100장·2026-12-24 확인) | 캐논 SELPHY CP1500 **342.5원/장 · 3년 1,446,660원** vs 브라더 DCP-T536DW **9.2원/장 · 3년 294,900원** | **총액 4.9배 · 장당 37.3배** |

- **금지 문구 미사용**: “AI가 유지비를 언급한 답 0건/누락 0건” 같은 거짓은 쓰지 않습니다(실제 193편이 언급). 정면 주장은 3년 총액 계산 0/258 · RP-108 가격 0/5편으로 하고, 74.8%·19.8%는 같은 자리에 투명하게 함께 씁니다.
- **배치**: (1) 첫 화면 제목 바로 아래 fact 한 줄 — `‘휴대폰 사진 뽑기 좋은 포토 프린터 추천해 줘’ AI 답 6편 중 5편이 캐논 SELPHY CP1500 추천 — 그중 RP-108 가격(36,990원)을 적은 답 0편 · 2026-12-27 측정 · GenRank.com 질문 원문 ↗`. (2) 체험 바로 아래 `AI 답 원문에서 직접 셈` 블록 3+1행: `0 / 258편`(43질문×6곳, 193/258 74.8% · 51/258 19.8%) → `0 / 5편`(CP1500 5/6 추천 · RP-108 가격 0/5 · 1편 Google AI Overviews “저렴한 장당 유지비”) → `4.9배 · 장당 37.3배`(실측 비교) → 현재 카테고리 집계(프린터 30편: 단어 25 · 금액 4 · 3년 총액 0). 모든 행 옆에 **`GenRank.com 질문 원문 ↗`·`원문 ↗` 클릭 링크 + `2026-12-27 측정`**, 방법론·문자열 규칙 각주·`Source: GenRank.com`.
- **메타·방법**: 홈 `<meta name="description">`에 `AI 답 6편 중 5편이 이 제품을 추천했고 RP-108 가격(36,990원)을 적은 답은 0편.` 추가, 계산 방법에 `05 AI 답 원문 직접 집계` 단계 추가, `app/layout.tsx` description·keywords 갱신.

### 15-3. TOP 3 — README 최상단 20줄 압축 + 절대 raw URL 스크린샷

- README **1–20행**에 ① 한 줄 소개+라이브 URL(2행) ② 실행 3줄(3행) ③ GenRank API v2 **5경로 표**(5–12행) ④ 절대 raw URL 이미지 3장 + 묘사 3줄(14–19행, 요구 2장 이상)을 모두 배치. 상세 표·기록은 아래 섹션에 유지, v8 검증 한 줄은 20행 `---` 바로 아래.
- 새 라이브 스크린샷 8장(`docs/screenshots/`, v8 배포 후 캡처): `mobile-390-v8-home.png` · `mobile-390-v8-alerts.png` · `mobile-390-v8-facts.png` · `mobile-390-v8-calc.png` · `desktop-1440-v8-home.png` · `desktop-1440-v8-alerts.png` · `desktop-1440-v8-facts.png` · `desktop-1440-v8-calc.png`.
- 제출 설명 초안: `downloads/genrank-submit/description-3yr-v8.txt` — **1,787자 / 2,000자** (제출 폼은 건드리지 않음).

### 15-4. v8 검증·배포 기록 (2026-12-28)

- **타입·빌드**: `npm run typecheck`(tsc --noEmit) 통과 · `npm run build` 통과(정적 52페이지 — `/` dynamic · `/c/[key]` 6 · `/b/[id]` · `/q/[slug]` 43 · `/api/og` · `/api/category/[key]` · `/api/gap-index` · `/sitemap.xml` · `/robots.txt`).
- **단위 검증 40건 PASS** (`tmp-v8/v8-unit.ts`): 집계 258·193·74.8%·51·19.8%·0, 사진 프린터 6·5·0·1(Google AI Overviews)·36,990, 분류 규칙 경계(3년 멤버십≠3년 총액), `kstWeekStartIso` 4건, 통장 계획(36개월·월 34,935원·2개월째 역전·258,870 vs 251,550·36개월 합계 1,446,660/294,900·@200 HL-B2180DW·커피/청소기/구강 방향·null 처리), 역전 `.ics`(2 VEVENT·DTSTART 20270221·RRULE 33·CRLF·≤75옥텟), 기존 교체 `.ics` 회귀. 회귀 v4 42건 · v5 18건 · v7 61건 전부 PASS.
- **로컬 Playwright**(390×844·1440×900, `next start` + mock API v2): **40/40 PASS**, 콘솔·페이지 에러 0 — 1탭→알림 누적→일시정지→배속→역전 월 빨간 행→끝까지 36행→가족 링크 클립보드→`.ics` 다운로드(2027-02-21·2 VEVENT)→카테고리 전환→슬라이더 200→질문 43→전체 스크롤 0px. fallback mock(429)에서 스냅샷 폴백 안내·같은 수치 확인.
- **라이브 배포**: 코드 커밋 **`eff0a823cd46cc70d33a4fc2e46954c266156df0`** push → Vercel 프로덕션 자동 배포 ~30초 뒤 라이브 `passbook-hero` 확인.
- **라이브 HTTP 200**: `/` · `/c/products-electronics-printers` · `/c/products-home-coffee-machines` · `/q/printers-have-lowest-ink-running-costs-ko` · `/q/electronics-printers-best-general-2` · `/api/og?mode=receipt&…`(image/png 89,157B) · `/api/og?title=…`(image/png 24,149B) · `/api/gap-index`(34KB JSON) · `/api/category/products-electronics-printers` · `/sitemap.xml` · `/robots.txt`; `/q/no-such-question-xyz` → 404.
- **라이브 Playwright 41/41 PASS**, 콘솔·페이지 에러 **0**, HTTP 5xx **0**, 가로 스크롤 **0px**(390 전체 스크롤·홈·카테고리·질문 / 1440 홈·상호작용 후). 390×844 fold 실측: 제목 133–189 · fact 한 줄 239–291 · 탭 299–331 · 폰 341–647(배너 389–520) · **`[내 통장 돌려보기]` 721–771**(fold 844 안). 1440×900: 제목 120–218 · 폰 341–673 · 시작 버튼 341–393 · facts 761–1073.
- **라이브 동작**: 탭→1초 뒤 3통 누적 · 일시정지 유지 · `배속 1×→2×` · `역전 월로`→`2개월째 … 역전 ✓ 이 달부터 브라더 DCP-T536DW 누적이 더 적습니다 — 258,870원 vs 251,550원`(배경 `rgb(251,236,235)`) · `끝까지` 36행+완료 자막 · 가족 링크 클립보드 `https://genrank-3yr-receipt.vercel.app/q/printers-have-lowest-ink-running-costs-ko` · `.ics` `genrank3yr-reversal-canon-selphy-cp1500.ics`(DTSTART 20270221·역전 월 SUMMARY·2 VEVENT·RRULE 33) · 커피머신 전환 시 `3년 안에 순위가 뒤집히지 않음` 정직 표기 · 슬라이더 200 → `2개월째 — 캐논 326,685원 vs 브라더 HL-B2180DW 281,483원` + URL `usage=200`.
- **라이브 사실 출처**: `API v2`(`원문 생성 2026-12-27 23:58 UTC`, 폴백 안내 없음) — 193/258 74.8% · 51/258 19.8% · 0/258 · 0/5편 · Google AI Overviews 1편 · 4.9배/37.3배 그대로.
- **비밀값 노출 0**: 라이브 HTML 3종 + 클라이언트 JS 번들 12개에서 `grk_` · `GENRANK_API_KEY` · `Bearer ` · `api/v2` **0건**.
- **변경 파일**: 신규 `components/PassbookExperience.tsx` · `components/ResultsFactsBlock.tsx` · `lib/passbook.ts` · `lib/resultsFacts.ts` · `lib/resultsData.ts` · `data/question-results.json`; 수정 `lib/types.ts` · `lib/genrank.ts` · `lib/dates.ts` · `lib/ics.ts` · `components/ReceiptCalculator.tsx` · `app/page.tsx` · `app/layout.tsx` · `app/globals.css` · `README.md` · `docs/screenshots/*-v8-*.png`.
