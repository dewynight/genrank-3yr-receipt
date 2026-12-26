/**
 * 주간 순위 변동 (weekly rank movement) — makes the weekly rhythm of GenRank.com visible.
 *
 * Only numbers the GenRank.com API actually returns are used:
 *   · rankings[].previous_rank  — rank in the previous kept edition (null when new or not comparable)
 *   · week_start / previous_week — the Sunday (KST) that starts each GenRank edition
 * When the data came from the public-page snapshot (no previous_rank), the line says
 * "첫 측정 기준선 / 전주 비교 자료 없음" instead of inventing a change.
 */
import { addDays, editionWeekLabel, shortDate } from './dates';

export interface WeeklyRankRow {
  slug: string;
  name: string;
  rank: number;
  previousRank?: number | null;
}

export interface WeeklyMovement {
  slug: string;
  name: string;
  rank: number;
  previousRank: number | null;
  /** previousRank − rank. Positive = moved up (▲), negative = moved down (▼), 0 = unchanged, null = no comparison. */
  delta: number | null;
}

export interface WeeklySummary {
  weekLabel: string;
  weekStart: string | null;
  previousWeekLabel: string | null;
  nextWeekStart: string | null;
  nextWeekLabel: string | null;
  source: 'api' | 'snapshot';
  compared: boolean;
  top: WeeklyMovement | null;
  matched: WeeklyMovement[];
  matchedCount: number;
  changedCount: number;
  movers: WeeklyMovement[];
  /** One quiet line for the first screen. */
  headline: string;
}

export function rankDelta(previousRank: number | null | undefined, rank: number): number | null {
  if (previousRank === null || previousRank === undefined || !Number.isFinite(previousRank)) return null;
  return previousRank - rank;
}

export function deltaArrow(delta: number | null): string {
  if (delta === null) return '첫 측정';
  if (delta === 0) return '유지';
  return delta > 0 ? `▲${delta}` : `▼${Math.abs(delta)}`;
}

/** "전주 4위 → 3위 ▲1" / "전주 1위 → 1위 (유지)" / "첫 측정 기준선(비교 주차 없음)". */
export function movementLabel(previousRank: number | null | undefined, rank: number): string {
  if (previousRank === null || previousRank === undefined || !Number.isFinite(previousRank)) {
    return '첫 측정 기준선(전주 비교 주차 없음)';
  }
  const delta = rankDelta(previousRank, rank);
  if (delta === 0) return `전주 ${previousRank}위 → ${rank}위 (유지)`;
  if (delta === null) return '첫 측정 기준선(전주 비교 주차 없음)';
  return `전주 ${previousRank}위 → ${rank}위 ${delta > 0 ? `▲${delta}` : `▼${Math.abs(delta)}`}`;
}

function toMovement(row: WeeklyRankRow): WeeklyMovement {
  const previousRank = row.previousRank ?? null;
  return { slug: row.slug, name: row.name, rank: row.rank, previousRank, delta: rankDelta(previousRank, row.rank) };
}

export interface SummarizeWeeklyInput {
  rankings: WeeklyRankRow[];
  weekLabel: string;
  weekStart: string | null;
  previousWeekLabel?: string | null;
  source: 'api' | 'snapshot';
  /** Slugs of the curated (실측) models in the category, used for the "실측 N곳 중 M곳 변동" count. */
  matchedSlugs: string[];
}

export function summarizeWeekly(input: SummarizeWeeklyInput): WeeklySummary {
  const rankings = (input.rankings ?? []).filter((r) => r && typeof r.rank === 'number');
  const compared = rankings.some((r) => r.previousRank !== null && r.previousRank !== undefined);
  const topRow = rankings.find((r) => r.rank === 1) ?? null;
  const matchedSet = new Set(input.matchedSlugs ?? []);
  const matched = rankings.filter((r) => matchedSet.has(r.slug)).map(toMovement);
  const movers = matched
    .filter((m) => m.delta !== null && m.delta !== 0)
    .slice()
    .sort((a, b) => Math.abs(b.delta ?? 0) - Math.abs(a.delta ?? 0) || a.rank - b.rank);
  const nextWeekStart = input.weekStart ? addDays(input.weekStart, 7) : null;
  const nextWeekLabel = nextWeekStart ? editionWeekLabel(nextWeekStart) : null;

  const parts: string[] = [`${input.weekLabel} 측정`];
  if (!rankings.length) {
    parts.length = 0;
  } else if (compared) {
    const prevLabel = input.previousWeekLabel ?? '지난 에디션';
    parts.push(`전주(${prevLabel}) 대비`);
    if (topRow) {
      const top = toMovement(topRow);
      if (top.delta === null) parts.push(`AI 1위 ${top.name} 첫 비교`);
      else if (top.delta === 0) parts.push(`AI 1위 ${top.name} 유지`);
      else parts.push(`AI 1위 ${top.name} ${deltaArrow(top.delta)}`);
    }
    if (matched.length > 0) {
      const changeText =
        movers.length > 0
          ? `${movers.slice(0, 2).map((m) => `${shortModelName(m.name)} ${deltaArrow(m.delta)}`).join(' · ')}${movers.length > 2 ? ` 외 ${movers.length - 2}곳` : ''}`
          : '변동 없음';
      parts.push(`실측 ${matched.length}곳 중 ${movers.length}곳 순위 변동 (${changeText})`);
    }
  } else {
    parts.push(input.source === 'snapshot' ? '공개 페이지 스냅샷(전주 비교 자료 없음 · 첫 측정 기준선)' : '첫 측정 기준선(전주 비교 자료 없음)');
  }
  if (rankings.length && nextWeekStart) parts.push(`다음 측정 ${shortDate(nextWeekStart)}`);

  return {
    weekLabel: input.weekLabel,
    weekStart: input.weekStart,
    previousWeekLabel: input.previousWeekLabel ?? null,
    nextWeekStart,
    nextWeekLabel,
    source: input.source,
    compared,
    top: topRow ? toMovement(topRow) : null,
    matched,
    matchedCount: matched.length,
    changedCount: movers.length,
    movers,
    headline: parts.join(' · '),
  };
}

/** Keep one-line movers readable: drop a trailing "(…)" qualifier, cap at 26 chars. */
function shortModelName(name: string): string {
  const cut = name.replace(/\s*\([^)]*\)\s*$/, '').trim();
  const text = cut.length > 0 ? cut : name;
  return text.length > 26 ? `${text.slice(0, 25)}…` : text;
}
