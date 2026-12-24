import 'server-only';

import type {
  CategoryQuestionsResponse,
  CategoryRankingsResponse,
  EntityOverviewResponse,
  Language,
  QuestionHistoryResponse,
} from './types';

/**
 * Server-only client for the GenRank.com API v2.
 *
 * - The key is read from process.env.GENRANK_API_KEY on the server only. Nothing here may be
 *   imported from a Client Component; the token never reaches the browser bundle.
 * - Responses are cached in Next's Data Cache for one hour (`next: { revalidate: 3600 }`).
 * - When the API answers 429 (per-minute / daily quota) the module remembers the failure for a
 *   short cool-down so the pages fall back to the 2026-52 public-page snapshot instead of
 *   retrying on every request.
 */
export const GENRANK_BASE_URL =
  process.env.GENRANK_API_BASE_URL?.replace(/\/+$/, '') || 'https://www.genrank.com/api/v2';

export const REVALIDATE_SECONDS = 3600;

export { GENRANK_ATTRIBUTION, GENRANK_DOCS_URL, GENRANK_SITE_URL, genrankCategoryUrl, genrankEntityUrl, genrankQuestionUrl, genrankWeekUrl } from './urls';

export type GenRankErrorCode =
  | 'API_KEY_MISSING'
  | 'RATE_LIMITED'
  | 'QUOTA_EXCEEDED'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'VALIDATION_ERROR'
  | 'UNAVAILABLE'
  | 'NETWORK_ERROR'
  | 'UPSTREAM_ERROR';

export class GenRankError extends Error {
  readonly code: GenRankErrorCode;
  readonly status: number;
  readonly retryAfterSeconds?: number;
  readonly retryAt?: string;

  constructor(
    code: GenRankErrorCode,
    message: string,
    status: number,
    extra?: { retryAfterSeconds?: number; retryAt?: string },
  ) {
    super(message);
    this.name = 'GenRankError';
    this.code = code;
    this.status = status;
    this.retryAfterSeconds = extra?.retryAfterSeconds;
    this.retryAt = extra?.retryAt;
  }
}

export interface CooldownState {
  until: number;
  code: GenRankErrorCode;
  message: string;
  retryAt?: string;
}

const globalStore = globalThis as unknown as { __genrank3yrCooldown?: CooldownState | null };

export function getCooldown(): CooldownState | null {
  const state = globalStore.__genrank3yrCooldown;
  if (!state) return null;
  if (state.until <= Date.now()) {
    globalStore.__genrank3yrCooldown = null;
    return null;
  }
  return state;
}

function startCooldown(error: GenRankError): void {
  const now = Date.now();
  let ms = 5 * 60 * 1000;
  if (error.code === 'RATE_LIMITED' || error.code === 'QUOTA_EXCEEDED') {
    ms = 15 * 60 * 1000;
    if (error.retryAt) {
      const t = Date.parse(error.retryAt);
      if (Number.isFinite(t) && t > now) ms = Math.min(Math.max(t - now, 60 * 1000), 60 * 60 * 1000);
    } else if (error.retryAfterSeconds && error.retryAfterSeconds > 0) {
      ms = Math.min(Math.max(error.retryAfterSeconds * 1000, 60 * 1000), 60 * 60 * 1000);
    }
  }
  globalStore.__genrank3yrCooldown = {
    until: now + ms,
    code: error.code,
    message: error.message,
    retryAt: error.retryAt,
  };
}

export function getConfiguredKey(): string | null {
  const key = process.env.GENRANK_API_KEY?.trim();
  return key ? key : null;
}

type QueryParams = Record<string, string | number | undefined | null>;
type NextFetchInit = RequestInit & { next?: { revalidate?: number } };

interface UpstreamErrorBody {
  error?: string;
  code?: string;
  retry_after_seconds?: number;
  retry_at?: string;
}

function mapUpstreamCode(status: number, upstreamCode?: string): GenRankErrorCode {
  if (
    upstreamCode === 'RATE_LIMITED' ||
    upstreamCode === 'QUOTA_EXCEEDED' ||
    upstreamCode === 'UNAUTHORIZED' ||
    upstreamCode === 'FORBIDDEN' ||
    upstreamCode === 'NOT_FOUND' ||
    upstreamCode === 'VALIDATION_ERROR' ||
    upstreamCode === 'UNAVAILABLE' ||
    upstreamCode === 'GONE'
  ) {
    return upstreamCode === 'GONE' ? 'NOT_FOUND' : upstreamCode;
  }
  switch (status) {
    case 400:
      return 'VALIDATION_ERROR';
    case 401:
      return 'UNAUTHORIZED';
    case 403:
      return 'FORBIDDEN';
    case 404:
    case 410:
      return 'NOT_FOUND';
    case 429:
      return 'RATE_LIMITED';
    case 503:
      return 'UNAVAILABLE';
    default:
      return 'UPSTREAM_ERROR';
  }
}

function messageFor(code: GenRankErrorCode, upstream?: string): string {
  switch (code) {
    case 'UNAUTHORIZED':
      return 'GenRank API 키가 거부되었습니다. 키가 중지·교체·만료되지 않았는지 확인해 주세요.';
    case 'RATE_LIMITED':
      return 'GenRank API 요청 한도(분당)를 초과했습니다.';
    case 'QUOTA_EXCEEDED':
      return 'GenRank API 일일 또는 월간 사용 한도를 모두 사용했습니다.';
    case 'UNAVAILABLE':
      return 'GenRank 인덱스가 일시적으로 응답하지 않습니다.';
    case 'NOT_FOUND':
      return '요청한 카테고리·질문·브랜드를 GenRank 인덱스에서 찾지 못했습니다.';
    default:
      return upstream || 'GenRank.com 요청이 실패했습니다.';
  }
}

export async function genrankGet<T>(
  path: string,
  params: QueryParams,
  options?: { revalidate?: number },
): Promise<T> {
  const apiKey = getConfiguredKey();
  if (!apiKey) {
    throw new GenRankError(
      'API_KEY_MISSING',
      'GENRANK_API_KEY가 설정되지 않았습니다. 서버 환경변수에 GenRank.com API 키를 넣어 주세요.',
      503,
    );
  }

  const cooldown = getCooldown();
  if (cooldown) {
    throw new GenRankError(cooldown.code, cooldown.message, 429, { retryAt: cooldown.retryAt });
  }

  const url = new URL(`${GENRANK_BASE_URL}${path}`);
  for (const [name, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    url.searchParams.set(name, String(value));
  }
  if (!url.searchParams.get('language')) {
    throw new GenRankError('VALIDATION_ERROR', 'language 파라미터가 필요합니다.', 400);
  }

  const init: NextFetchInit = {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      Accept: 'application/json',
    },
    next: { revalidate: options?.revalidate ?? REVALIDATE_SECONDS },
    redirect: 'follow',
    signal: AbortSignal.timeout(5000),
  };

  let response: Response;
  try {
    response = await fetch(url, init);
  } catch {
    const error = new GenRankError(
      'NETWORK_ERROR',
      'GenRank.com 서버에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.',
      503,
    );
    startCooldown(error);
    throw error;
  }

  if (!response.ok) {
    let body: UpstreamErrorBody | null = null;
    try {
      body = (await response.json()) as UpstreamErrorBody;
    } catch {
      body = null;
    }
    const code = mapUpstreamCode(response.status, body?.code);
    const retryHeader = response.headers.get('retry-after');
    const retryAfterSeconds =
      body?.retry_after_seconds ?? (retryHeader !== null ? Number(retryHeader) : undefined);
    const error = new GenRankError(code, messageFor(code, body?.error), response.status, {
      retryAfterSeconds: Number.isFinite(retryAfterSeconds) ? retryAfterSeconds : undefined,
      retryAt: body?.retry_at,
    });
    if (code === 'RATE_LIMITED' || code === 'QUOTA_EXCEEDED' || code === 'UNAVAILABLE' || code === 'UPSTREAM_ERROR') {
      startCooldown(error);
    }
    throw error;
  }

  try {
    return (await response.json()) as T;
  } catch {
    throw new GenRankError('UPSTREAM_ERROR', 'GenRank.com 응답을 해석하지 못했습니다.', 502);
  }
}

function encodePathPart(value: string): string {
  return encodeURIComponent(value);
}

export async function getCategoryRankings(
  key: string,
  { language = 'ko', limit = 20 }: { language?: Language; limit?: number } = {},
): Promise<CategoryRankingsResponse> {
  return genrankGet<CategoryRankingsResponse>(`/categories/${encodePathPart(key)}/rankings`, {
    language,
    limit,
  });
}

export async function getCategoryQuestions(
  key: string,
  { language = 'ko', limit = 30 }: { language?: Language; limit?: number } = {},
): Promise<CategoryQuestionsResponse> {
  return genrankGet<CategoryQuestionsResponse>(`/categories/${encodePathPart(key)}/questions`, {
    language,
    limit,
  });
}

export async function getQuestionHistory(
  slug: string,
  { language = 'ko', weeks = 1 }: { language?: Language; weeks?: number } = {},
): Promise<QuestionHistoryResponse> {
  return genrankGet<QuestionHistoryResponse>(`/questions/${encodePathPart(slug)}/history`, {
    language,
    weeks,
  });
}

export async function getEntityOverview(
  idOrSlug: string,
  { language = 'ko' }: { language?: Language } = {},
): Promise<EntityOverviewResponse> {
  return genrankGet<EntityOverviewResponse>(`/entities/${encodePathPart(idOrSlug)}/overview`, {
    language,
  });
}
