'use client';

import Link from 'next/link';

import { useShelf } from '@/components/useShelf';

export function ShelfBadge() {
  const { items, ready } = useShelf();
  const count = items?.length ?? 0;
  return (
    <Link href="/#shelf" className="nav-shelf">
      내 선반
      {ready && count > 0 ? (
        <span className="nav-shelf-count" aria-label={`저장한 가전 ${count}개`}>
          {count}
        </span>
      ) : null}
    </Link>
  );
}
