'use client';

import Link from 'next/link';
import { useEffect } from 'react';

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error('[3yr-receipt] page error', error?.digest ?? '');
  }, [error]);

  return (
    <div className="center-page">
      <p className="page-kicker">ERROR · 영수증을 다시 찍지 못했습니다</p>
      <h1>영수증을 불러오지 못했습니다</h1>
      <p>
        GenRank.com 응답이나 가격 데이터를 정리하는 중 문제가 생겼습니다. 잠시 후 다시 시도해 주세요. 문제가 계속되면 홈에서
        다른 카테고리를 확인해 주세요.
      </p>
      <div className="center-actions">
        <button type="button" className="btn-ink btn-sm" onClick={() => reset()}>
          다시 시도
        </button>
        <Link href="/" className="btn-paper btn-sm">
          홈으로 가기
        </Link>
      </div>
    </div>
  );
}
