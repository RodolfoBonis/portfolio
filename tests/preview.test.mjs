// Integration tests for portfolio preview mode.
//
// These run against the REAL production build (`node .output/server/
// index.mjs`), because SWR caching, route rules and the Cache-Control
// contract only behave like production there — `nuxt dev` does not
// cache. A tiny fake upstream CMS stands in for rb_management_api so
// the tests assert the whole chain: cookie -> proxy -> X-Preview-Token
// -> draft vs published HTML, cache isolation between visitors, and the
// iframe/clickjacking headers on every kind of route.
//
// No test framework dependency: Node's built-in `node:test` + `fetch`.
// Run with `npm run test:e2e` (builds first) or `node --test tests/`
// after a build. Every response body is drained so the keep-alive
// socket is released and never stalls a later request.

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

// Distinctive markers so we can tell draft from published in the HTML.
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

    // Token validation endpoint used by /preview/start.
    if (path === '/v1/public/portfolio/preview-check') {
      const token = url.searchParams.get('token')
      if (token === VALID_TOKEN) {
        return json(200, {
          valid: true,
          expires_at: new Date(Date.now() + 3600_000).toISOString(),
        }, 'no-store')
      }
      // Expired or unknown token: valid:false (no distinction leaked).
      return json(200, { valid: false }, 'no-store')
    }

    // Public portfolio endpoints. A valid X-Preview-Token returns the
    // draft and is marked uncacheable; otherwise the published content
    // with a shared-cacheable TTL (mirrors the real contract, incl.
    // "invalid preview token behaves as a normal read").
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

    // Blog endpoints the homepage touches during SSR — empty is fine.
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

  // Pick a free port for the app, then let go of it for Nitro to bind.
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
  // Drain the child's stdio so it never blocks on a full pipe buffer.
  app.stdout.on('data', () => {})
  app.stderr.on('data', () => {})

  // Wait for readiness — and drain the body so the socket is released.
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

// Fetch helper that always returns { status, headers, html } with the
// body fully drained, so keep-alive sockets are released between calls.
async function get(path, { cookie, redirect = 'manual' } = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    redirect,
    headers: cookie ? { cookie } : {},
  })
  const html = await res.text()
  return { status: res.status, headers: res.headers, html }
}

// --- tests -----------------------------------------------------------------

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

test('/preview/start with an expired token 404s and sets no cookie', async () => {
  const res = await get(`/preview/start?token=${EXPIRED_TOKEN}`)
  assert.equal(res.status, 404)
  assert.ok(!res.headers.get('set-cookie'), 'no cookie on invalid token')
})

test('/preview/start without a token is a 400', async () => {
  const res = await get('/preview/start')
  assert.equal(res.status, 400)
})

test('a preview reader and a visitor interleaved: drafts never leak via / or /en', async () => {
  // Preview reader pulls drafts first.
  const previewRes = await get('/preview', {
    cookie: `preview_token=${VALID_TOKEN}`,
  })
  assert.ok(previewRes.html.includes(DRAFT_MARKER))

  // Even a request to the PUBLIC home carrying the preview cookie must
  // not render — nor cache — drafts, because `/` fetches with plain
  // $fetch (no cookie forwarding) by design.
  const pollutingHome = await get('/', {
    cookie: `preview_token=${VALID_TOKEN}`,
  })
  assert.ok(
    !pollutingHome.html.includes(DRAFT_MARKER),
    '/ with cookie must not show drafts',
  )

  // A plain visitor afterwards still gets published on / and /en.
  for (const path of ['/', '/en']) {
    const res = await get(path)
    assert.ok(res.html.includes(PUBLIC_MARKER), `${path} shows published`)
    assert.ok(!res.html.includes(DRAFT_MARKER), `${path} never shows drafts`)
  }
})

test('public routes carry clickjacking protection — including cached hits and errors', async () => {
  // First hit (cache MISS) and second hit (SWR cache HIT) both protected.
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

  // Unknown route -> error page still protected.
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

test('the /preview/start redirect itself is uncacheable and framable only by the platform', async () => {
  const res = await get(`/preview/start?token=${VALID_TOKEN}`)
  assert.equal(
    res.headers.get('content-security-policy'),
    `frame-ancestors ${FRAME_ANCESTOR}`,
  )
  assert.match(res.headers.get('cache-control') || '', /no-store/)
})

test('Analytics (GTM) loads on the public site but not on preview', async () => {
  const home = await get('/')
  assert.ok(
    home.html.includes('googletagmanager.com/gtm.js'),
    'GTM present on public home',
  )

  const preview = await get('/preview', {
    cookie: `preview_token=${VALID_TOKEN}`,
  })
  assert.ok(
    !preview.html.includes('googletagmanager.com'),
    'GTM must not load on preview',
  )
})
