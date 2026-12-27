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
    '결제 전날 밤, 3년 뒤 내 통장에 찍힌 소모품 자동이체 문자를 먼저 받아 봅니다. GenRank.com AI 추천 순위와 공식몰 실측 가격으로 3년 총액을 계산하고, AI 답 원문에서 직접 센 사실(43질문 258편 중 3년 총액을 계산한 답 0편 · 캐논 SELPHY CP1500 추천 5/6편 중 RP-108 가격 적은 답 0편)을 보여 줍니다. 프린터·커피머신·정수기·공기청정기·청소기·전동칫솔. Source: GenRank.com',
  applicationName: '3년 진짜 영수증',
  authors: [{ name: '3년 진짜 영수증' }],
  keywords: [
    '3년 진짜 영수증',
    '자동이체 문자',
    '3년 뒤 내 통장',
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
    title: '3년 진짜 영수증 — 3년 뒤 내 통장에 찍힌 자동이체 문자',
    description:
      '결제 전날 밤, 3년 뒤 통장에 찍힐 소모품 자동이체 문자를 먼저 받아 봅니다. GenRank.com AI 추천 순위 × 공식몰 실측 3년 총액. Source: GenRank.com',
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
