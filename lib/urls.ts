/** Public GenRank.com URLs used for attribution and "원문 보기" links. Safe for client and server. */
export const GENRANK_SITE_URL = 'https://www.genrank.com';
export const GENRANK_DOCS_URL = 'https://www.genrank.com/api/v2/docs.md';
export const GENRANK_API_KEY_URL = 'https://www.genrank.com/api-key';
export const GENRANK_METHODOLOGY_URL = 'https://www.genrank.com/methodology';
export const GENRANK_ATTRIBUTION = 'Source: GenRank.com';

export function genrankCategoryUrl(key: string): string {
  return `${GENRANK_SITE_URL}/ko-kr/c/${encodeURIComponent(key)}`;
}

export function genrankEntityUrl(slugOrId: string): string {
  return `${GENRANK_SITE_URL}/ko-kr/e/${encodeURIComponent(slugOrId)}`;
}

export function genrankQuestionUrl(slug: string): string {
  return `${GENRANK_SITE_URL}/ko-kr/q/${encodeURIComponent(slug)}`;
}

export function genrankWeekUrl(week: string, key: string): string {
  return `${GENRANK_SITE_URL}/ko-kr/w/${encodeURIComponent(week)}/c/${encodeURIComponent(key)}`;
}
