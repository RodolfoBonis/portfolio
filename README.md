# public_portfolio

| CI                                                                                                                                                        | Quality Gate                                                                                                                                                                                                                                                                                                      | Coverage                                                                                                                                                                                                                                                                                           | Security Rating                                                                                                                                                                                                                                                                                                  |
| --------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [![CI](https://github.com/RodolfoBonis/portfolio/actions/workflows/ci.yml/badge.svg)](https://github.com/RodolfoBonis/portfolio/actions/workflows/ci.yml) | [![Quality Gate Status](https://sonar.rodolfodebonis.com.br/api/project_badges/measure?project=RodolfoBonis_portfolio_AZTSs9HAf2n1LhShe2Zc&metric=alert_status&token=sqb_eec9ca29594221e23842101354ed82a4f26baa68)](https://sonar.rodolfodebonis.com.br/dashboard?id=RodolfoBonis_portfolio_AZTSs9HAf2n1LhShe2Zc) | [![Coverage](https://sonar.rodolfodebonis.com.br/api/project_badges/measure?project=RodolfoBonis_portfolio_AZTSs9HAf2n1LhShe2Zc&metric=coverage&token=sqb_eec9ca29594221e23842101354ed82a4f26baa68)](https://sonar.rodolfodebonis.com.br/dashboard?id=RodolfoBonis_portfolio_AZTSs9HAf2n1LhShe2Zc) | [![Security Rating](https://sonar.rodolfodebonis.com.br/api/project_badges/measure?project=RodolfoBonis_portfolio_AZTSs9HAf2n1LhShe2Zc&metric=security_rating&token=sqb_eec9ca29594221e23842101354ed82a4f26baa68)](https://sonar.rodolfodebonis.com.br/dashboard?id=RodolfoBonis_portfolio_AZTSs9HAf2n1LhShe2Zc) |

| Reliability Rating                                                                                                                                                                                                                                                                                                     | Maintainability Rating                                                                                                                                                                                                                                                                                               | Code Smells                                                                                                                                                                                                                                                                                              | Bugs                                                                                                                                                                                                                                                                                       | Vulnerabilities                                                                                                                                                                                                                                                                                                  |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [![Reliability Rating](https://sonar.rodolfodebonis.com.br/api/project_badges/measure?project=RodolfoBonis_portfolio_AZTSs9HAf2n1LhShe2Zc&metric=reliability_rating&token=sqb_eec9ca29594221e23842101354ed82a4f26baa68)](https://sonar.rodolfodebonis.com.br/dashboard?id=RodolfoBonis_portfolio_AZTSs9HAf2n1LhShe2Zc) | [![Maintainability Rating](https://sonar.rodolfodebonis.com.br/api/project_badges/measure?project=RodolfoBonis_portfolio_AZTSs9HAf2n1LhShe2Zc&metric=sqale_rating&token=sqb_eec9ca29594221e23842101354ed82a4f26baa68)](https://sonar.rodolfodebonis.com.br/dashboard?id=RodolfoBonis_portfolio_AZTSs9HAf2n1LhShe2Zc) | [![Code Smells](https://sonar.rodolfodebonis.com.br/api/project_badges/measure?project=RodolfoBonis_portfolio_AZTSs9HAf2n1LhShe2Zc&metric=code_smells&token=sqb_eec9ca29594221e23842101354ed82a4f26baa68)](https://sonar.rodolfodebonis.com.br/dashboard?id=RodolfoBonis_portfolio_AZTSs9HAf2n1LhShe2Zc) | [![Bugs](https://sonar.rodolfodebonis.com.br/api/project_badges/measure?project=RodolfoBonis_portfolio_AZTSs9HAf2n1LhShe2Zc&metric=bugs&token=sqb_eec9ca29594221e23842101354ed82a4f26baa68)](https://sonar.rodolfodebonis.com.br/dashboard?id=RodolfoBonis_portfolio_AZTSs9HAf2n1LhShe2Zc) | [![Vulnerabilities](https://sonar.rodolfodebonis.com.br/api/project_badges/measure?project=RodolfoBonis_portfolio_AZTSs9HAf2n1LhShe2Zc&metric=vulnerabilities&token=sqb_eec9ca29594221e23842101354ed82a4f26baa68)](https://sonar.rodolfodebonis.com.br/dashboard?id=RodolfoBonis_portfolio_AZTSs9HAf2n1LhShe2Zc) |

## Build Setup

```bash
# install dependencies
$ yarn install

# serve with hot reload at localhost:3000
$ yarn dev

# build for production and launch server
$ yarn build
$ yarn start

# generate static project
$ yarn generate
```

For detailed explanation on how things work, check out the [documentation](https://nuxtjs.org).

## Special Directories

You can create the following extra directories, some of which have special behaviors. Only `pages` is required; you can delete them if you don't want to use their functionality.

### `assets`

The assets directory contains your uncompiled assets such as Stylus or Sass files, images, or fonts.

More information about the usage of this directory in [the documentation](https://nuxtjs.org/docs/2.x/directory-structure/assets).

### `components`

The components directory contains your Vue.js components. Components make up the different parts of your page and can be reused and imported into your pages, layouts and even other components.

More information about the usage of this directory in [the documentation](https://nuxtjs.org/docs/2.x/directory-structure/components).

### `layouts`

Layouts are a great help when you want to change the look and feel of your Nuxt app, whether you want to include a sidebar or have distinct layouts for mobile and desktop.

More information about the usage of this directory in [the documentation](https://nuxtjs.org/docs/2.x/directory-structure/layouts).

### `pages`

This directory contains your application views and routes. Nuxt will read all the `*.vue` files inside this directory and setup Vue Router automatically.

More information about the usage of this directory in [the documentation](https://nuxtjs.org/docs/2.x/get-started/routing).

### `plugins`

The plugins directory contains JavaScript plugins that you want to run before instantiating the root Vue.js Application. This is the place to add Vue plugins and to inject functions or constants. Every time you need to use `Vue.use()`, you should create a file in `plugins/` and add its path to plugins in `nuxt.config.js`.

More information about the usage of this directory in [the documentation](https://nuxtjs.org/docs/2.x/directory-structure/plugins).

### `static`

This directory contains your static files. Each file inside this directory is mapped to `/`.

Example: `/static/robots.txt` is mapped as `/robots.txt`.

More information about the usage of this directory in [the documentation](https://nuxtjs.org/docs/2.x/directory-structure/static).

### `store`

This directory contains your Vuex store files. Creating a file in this directory automatically activates Vuex.

More information about the usage of this directory in [the documentation](https://nuxtjs.org/docs/2.x/directory-structure/store).

## Preview mode (CMS drafts)

The platform (`lab.rodolfodebonis.com.br`) embeds a live preview of the
portfolio in an iframe so a reviewer can see the **working draft** before
publishing. Drafts are served only on dedicated, uncached, `noindex` routes
and never touch the public page or its shared cache.

### Entry point

`GET /preview/start`

| Param   | Required | Values                      | Default | Notes                                                                 |
| ------- | -------- | --------------------------- | ------- | --------------------------------------------------------------------- |
| `token` | yes      | the raw preview token       | —       | 32-byte random token minted by the CMS (sha256 stored, max 24 h).     |
| `lang`  | no       | `pt-BR`, `en`               | `pt-BR` | Chooses the preview route (`/preview` or `/en/preview`).              |
| `theme` | no       | `dark`, `light`             | `dark`  | Forces the color theme for the render.                                |

Behavior:

1. Validates `token` against the CMS (`/v1/public/portfolio/preview-check`).
2. On success, sets an httpOnly `preview_token` cookie — `Secure`,
   `SameSite=Lax`, `max-age` = the token's remaining lifetime, `path=/`.
3. `302` redirects to the in-site preview route: `/preview?theme=…` (pt-BR) or
   `/en/preview?theme=…` (en). The target is always an in-site path built from
   the allow-listed `lang`/`theme`, so the endpoint can't be used as an open
   redirect.

Responses: missing token → `400`; invalid/expired token → `404` (no cookie, no
hint that a token ever existed).

### Preview routes

- `/preview` (pt-BR) and `/en/preview` (en).
- `Cache-Control: private, no-store` (never cached by Nitro, the browser or a
  CDN), `X-Robots-Tag: noindex, nofollow`.
- Embeddable **only** by the origin in `PREVIEW_FRAME_ANCESTOR` via
  `Content-Security-Policy: frame-ancestors …` (no `X-Frame-Options`).
- Draft content is fetched with the visitor's cookie forwarded to the CMS
  during SSR, so the working draft is rendered server-side on first paint.

### Exit

`GET /preview/exit` clears the cookie and redirects to `/`. (Rendered as the
"Sair"/"Exit" button in the on-page preview banner.)

### Embedding from the platform

```html
<iframe
  src="https://rodolfodebonis.com.br/preview/start?token=<raw-token>&lang=en&theme=light"
></iframe>
```

The portfolio (`rodolfodebonis.com.br`) and the platform
(`lab.rodolfodebonis.com.br`) share the registrable domain
`rodolfodebonis.com.br`, so the `SameSite=Lax` cookie is sent on the iframe's
same-site navigation. Only the preview routes may be framed; every other route
(including cached pages and error pages) sends `X-Frame-Options: DENY` +
`frame-ancestors 'none'`.

### Environment

| Var                     | Default                                | Purpose                                               |
| ----------------------- | -------------------------------------- | ----------------------------------------------------- |
| `PREVIEW_FRAME_ANCESTOR`| `https://lab.rodolfodebonis.com.br`    | The single origin allowed to embed the preview.       |
| `PORTFOLIO_API_URL`     | —                                      | RbLab public API, portfolio content (required).       |
| `BLOG_API_URL`          | —                                      | RbLab public API, blog content (required).            |
| `BLOG_TENANT_ID`        | —                                      | Tenant id injected into CMS requests (required).      |

### Analytics

Preview visits are **not** counted: GTM is skipped on `/preview` and
`/en/preview`.

### Tests

`npm run test:e2e` builds the app and runs the integration suite
(`tests/preview.test.mjs`) against the production build with a fake CMS:
cookie/no-cookie/expired-token flows, draft isolation across interleaved
visitors on `/` and `/en`, and the iframe headers per route type. The build
step must run first because SWR caching only behaves like production there.
