<template>
  <div class="min-h-screen bg-[var(--bg-primary)] text-[var(--text-secondary)] grain">
    <NuxtPage />
  </div>
</template>

<script setup>
const route = useRoute()

// Preview routes (/preview and /en/preview, localized by i18n) are a
// private review surface: no Analytics and the PreviewBanner is
// rendered by the page itself. Everything else is the public site.
const isPreview = computed(() => /^\/(?:en\/)?preview(?:\/|$)/.test(route.path))

useHead({
  htmlAttrs: { lang: 'pt-BR' },
})

// GTM lives here (not in nuxt.config) so it can be skipped on preview
// routes — preview visits must not be counted in Analytics. On the
// public site the tags are byte-for-byte what they were in app.head:
// the deferred external loader + the seeded dataLayer with the gtm.js
// event (the event that actually triggers the page view, per #316),
// plus the <noscript> fallback iframe.
useHead(
  computed(() =>
    isPreview.value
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
  ),
)
</script>
