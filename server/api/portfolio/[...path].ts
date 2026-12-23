import {
  defineEventHandler,
  getRouterParam,
  getQuery,
  getRequestHeaders,
  getCookie,
  createError,
  setResponseHeader,
  setResponseStatus,
  getMethod,
} from 'h3'
import { $fetch, FetchError } from 'ofetch'

/**
 * Server-side proxy for the portfolio CMS public API.
 *
 * Clone of /api/blog/* — same pattern of stripping browser session
 * headers, injecting X-Tenant-ID from env, and passing the upstream
 * Cache-Control + ETag through. Only GETs flow today (Phase 3 of the
 * CMS rollout). Admin lives behind Keycloak at /v1/portfolio/* and is
 * never reached from here.
 *
 * Routes proxied:
 *   GET /api/portfolio/profile      → /v1/public/portfolio/profile
 *   GET /api/portfolio/projects     → /v1/public/portfolio/projects
 *   GET /api/portfolio/experiences  → /v1/public/portfolio/experiences
 *   GET /api/portfolio/stacks       → /v1/public/portfolio/stacks
 */
export default defineEventHandler(async (event) => {
  const path = getRouterParam(event, 'path')
  if (!path) {
    throw createError({ statusCode: 400, message: 'Path required' })
  }

  const baseUrl = (
    process.env.PORTFOLIO_API_URL ||
    'https://api.management.rodolfodebonis.com.br'
  ).replace(/\/$/, '')
  const tenantId = process.env.BLOG_TENANT_ID || ''

  if (!tenantId) {
    throw createError({
      statusCode: 503,
      message:
        'Portfolio proxy not configured: BLOG_TENANT_ID is unset. Check Helm values + Vault.',
    })
  }

  const upstreamPath = `/v1/public/portfolio/${path}`
  const query = getQuery(event)
  const method = getMethod(event)
  const incomingHeaders = getRequestHeaders(event)

  const forward: Record<string, string> = {
    'X-Tenant-ID': tenantId,
    'Accept-Language': incomingHeaders['accept-language'] ?? 'pt-BR',
  }
  if (incomingHeaders['if-none-match']) {
    forward['If-None-Match'] = incomingHeaders['if-none-match']
  }
  if (incomingHeaders['x-forwarded-for']) {
    forward['X-Forwarded-For'] = incomingHeaders['x-forwarded-for']
  }
  // Forward the preview cookie as an upstream header so the public
  // endpoints know to include drafts. The cookie itself is httpOnly
  // — it never reaches the browser-side composables — but the
  // server-side proxy is exactly the right place to read it.
  const previewToken = getCookie(event, 'preview_token')
  if (previewToken) {
    forward['X-Preview-Token'] = previewToken
  }

  try {
    const response = await $fetch.raw(`${baseUrl}${upstreamPath}`, {
      method: method as 'GET',
      query: query as Record<string, string>,
      headers: forward,
      ignoreResponseError: true,
    })

    for (const header of ['cache-control', 'etag', 'last-modified']) {
      const value = response.headers.get(header)
      if (value) setResponseHeader(event, header, value)
    }

    // This endpoint's response depends on the preview cookie, so it must
    // never be reused for a different reader. `Vary: Cookie` tells the
    // browser/CDN that; and when a preview token is in play we force
    // `private, no-store` so a cached PUBLIC response can't be reused
    // for the preview (and the draft can't be cached for anyone).
    setResponseHeader(event, 'Vary', 'Cookie')
    if (previewToken) {
      setResponseHeader(event, 'Cache-Control', 'private, no-store')
    }

    setResponseStatus(event, response.status)
    return response._data
  } catch (error) {
    // Genuine network/transport error — log the status and the socket
    // error code (ECONNREFUSED, ...), never the message: it carries the
    // URL/query, which can hold sensitive values.
    console.error('[portfolio proxy] upstream error', {
      path: upstreamPath,
      status: error instanceof FetchError ? error.statusCode : undefined,
      code: networkErrorCode(error),
    })
    throw createError({
      statusCode: 502,
      message: 'Portfolio API unreachable',
    })
  }
})

/** Walks the `cause` chain ofetch and undici build around a socket error. */
function networkErrorCode(error: unknown): string | undefined {
  let current = error
  for (let depth = 0; depth < 4 && current instanceof Error; depth++) {
    if ('code' in current && typeof current.code === 'string') {
      return current.code
    }
    current = current.cause
  }
  return undefined
}
