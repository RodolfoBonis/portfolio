/**
 * Single source of truth for "is this the preview surface?".
 *
 * Shared between the Nitro server (security headers, error framing) and
 * the client (Analytics gating, header anchors) so the two can never
 * drift. Matching is CASE-INSENSITIVE: `/Preview` and `/en/PREVIEW`
 * must get the same no-store / noindex / no-Analytics / frame-ancestors
 * treatment as the canonical lower-case paths, and a trailing slash
 * (`/preview/`) counts too.
 */
export function isPreviewPath(pathname: string): boolean {
  const p = pathname.toLowerCase()
  return (
    p === '/preview' ||
    p === '/en/preview' ||
    p.startsWith('/preview/') ||
    p.startsWith('/en/preview/')
  )
}
