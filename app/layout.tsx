import type { Metadata, Viewport } from 'next';

import './globals.css';
import { SiteFooter } from '@/components/SiteFooter';
import { SiteHeader } from '@/components/SiteHeader';
import { siteOrigin } from '@/lib/site';

export const metadata: Metadata = {
  metadataBase: new URL(siteOrigin()),
  title: {
    default: '3년 진짜 영수증 — 본체만 보고 샀을 때, 3년 뒤 영수증은 다르다',
    template: '%s | 3년 진짜 영수증',
  },
  description:
    'GenRank 카테고리 종합 1위와 유지비 질문 1위가 6개 중 5개 카테고리에서 다릅니다. 프린터·커피머신·정수기·공기청정기·청소기·전동칫솔의 본체값에 잉크·캡슐·필터·칫솔모를 3년치로 붙인 열전사 영수증, 내 가전 선반, .ics 교체 알림, 손익분기 역전일(BEP), 주간 AI 괴리 지수. Source: GenRank.com',
  applicationName: '3년 진짜 영수증',
  authors: [{ name: '3년 진짜 영수증' }],
  keywords: [
    '3년 진짜 영수증',
    '소모품 비용',
    '3년 총비용',
    'TCO',
    'GenRank',
    'AI 추천',
    '프린터 유지비',
    '커피머신 캡슐값',
    '정수기 필터',
    '공기청정기 필터',
    '전동칫솔 칫솔모',
    '손익분기 역전일',
    'AI 괴리 지수',
    '소모품 교체 알림',
    '내 가전 선반',
  ],
  openGraph: {
    type: 'website',
    locale: 'ko_KR',
    siteName: '3년 진짜 영수증',
    url: '/',
    title: '3년 진짜 영수증 — 본체만 보고 샀을 때, 3년 뒤 영수증은 다르다',
    description:
      'GenRank 카테고리 종합 1위(전체 질문 합산)와 유지비 질문 1위가 6개 중 5개 카테고리에서 다릅니다. 본체값 + 소모품 × 3년을 공개 판매처 가격으로 계산합니다. Source: GenRank.com',
    images: [
      {
        url: '/api/og',
        width: 1200,
        height: 630,
        alt: '3년 진짜 영수증 — 본체만 보고 샀을 때, 3년 뒤 영수증은 다르다',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: '3년 진짜 영수증 — 본체만 보고 샀을 때, 3년 뒤 영수증은 다르다',
    description: '본체값 + 잉크·캡슐·필터·칫솔모 × 3년 = 3년 진짜 영수증. Source: GenRank.com',
    images: ['/api/og'],
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#ffffff',
  colorScheme: 'light',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>
        <SiteHeader />
        <main id="main">{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}
