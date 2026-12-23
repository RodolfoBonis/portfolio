import {
  defineEventHandler,
  getQuery,
  setCookie,
  sendRedirect,
  createError,
} from 'h3'
import { $fetch } from 'ofetch'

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
 * Invalid tokens 404. We deliberately avoid revealing whether a
 * token ever existed (no 401 / no expired marker) — the admin can
 * re-mint trivially and that signal would just help anyone fuzzing
 * the surface.
 *
 * Language and theme are mapped through fixed allow-lists and the
 * redirect target is always an in-site path built from them, so this
 * endpoint can never be turned into an open redirect.
 */

// Allowed languages → in-site preview path. Default is pt-BR (`/preview`).
function previewPathForLang(lang: unknown): string {
  return lang === 'en' ? '/en/preview' : '/preview'
}

// Allowed themes. Anything else falls back to the site default (dark).
function themeForQuery(theme: unknown): 'dark' | 'light' {
  return theme === 'light' ? 'light' : 'dark'
}

export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  const token = (query.token as string | undefined)?.trim()
  if (!token) {
    throw createError({ statusCode: 400, message: 'token required' })
  }

  const baseUrl = (
    process.env.PORTFOLIO_API_URL ||
    'https://api.management.rodolfodebonis.com.br'
  ).replace(/\/$/, '')
  const tenantId = process.env.BLOG_TENANT_ID || ''
  if (!tenantId) {
    throw createError({ statusCode: 503, message: 'Preview not configured' })
  }

  try {
    const check = await $fetch<{ valid: boolean; expires_at?: string }>(
      `${baseUrl}/v1/public/portfolio/preview-check`,
      {
        query: { token },
        headers: { 'X-Tenant-ID': tenantId },
      },
    )
    if (!check.valid || !check.expires_at) {
      throw createError({ statusCode: 404, message: 'invalid token' })
    }
    const expiresAt = new Date(check.expires_at)
    const maxAge = Math.max(
      1,
      Math.floor((expiresAt.getTime() - Date.now()) / 1000),
    )
    setCookie(event, 'preview_token', token, {
      httpOnly: true,
      secure: true,
      sameSite: 'lax',
      maxAge,
      path: '/',
    })

    // Build the destination from allow-listed parts only — never from
    // raw query values — so there is no open-redirect surface.
    const path = previewPathForLang(query.lang)
    const theme = themeForQuery(query.theme)
    return await sendRedirect(event, `${path}?theme=${theme}`, 302)
  } catch (err) {
    if (err && typeof err === 'object' && 'statusCode' in err) {
      throw err
    }
    throw createError({ statusCode: 502, message: 'preview-check unreachable' })
  }
})
