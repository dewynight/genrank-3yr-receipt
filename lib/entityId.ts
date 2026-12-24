/**
 * Brand entity ids are UUIDs or slugs (Korean slugs arrive percent-encoded).
 * Both the /b/[id] page and any API proxy validate with the same rules so a crafted
 * path can never reach an upstream URL as a traversal segment.
 */
export const ENTITY_ID_RAW_RE = /^[A-Za-z0-9._~%-]{1,128}$/;
export const ENTITY_ID_DECODED_RE = /^[\p{L}\p{N} ._~%+-]+$/u;

export type EntityIdCheck =
  | { ok: true; id: string }
  | { ok: false; reason: 'missing' | 'encoding' | 'length' | 'chars' | 'format' };

export function checkEntityIdParam(raw: string | null | undefined): EntityIdCheck {
  if (!raw) return { ok: false, reason: 'missing' };
  let decoded: string;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    return { ok: false, reason: 'encoding' };
  }
  if (decoded.length < 1 || decoded.length > 128) return { ok: false, reason: 'length' };
  if (/[\\/\0-\x1f\x7f]/.test(decoded) || decoded.includes('..')) return { ok: false, reason: 'chars' };
  if (!ENTITY_ID_RAW_RE.test(raw) && !ENTITY_ID_DECODED_RE.test(decoded)) {
    return { ok: false, reason: 'format' };
  }
  return { ok: true, id: decoded };
}
