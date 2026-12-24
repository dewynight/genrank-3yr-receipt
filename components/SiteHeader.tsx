import Link from 'next/link';

import { ShelfBadge } from '@/components/ShelfBadge';

export function SiteHeader() {
  return (
    <header className="site-header">
      <div className="site-header-inner">
        <Link href="/" className="brand" aria-label="3년 진짜 영수증 홈">
          <span className="brand-mark" aria-hidden="true">
            <svg width="26" height="26" viewBox="0 0 26 26" fill="none" aria-hidden="true">
              <rect x="4" y="2" width="18" height="22" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
              <path d="M8 7h10M8 11h10M8 15h6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              <path d="M4 20l2.25 1.5L8.5 20l2.25 1.5L13 20l2.25 1.5L17.5 20l2.25 1.5L22 20" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
            </svg>
          </span>
          <span className="brand-copy">
            <span className="brand-name">3년 진짜 영수증</span>
            <span className="brand-sub">AI 추천 × 소모품 3년 총비용</span>
          </span>
        </Link>
        <nav className="site-nav" aria-label="주요 메뉴">
          <Link href="/#categories">카테고리</Link>
          <Link href="/#method">계산 방법</Link>
          <ShelfBadge />
          <a href="https://www.genrank.com/ko-kr/c/products-electronics-printers" target="_blank" rel="noopener noreferrer">
            GenRank.com <span aria-hidden="true">↗</span>
          </a>
        </nav>
      </div>
    </header>
  );
}
