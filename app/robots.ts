import type { MetadataRoute } from 'next';

import { siteOrigin } from '@/lib/site';

export const dynamic = 'force-dynamic';

export default function robots(): MetadataRoute.Robots {
  const base = siteOrigin();
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/api/category/'] }],
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
