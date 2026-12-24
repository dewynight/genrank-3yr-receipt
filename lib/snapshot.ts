import snapshotJson from '@/data/genrank-snapshot.json';

import type { SnapshotCategory, SnapshotFile, SnapshotQuestion, SnapshotRanking } from './types';

/**
 * Public GenRank.com category pages read on 2026-12-24 (2026-52 week, 2026-12-20 edition, v7.2).
 * Used as the static base layer: the runtime tries the GenRank API v2 first and falls back to
 * this snapshot (same week, same edition) whenever the API is rate-limited or unavailable.
 */
export const SNAPSHOT = snapshotJson as unknown as SnapshotFile;

export function getSnapshotCategory(key: string): SnapshotCategory | null {
  return SNAPSHOT.categories.find((c) => c.key === key) ?? null;
}

export function getSnapshotQuestion(key: string, slug: string): SnapshotQuestion | null {
  const cat = getSnapshotCategory(key);
  if (!cat) return null;
  return cat.questions.find((q) => q.slug === slug) ?? null;
}

export interface SnapshotBrandLocation {
  category: SnapshotCategory;
  ranking: SnapshotRanking;
}

export function findSnapshotBrand(slug: string): SnapshotBrandLocation | null {
  for (const category of SNAPSHOT.categories) {
    const ranking = category.rankings.find((r) => r.slug === slug);
    if (ranking) return { category, ranking };
  }
  return null;
}

/** All snapshot rankings (top 20–30 per category) that can back a /b/[slug] page. */
export function allSnapshotBrandSlugs(): string[] {
  const slugs = new Set<string>();
  for (const category of SNAPSHOT.categories) {
    for (const ranking of category.rankings) slugs.add(ranking.slug);
  }
  return Array.from(slugs);
}
