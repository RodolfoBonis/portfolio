import { useHead, useRoute } from 'nuxt/app'
import { isPreviewPath } from '~/shared/preview'

/**
 * Google Tag Manager, applied from a single place so it is present on
 * BOTH the normal app (`App.vue`) and the error page (`error.vue`) —
 * `error.vue` replaces `App.vue` on a fatal error, so Analytics lived
 * only on happy-path pages before. Error pages carried GTM on `main`;
 * this restores that.
 *
 * Order matters and is asserted by the tests: the seeded `dataLayer`
 * push with the `gtm.js` event (the event that actually triggers the
 * page view — see #316) MUST come before the external loader, exactly
 * once, and the `<noscript>` fallback must be present.
 *
 * Preview routes opt out entirely: preview visits must never reach
 * Analytics. The check is case-insensitive (shared with the security
 * headers) so `/Preview` can't sneak a tracked hit in.
 */
export function useSiteAnalytics() {
  const route = useRoute()

  useHead(() =>
    isPreviewPath(route.path)
      ? {}
      : {
          script: [
            {
              key: 'gtm-datalayer',
              innerHTML:
                "window.dataLayer=window.dataLayer||[];window.dataLayer.push({'gtm.start':Date.now(),event:'gtm.js'});",
            },
            {
              key: 'gtm-loader',
              src: 'https://www.googletagmanager.com/gtm.js?id=GTM-PKXGMS9W',
              async: true,
              defer: true,
              tagPosition: 'bodyClose',
            },
          ],
          noscript: [
            {
              key: 'gtm-noscript',
              innerHTML: `<iframe src="https://www.googletagmanager.com/ns.html?id=GTM-PKXGMS9W" height="0" width="0" style="display:none;visibility:hidden"></iframe>`,
              tagPosition: 'bodyOpen',
            },
          ],
        },
  )
}
