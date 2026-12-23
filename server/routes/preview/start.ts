import {
  defineEventHandler,
  getQuery,
  setCookie,
  sendRedirect,
  setResponseStatus,
  setResponseHeader,
} from 'h3'
import type { H3Event } from 'h3'
import { $fetch, FetchError } from 'ofetch'

/**
 * Entrypoint for preview mode. The platform opens this URL inside an
 * iframe (`/preview/start?token=<raw>&lang=en&theme=light`) so a
 * reviewer sees the working draft. This handler:
 *   1. Validates the token against the upstream CMS so the cookie
 *      lifetime matches the server's actual expiration.
 *   2. Sets an httpOnly `preview_token` cookie (SameSite=Lax; the
 *      portfolio and the platform share the registrable domain
 *      rodolfodebonis.com.br, so a Lax cookie is sent on the iframe's
 *      same-site navigation).
 *   3. Redirects to the matching preview route so the reviewer sees the
 *      drafts + PreviewBanner, in the requested language and theme.
 *
 * Error responses are rendered as small, framable HTML pages (never a
 * thrown error) so a bad/expired token shows a readable message INSIDE
 * the platform's iframe instead of a "refused to connect". The
 * security-headers middleware already relaxed frame-ancestors for every
 * `/preview/*` path, and returning (not throwing) keeps those headers.
 *
 * Invalid/expired tokens return 404 with no hint that a token ever
 * existed (the admin can re-mint trivially).
 *
 * Language and theme are mapped through fixed allow-lists and the
 * redirect target is always an in-site path built from them, so this
 * endpoint can never be turned into an open redirect.
 */

function previewPathForLang(lang: unknown): string {
  return lang === 'en' ? '/en/preview' : '/preview'
}

function themeForQuery(theme: unknown): 'dark' | 'light' {
  return theme === 'light' ? 'light' : 'dark'
}

function isEnglish(lang: unknown): boolean {
  return lang === 'en'
}

// A minimal, self-contained HTML page shown inside the iframe when the
// preview can't be opened. No external assets so it renders even if the
// rest of the app is down.
function previewErrorPage(event: H3Event, status: number, en: boolean) {
  setResponseStatus(event, status)
  setResponseHeader(event, 'Content-Type', 'text/html; charset=utf-8')
  const title = en ? 'Preview unavailable' : 'Prévia indisponível'
  const message =
    status >= 500
      ? en
        ? 'The preview is temporarily unavailable. Try again shortly.'
        : 'A prévia está temporariamente indisponível. Tente de novo em instantes.'
      : en
        ? 'This preview has expired or does not exist.'
        : 'Esta prévia venceu ou não existe.'
  return `<!doctype html><html lang="${en ? 'en' : 'pt-BR'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, nofollow"><title>${title}</title><style>html,body{height:100%;margin:0}body{display:flex;align-items:center;justify-content:center;background:#09090b;color:#e4e4e7;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;padding:1.5rem;text-align:center}p{max-width:28rem;line-height:1.5}</style></head><body><p>${message}</p></body></html>`
}

export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  const en = isEnglish(query.lang)

  // `?token=a&token=b` arrives as an array; anything that isn't a
  // single non-empty string is a bad request (not a 500).
  const raw = query.token
  const token = typeof raw === 'string' ? raw.trim() : ''
  if (!token) {
    return previewErrorPage(event, 400, en)
  }

  const baseUrl = (
    process.env.PORTFOLIO_API_URL ||
    'https://api.management.rodolfodebonis.com.br'
  ).replace(/\/$/, '')
  const tenantId = process.env.BLOG_TENANT_ID || ''
  if (!tenantId) {
    return previewErrorPage(event, 503, en)
  }

  // Validate the token. Any transport/5xx failure becomes a 502 and we
  // log ONLY the status — never the token or the full URL/query, which
  // a re-thrown FetchError message would leak.
  let check: { valid: boolean; expires_at?: string }
  try {
    check = await $fetch<{ valid: boolean; expires_at?: string }>(
      `${baseUrl}/v1/public/portfolio/preview-check`,
      {
        query: { token },
        headers: { 'X-Tenant-ID': tenantId },
      },
    )
  } catch (err) {
    const status = err instanceof FetchError ? err.statusCode : undefined
    console.error('[preview start] preview-check failed', { status })
    return previewErrorPage(event, 502, en)
  }

  if (!check.valid || !check.expires_at) {
    return previewErrorPage(event, 404, en)
  }

  const expiresAt = new Date(check.expires_at)
  const maxAge = Math.max(1, Math.floor((expiresAt.getTime() - Date.now()) / 1000))
  setCookie(event, 'preview_token', token, {
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
    maxAge,
    path: '/',
  })

  // Build the destination from allow-listed parts only — never from raw
  // query values — so there is no open-redirect surface.
  const path = previewPathForLang(query.lang)
  const theme = themeForQuery(query.theme)
  return await sendRedirect(event, `${path}?theme=${theme}`, 302)
})
