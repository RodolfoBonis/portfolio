import {
  defineEventHandler,
  getRequestURL,
  setResponseHeader,
  removeResponseHeader,
} from 'h3'

/**
 * Clickjacking protection for every HTML response.
 *
 * The reverse proxy in front of the app used to send
 * `X-Frame-Options: DENY`, but it's being removed there so the preview
 * route can be embedded. To keep the rest of the site protected the
 * app now owns the header itself. Because this runs as Nitro
 * middleware it executes on EVERY request — including responses served
 * from the SWR cache and error pages — and it only touches the
 * frame-protection headers (never Cache-Control on public routes), so
 * the public cache behaviour is unchanged.
 *
 * Two surfaces:
 *   - Preview (`/preview`, `/en/preview` and the `/preview/*` server
 *     routes): embeddable ONLY by the platform origin via
 *     `Content-Security-Policy: frame-ancestors`, never indexed, never
 *     cached by Nitro/browser/CDN.
 *   - Everything else: `X-Frame-Options: DENY` +
 *     `frame-ancestors 'none'` so no origin can frame it.
 *
 * The single allowed embedder comes from `PREVIEW_FRAME_ANCESTOR`
 * (the platform's own origin by default).
 */
const DEFAULT_FRAME_ANCESTOR = 'https://lab.rodolfodebonis.com.br'

function isPreviewPath(pathname: string): boolean {
  return (
    pathname === '/preview' ||
    pathname === '/en/preview' ||
    pathname.startsWith('/preview/') ||
    pathname.startsWith('/en/preview/')
  )
}

export default defineEventHandler((event) => {
  const { pathname } = getRequestURL(event)

  // Static bundles and the JSON proxy aren't framable documents; leave
  // their (cache) headers untouched.
  if (pathname.startsWith('/_nuxt/') || pathname.startsWith('/api/')) {
    return
  }

  if (isPreviewPath(pathname)) {
    const allowed = process.env.PREVIEW_FRAME_ANCESTOR || DEFAULT_FRAME_ANCESTOR
    // Allow embedding by the platform only. No X-Frame-Options here:
    // its ALLOW-FROM form is unsupported in modern browsers, so CSP
    // frame-ancestors is the mechanism. Drop any inherited XFO.
    removeResponseHeader(event, 'X-Frame-Options')
    setResponseHeader(event, 'Content-Security-Policy', `frame-ancestors ${allowed}`)
    setResponseHeader(event, 'X-Robots-Tag', 'noindex, nofollow')
    setResponseHeader(event, 'Cache-Control', 'private, no-store')
    return
  }

  setResponseHeader(event, 'X-Frame-Options', 'DENY')
  setResponseHeader(event, 'Content-Security-Policy', "frame-ancestors 'none'")
})
