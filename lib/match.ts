import type { ConsumableModel } from './types';

/** Lowercase, strip spaces and punctuation so "LG 퓨리케어 360° 플러스" == "LG퓨리케어360플러스". */
export function normalizeName(value: string): string {
  return value
    .toLowerCase()
    .replace(/[\s()[\]{}·.,/\\\-+°_'"]/g, '')
    .replace(/시리즈/g, '')
    .trim();
}

function tokens(value: string): string[] {
  return value
    .toLowerCase()
    .split(/[\s()[\]{}·.,/\\\-+°_'"]+/)
    .filter((t) => t.length >= 2);
}

export interface RankableName {
  slug: string;
  name: string;
}

/**
 * Finds the GenRank ranking row that corresponds to a curated TCO model.
 * Order: explicit genrankSlug → exact name → containment → brand equality → token overlap.
 */
export function findRankingForModel<T extends RankableName>(model: ConsumableModel, rankings: T[]): T | null {
  if (model.genrankSlug) {
    const bySlug = rankings.find((r) => r.slug === model.genrankSlug);
    if (bySlug) return bySlug;
  }
  const modelName = normalizeName(model.genrankName ?? model.name);
  if (modelName) {
    const exact = rankings.find((r) => normalizeName(r.name) === modelName);
    if (exact) return exact;
    const contained = rankings.find((r) => {
      const rn = normalizeName(r.name);
      if (rn.length < 3 || modelName.length < 3) return false;
      return rn.includes(modelName) || modelName.includes(rn);
    });
    if (contained) return contained;
  }
  // Brand-level fallback only when the ranking row IS the brand entity (e.g. "LG전자").
  // Substring matching used to attach an unrelated product whose name merely contained the
  // brand (e.g. "Philips Daily Collection HD7461/20" for a Philips 1000 series coffee machine).
  const brandNorm = normalizeName(model.brand);
  if (brandNorm.length >= 3) {
    const byBrand = rankings.find((r) => normalizeName(r.name) === brandNorm);
    if (byBrand) return byBrand;
  }
  const modelTokens = tokens(model.genrankName ?? model.name);
  if (modelTokens.length >= 2) {
    let best: { row: T; score: number } | null = null;
    for (const row of rankings) {
      const rowTokens = new Set(tokens(row.name));
      const overlap = modelTokens.filter((t) => rowTokens.has(t)).length;
      if (overlap >= 2 && (!best || overlap > best.score)) best = { row, score: overlap };
    }
    if (best) return best.row;
  }
  return null;
}

export function sameName(a: string, b: string): boolean {
  return normalizeName(a) === normalizeName(b);
}

/**
 * When the ranking row is a brand/series entity whose name is not part of the model name
 * (e.g. ranking "LG전자" vs model "LG 퓨리케어 정수기 WU823AS"), return the ranking name so the
 * UI can say "GenRank 4위 · LG전자" instead of implying the model itself is ranked 4th.
 */
export function rankEntityNote(rankingName: string, modelName: string): string | null {
  const a = normalizeName(rankingName);
  const b = normalizeName(modelName);
  if (!a || !b) return null;
  if (a === b) return null;
  if (b.includes(a)) {
    // A short single-word ranking name that sits inside the model name (e.g. "브리타" in
    // "브리타 마렐라 쿨 2.4L") is a brand-level entity, not the model itself. Say so explicitly
    // instead of letting the rank read as if it belonged to the model.
    const singleWord = !/\s/.test(rankingName.trim());
    if (singleWord && a.length <= 6) return `${rankingName} 브랜드`;
    return null;
  }
  return rankingName;
}
