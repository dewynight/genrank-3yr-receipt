import Link from 'next/link';

import { CATEGORY_CONFIGS } from '@/lib/categories';
import { PRICE_BASIS_LABEL } from '@/lib/copy';
import { CONSUMABLES } from '@/lib/consumables';
import { SNAPSHOT } from '@/lib/snapshot';
import { GENRANK_ATTRIBUTION, GENRANK_METHODOLOGY_URL, GENRANK_SITE_URL } from '@/lib/urls';

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="site-footer-inner">
        <div className="footer-brand">
          <div className="footer-title">3년 진짜 영수증</div>
          <p className="footer-desc">
            본체 가격만 보면 놓치는 3년 소모품 비용을 공식몰 공개 가격과 제조사 권장 교체 주기로 계산합니다. AI 추천 순위는{' '}
            <a href={GENRANK_SITE_URL} target="_blank" rel="noopener noreferrer">
              GenRank.com
            </a>{' '}
            한국 인덱스({SNAPSHOT.edition.week}주 · {SNAPSHOT.edition.weekStart} 에디션 · v{SNAPSHOT.edition.methodologyVersion})
            기준입니다.
          </p>
        </div>
        <div className="footer-cols">
          <div className="footer-col">
            <div className="footer-col-title">카테고리</div>
            <ul>
              {CATEGORY_CONFIGS.map((c) => (
                <li key={c.key}>
                  <Link href={`/c/${c.key}`}>{c.fullLabel}</Link>
                </li>
              ))}
            </ul>
          </div>
          <div className="footer-col">
            <div className="footer-col-title">자료와 기준</div>
            <ul>
              <li>
                <a href={GENRANK_METHODOLOGY_URL} target="_blank" rel="noopener noreferrer">
                  GenRank 방법론 <span aria-hidden="true">↗</span>
                </a>
              </li>
              <li>
                <a href="https://www.genrank.com/api/v2/docs.md" target="_blank" rel="noopener noreferrer">
                  GenRank API v2 문서 <span aria-hidden="true">↗</span>
                </a>
              </li>
              <li>
                <Link href="/#method">계산 가정과 면책</Link>
              </li>
            </ul>
          </div>
        </div>
      </div>
      <div className="footer-legal">
        <p>
          가격은 {PRICE_BASIS_LABEL} 기준이며 쿠폰·카드 할인·배송비는 제외했습니다. 소모품 교체 주기와 사용량은 표준 가정으로,
          실제 구매가·사용 습관에 따라 달라집니다. AI 추천 순위(GenRank.com)는 품질이나 판매 순위가 아닙니다.
        </p>
        <p className="footer-source">
          {GENRANK_ATTRIBUTION} · 가격 수집일 {CONSUMABLES.generatedAt}
          {CONSUMABLES.placeholder ? ' · 현재 가격은 예시(검증 대기) 데이터입니다' : ''}
        </p>
      </div>
    </footer>
  );
}
