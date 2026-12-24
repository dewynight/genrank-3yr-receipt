/** Builds internal /api/og URLs for the generic editorial card. Client-safe. */
export function buildOgCardUrl(params: { title: string; sub?: string }): string {
  const search = new URLSearchParams();
  search.set('title', params.title);
  if (params.sub) search.set('sub', params.sub);
  return `/api/og?${search.toString()}`;
}
