// Integration tests for portfolio preview mode.
//
// These run against the REAL production build (`node .output/server/
// index.mjs`), because SWR caching, route rules and the Cache-Control
// contract only behave like production there — `nuxt dev` does not
// cache. A tiny fake upstream CMS stands in for rb_management_api so
// the tests assert the whole chain: cookie -> proxy -> X-Preview-Token
// -> draft vs published HTML, cache isolation between visitors, the
// iframe/clickjacking headers on every kind of route, and Analytics.
//
// No test framework dependency: Node's built-in `node:test` + `fetch`.
// Run with `npm run test:e2e` (builds first) or `node --test
// tests/*.test.mjs` after a build. Every response body is drained so
// the keep-alive socket is released and never stalls a later request.

import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(__dirname, '..')
const SERVER_ENTRY = resolve(ROOT, '.output/server/index.mjs')
const FRAME_ANCESTOR = 'https://lab.rodolfodebonis.com.br'
const VALID_TOKEN = 'valid-token'
const EXPIRED_TOKEN = 'expired-token'
const BOOM_TOKEN = 'boom-token' // makes preview-check 500

const PUBLIC_MARKER = 'PUBLIC_PROJECT_MARKER'
const DRAFT_MARKER = 'DRAFT_PROJECT_MARKER'

function projects(marker) {
  return [{ id: 'p1', slug: 'proj', title: marker, tags: [], highlights: [] }]
}
const PROFILE = { name: 'Rodolfo', headline: 'Engineer', terminal_commands: [] }

// --- fake upstream CMS -----------------------------------------------------

function startFakeUpstream() {
  const server = createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost')
    const path = url.pathname
    const previewToken = req.headers['x-preview-token']
    const isValidPreview = previewToken === VALID_TOKEN

    const json = (status, body, cacheControl) => {
      res.writeHead(status, {
        'content-type': 'application/json',
        'cache-control': cacheControl,
      })
      res.end(JSON.stringify(body))
    }

    if (path === '/v1/public/portfolio/preview-check') {
      const token = url.searchParams.get('token')
      if (token === VALID_TOKEN) {
        return json(
          200,
          {
            valid: true,
            expires_at: new Date(Date.now() + 3600_000).toISOString(),
          },
          'no-store',
        )
      }
      if (token === BOOM_TOKEN) {
        return json(500, { error: 'upstream exploded' }, 'no-store')
      }
      return json(200, { valid: false }, 'no-store')
    }

    if (path === '/v1/public/portfolio/projects') {
      return isValidPreview
        ? json(200, projects(DRAFT_MARKER), 'private, no-store')
        : json(200, projects(PUBLIC_MARKER), 'public, max-age=600')
    }
    if (path === '/v1/public/portfolio/profile') {
      return isValidPreview
        ? json(200, PROFILE, 'private, no-store')
        : json(200, PROFILE, 'public, max-age=600')
    }
    if (
      path === '/v1/public/portfolio/experiences' ||
      path === '/v1/public/portfolio/stacks'
    ) {
      return json(
        200,
        [],
        isValidPreview ? 'private, no-store' : 'public, max-age=600',
      )
    }

    // Blog endpoints the homepage/blog pages touch. The list endpoint
    // returns a BlogListResponse object; latest/tags return arrays.
    if (path === '/v1/public/posts') {
      return json(
        200,
        { items: [], page: 1, page_size: 10, total: 0 },
        'public, max-age=300',
      )
    }
    if (path.startsWith('/v1/public/')) {
      return json(200, [], 'public, max-age=300')
    }

    json(404, { error: 'not found' }, 'no-store')
  })
  return server
}

async function listenOnFreePort(server) {
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  return server.address().port
}

// --- app server under test -------------------------------------------------

let upstream
let app
let baseUrl

before(async () => {
  upstream = startFakeUpstream()
  const upstreamPort = await listenOnFreePort(upstream)
  const upstreamUrl = `http://127.0.0.1:${upstreamPort}`

  const probe = createServer()
  const appPort = await listenOnFreePort(probe)
  await new Promise((r) => probe.close(r))
  baseUrl = `http://127.0.0.1:${appPort}`

  app = spawn(process.execPath, [SERVER_ENTRY], {
    env: {
      ...process.env,
      NODE_ENV: 'production',
      HOST: '127.0.0.1',
      PORT: String(appPort),
      NITRO_PORT: String(appPort),
      PORTFOLIO_API_URL: upstreamUrl,
      BLOG_API_URL: upstreamUrl,
      BLOG_TENANT_ID: 'test-tenant',
      PREVIEW_FRAME_ANCESTOR: FRAME_ANCESTOR,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  app.stdout.on('data', () => {})
  app.stderr.on('data', () => {})

  const deadline = Date.now() + 30_000
  for (;;) {
    try {
      const r = await fetch(`${baseUrl}/`, { redirect: 'manual' })
      await r.text()
      if (r.status) break
    } catch {
      if (Date.now() > deadline) throw new Error('app server did not start')
      await new Promise((r) => setTimeout(r, 300))
    }
  }
})

after(async () => {
  if (app) app.kill('SIGKILL')
  if (upstream) await new Promise((r) => upstream.close(r))
})

async function get(path, { cookie, redirect = 'manual' } = {}) {
  // Accept: text/html so error routes render the HTML error page (what a
  // browser navigation gets) rather than Nitro JSON.
  const headers = { accept: 'text/html' }
  if (cookie) headers.cookie = cookie
  const res = await fetch(`${baseUrl}${path}`, { redirect, headers })
  const html = await res.text()
  return { status: res.status, headers: res.headers, html }
}

// GTM assertions — the gtm.js event must appear exactly once and before
// the loader, with the <noscript> fallback (guards #316 from quietly
// regressing).
function assertGtmPresent(html, where) {
  const eventCount = html.split("event:'gtm.js'").length - 1
  assert.equal(eventCount, 1, `${where}: gtm.js event exactly once`)
  const pushIdx = html.indexOf("'gtm.start'")
  const loaderIdx = html.indexOf('googletagmanager.com/gtm.js')
  const noscriptIdx = html.indexOf('googletagmanager.com/ns.html')
  assert.ok(pushIdx !== -1, `${where}: dataLayer push present`)
  assert.ok(loaderIdx !== -1, `${where}: loader present`)
  assert.ok(pushIdx < loaderIdx, `${where}: push must come before loader`)
  assert.ok(noscriptIdx !== -1, `${where}: noscript fallback present`)
}

function assertGtmAbsent(html, where) {
  assert.ok(!html.includes('googletagmanager.com'), `${where}: no GTM`)
}

// --- tests -----------------------------------------------------------------

// Runs first, while /en is still a COLD cache: a preview cookie on the
// public home's first render must NOT produce drafts. If pages/index.vue
// ever forwarded the cookie, this cold SSR would cache the draft and the
// assertion fails — distinguishing our fix from Nitro's cache.
test('cold /en with a preview cookie renders published (index must not forward the cookie)', async () => {
  const res = await get('/en', { cookie: `preview_token=${VALID_TOKEN}` })
  assert.equal(res.status, 200)
  assert.ok(res.html.includes(PUBLIC_MARKER), 'cold /en shows published')
  assert.ok(
    !res.html.includes(DRAFT_MARKER),
    'cold /en with cookie must not render drafts',
  )
})

test('preview without a cookie shows published content, never drafts', async () => {
  const res = await get('/preview')
  assert.equal(res.status, 200)
  assert.ok(res.html.includes(PUBLIC_MARKER), 'should render published project')
  assert.ok(!res.html.includes(DRAFT_MARKER), 'must not render draft')
})

test('preview with a valid token cookie surfaces drafts (SSR forwards the cookie)', async () => {
  const res = await get('/preview', { cookie: `preview_token=${VALID_TOKEN}` })
  assert.equal(res.status, 200)
  assert.ok(res.html.includes(DRAFT_MARKER), 'should render draft project')
  assert.ok(!res.html.includes(PUBLIC_MARKER), 'draft replaces published')
})

test('preview in English (/en/preview) also forwards the cookie', async () => {
  const res = await get('/en/preview', { cookie: `preview_token=${VALID_TOKEN}` })
  assert.equal(res.status, 200)
  assert.ok(res.html.includes(DRAFT_MARKER), 'EN preview should render draft')
})

// Point 2: header links on the preview behave as on home (pure anchors),
// so clicking them scrolls within the iframe instead of navigating out
// to the DENY-protected public site.
test('preview header links are in-page anchors, not links back to the public home', async () => {
  for (const [path, badPrefix] of [
    ['/preview', '/#'],
    ['/en/preview', '/en#'],
  ]) {
    const res = await get(path, { cookie: `preview_token=${VALID_TOKEN}` })
    assert.ok(res.html.includes('href="#about"'), `${path}: bare #about anchor`)
    assert.ok(res.html.includes('href="#hero"'), `${path}: logo to #hero`)
    assert.ok(
      !res.html.includes(`href="${badPrefix}about"`),
      `${path}: no link back to the public home`,
    )
  }
})

test('/preview/start with a valid token sets the cookie and redirects in-site', async () => {
  const res = await get(`/preview/start?token=${VALID_TOKEN}&lang=en&theme=light`)
  assert.equal(res.status, 302)
  assert.equal(res.headers.get('location'), '/en/preview?theme=light')
  const setCookie = res.headers.get('set-cookie') || ''
  assert.ok(/preview_token=/.test(setCookie), 'sets preview_token cookie')
  assert.ok(/HttpOnly/i.test(setCookie), 'cookie is httpOnly')
  assert.ok(/SameSite=Lax/i.test(setCookie), 'cookie is SameSite=Lax')
})

test('/preview/start defaults to pt-BR and dark theme', async () => {
  const res = await get(`/preview/start?token=${VALID_TOKEN}`)
  assert.equal(res.status, 302)
  assert.equal(res.headers.get('location'), '/preview?theme=dark')
})

test('/preview/start redirect target is always an in-site path (no open redirect)', async () => {
  const res = await get(
    `/preview/start?token=${VALID_TOKEN}&lang=https://evil.example/x`,
  )
  assert.equal(res.status, 302)
  const loc = res.headers.get('location')
  assert.ok(loc.startsWith('/preview?'), `expected in-site path, got ${loc}`)
})

// Point 3: duplicate token param must not 500.
test('/preview/start with a duplicated token param is a 400, not a 500', async () => {
  const res = await get('/preview/start?token=a&token=b')
  assert.equal(res.status, 400)
})

// Point 3: an upstream 5xx on preview-check becomes a 502 and never
// echoes the token back (nor, by construction, logs it).
test('/preview/start survives an upstream 5xx as a 502 without leaking the token', async () => {
  const res = await get(`/preview/start?token=${BOOM_TOKEN}`)
  assert.equal(res.status, 502)
  assert.ok(!res.html.includes(BOOM_TOKEN), 'token must not appear in the response')
})

// Point 7: expired/invalid token renders a framable HTML message so the
// platform iframe shows it instead of "refused to connect".
test('/preview/start with an expired token: framable 404 with a message, no cookie', async () => {
  const res = await get(`/preview/start?token=${EXPIRED_TOKEN}`)
  assert.equal(res.status, 404)
  assert.ok(!res.headers.get('set-cookie'), 'no cookie on invalid token')
  assert.equal(
    res.headers.get('content-security-policy'),
    `frame-ancestors ${FRAME_ANCESTOR}`,
    'framable by the platform',
  )
  assert.equal(res.headers.get('x-frame-options'), null, 'no DENY on preview error')
  assert.match(res.html, /venceu ou não existe|expired or does not exist/)
})

test('/preview/start in English shows the English error message', async () => {
  const res = await get(`/preview/start?token=${EXPIRED_TOKEN}&lang=en`)
  assert.equal(res.status, 404)
  assert.match(res.html, /expired or does not exist/)
})

test('a preview reader and a visitor interleaved: drafts never leak via / or /en', async () => {
  const previewRes = await get('/preview', {
    cookie: `preview_token=${VALID_TOKEN}`,
  })
  assert.ok(previewRes.html.includes(DRAFT_MARKER))

  const pollutingHome = await get('/', {
    cookie: `preview_token=${VALID_TOKEN}`,
  })
  assert.ok(
    !pollutingHome.html.includes(DRAFT_MARKER),
    '/ with cookie must not show drafts',
  )

  for (const path of ['/', '/en']) {
    const res = await get(path)
    assert.ok(res.html.includes(PUBLIC_MARKER), `${path} shows published`)
    assert.ok(!res.html.includes(DRAFT_MARKER), `${path} never shows drafts`)
  }
})

test('public routes carry clickjacking protection — including cached hits and errors', async () => {
  for (let i = 0; i < 2; i++) {
    const res = await get('/')
    assert.equal(res.headers.get('x-frame-options'), 'DENY', `/ attempt ${i}`)
    assert.ok(
      (res.headers.get('content-security-policy') || '').includes(
        "frame-ancestors 'none'",
      ),
      `/ CSP attempt ${i}`,
    )
  }

  const en = await get('/en')
  assert.equal(en.headers.get('x-frame-options'), 'DENY', '/en protected')

  const notFound = await get('/this-route-does-not-exist')
  assert.equal(notFound.status, 404)
  assert.equal(notFound.headers.get('x-frame-options'), 'DENY', '404 protected')
  assert.ok(
    (notFound.headers.get('content-security-policy') || '').includes(
      "frame-ancestors 'none'",
    ),
    '404 CSP',
  )
})

test('preview routes are embeddable only by the platform origin and are no-store + noindex', async () => {
  for (const path of ['/preview', '/en/preview']) {
    const res = await get(path, { cookie: `preview_token=${VALID_TOKEN}` })
    assert.equal(
      res.headers.get('content-security-policy'),
      `frame-ancestors ${FRAME_ANCESTOR}`,
      `${path} frame-ancestors`,
    )
    assert.equal(res.headers.get('x-frame-options'), null, `${path} no XFO`)
    assert.match(
      res.headers.get('cache-control') || '',
      /no-store/,
      `${path} no-store`,
    )
    assert.match(
      res.headers.get('x-robots-tag') || '',
      /noindex/,
      `${path} noindex`,
    )
  }
})

// Point 4: case-insensitive preview detection — a capitalised path must
// still get no-store, noindex, frame-ancestors and NO Analytics.
test('capitalised preview paths get the same protection and no Analytics', async () => {
  for (const path of ['/Preview', '/en/PREVIEW']) {
    const res = await get(path, { cookie: `preview_token=${VALID_TOKEN}` })
    assert.equal(
      res.headers.get('content-security-policy'),
      `frame-ancestors ${FRAME_ANCESTOR}`,
      `${path} frame-ancestors`,
    )
    assert.match(res.headers.get('cache-control') || '', /no-store/, `${path} no-store`)
    assert.match(res.headers.get('x-robots-tag') || '', /noindex/, `${path} noindex`)
    assertGtmAbsent(res.html, path)
  }
})

// Point 5: the portfolio proxy must vary by cookie and never let a
// cached public response be reused for a preview fetch.
test('portfolio proxy: Vary: Cookie always; private, no-store under a preview token', async () => {
  const pub = await get('/api/portfolio/projects?lang=pt-BR')
  assert.ok(
    (pub.headers.get('vary') || '').toLowerCase().includes('cookie'),
    'public response varies by cookie',
  )
  assert.ok(pub.html.includes(PUBLIC_MARKER), 'public proxy returns published')

  const prev = await get('/api/portfolio/projects?lang=pt-BR', {
    cookie: `preview_token=${VALID_TOKEN}`,
  })
  assert.ok(
    (prev.headers.get('vary') || '').toLowerCase().includes('cookie'),
    'preview response varies by cookie',
  )
  assert.match(
    prev.headers.get('cache-control') || '',
    /no-store/,
    'preview proxy response is no-store',
  )
  assert.ok(prev.html.includes(DRAFT_MARKER), 'preview proxy returns draft')
})

test('the /preview/start redirect itself is uncacheable and framable only by the platform', async () => {
  const res = await get(`/preview/start?token=${VALID_TOKEN}`)
  assert.equal(
    res.headers.get('content-security-policy'),
    `frame-ancestors ${FRAME_ANCESTOR}`,
  )
  assert.match(res.headers.get('cache-control') || '', /no-store/)
})

// Point 1 + 6: Analytics present and well-formed on every public HTML
// surface (home, EN, blog, 404 error page), absent on preview.
test('Analytics is present and well-formed on public pages, incl. the 404 error page', async () => {
  for (const path of ['/', '/en', '/blog', '/this-route-does-not-exist']) {
    const res = await get(path)
    assertGtmPresent(res.html, path)
  }
})

test('Analytics is absent on the preview surface', async () => {
  const preview = await get('/preview', {
    cookie: `preview_token=${VALID_TOKEN}`,
  })
  assertGtmAbsent(preview.html, '/preview')
})
