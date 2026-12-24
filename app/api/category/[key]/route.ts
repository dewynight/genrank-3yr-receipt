import { NextResponse } from 'next/server';

import { getCategoryConfig } from '@/lib/categories';
import { getCategoryView } from '@/lib/data';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(_request: Request, context: { params: Promise<{ key: string }> }) {
  const { key } = await context.params;
  if (!getCategoryConfig(key)) {
    return NextResponse.json(
      { error: 'unknown_category' },
      { status: 404, headers: { 'Cache-Control': 'no-store' } },
    );
  }
  const view = await getCategoryView(key);
  if (!view) {
    return NextResponse.json({ error: 'not_found' }, { status: 404, headers: { 'Cache-Control': 'no-store' } });
  }
  return NextResponse.json(
    { view },
    {
      headers: {
        'Cache-Control': 'public, max-age=0, s-maxage=3600, stale-while-revalidate=600',
        'X-Data-Source': 'GenRank.com',
      },
    },
  );
}
