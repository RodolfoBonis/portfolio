// Without BLOG_API_URL / PORTFOLIO_API_URL the site must say so (503) instead of
// calling some default API, while the feed and the sitemap keep responding.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import { after, before, test } from 'node:test'

let app
let baseUrl

before(async () => {
  const probe = createServer()
  await new Promise((r) => probe.listen(0, '127.0.0.1', r))
  const { port } = probe.address()
  await new Promise((r) => probe.close(r))
  baseUrl = `http://127.0.0.1:${port}`

  const env = {
    ...process.env,
    NODE_ENV: 'production',
    HOST: '127.0.0.1',
    PORT: String(port),
    NITRO_PORT: String(port),
    BLOG_TENANT_ID: 'test-tenant',
  }
  delete env.BLOG_API_URL
  delete env.PORTFOLIO_API_URL
  app = spawn(process.execPath, ['.output/server/index.mjs'], { env, stdio: 'ignore' })

  const deadline = Date.now() + 30_000
  for (;;) {
    try {
      await (await fetch(`${baseUrl}/feed.xml`)).text()
      break
    } catch {
      if (Date.now() > deadline) throw new Error('app server did not start')
      await new Promise((r) => setTimeout(r, 300))
    }
  }
})

after(() => app?.kill('SIGKILL'))

for (const path of ['/api/blog/posts', '/api/portfolio/profile']) {
  test(`${path} answers 503 when its API address is missing`, async () => {
    assert.equal((await fetch(`${baseUrl}${path}`)).status, 503)
  })
}

for (const path of ['/feed.xml', '/sitemap.xml']) {
  test(`${path} still answers without the API address`, async () => {
    const response = await fetch(`${baseUrl}${path}`)
    assert.equal(response.status, 200)
    assert.match(await response.text(), /<\?xml/)
  })
}
