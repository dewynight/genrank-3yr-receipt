import type { MetadataRoute } from 'next';

import { CATEGORY_CONFIGS } from '@/lib/categories';
import { sitemapBrandSlugs } from '@/lib/data';
import { listQuestionSlugs } from '@/lib/questionPage';
import { siteOrigin } from '@/lib/site';

export const dynamic = 'force-dynamic';

export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteOrigin();
  const lastModified = new Date('2026-12-27T00:00:00+09:00');

  const entries: MetadataRoute.Sitemap = [
    { url: `${base}/`, lastModified, changeFrequency: 'daily', priority: 1 },
    ...CATEGORY_CONFIGS.map((cat) => ({
      url: `${base}/c/${cat.key}`,
      lastModified,
      changeFrequency: 'weekly' as const,
      priority: 0.8,
    })),
  ];

  for (const slug of sitemapBrandSlugs()) {
    entries.push({
      url: `${base}/b/${encodeURIComponent(slug)}`,
      lastModified,
      changeFrequency: 'weekly' as const,
      priority: 0.6,
    });
  }

  // v7 — every GenRank question of the 2026-52주 snapshot gets its own static SSR page (/q/[slug]).
  for (const slug of listQuestionSlugs()) {
    entries.push({
      url: `${base}/q/${encodeURIComponent(slug)}`,
      lastModified,
      changeFrequency: 'weekly' as const,
      priority: 0.7,
    });
  }

  return entries;
}
