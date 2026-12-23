<template>
  <div>
    <PreviewBanner />
    <PortfolioSections
      :profile="profile"
      :projects="projects"
      :experiences="experiences"
      :stacks="stacks"
      :lang="lang"
    />
  </div>
</template>

<script setup>
import { useRequestFetch } from 'nuxt/app'
import { usePortfolio } from '~/composables/usePortfolio'
import { isPreviewPath } from '~/shared/preview'

// Dedicated preview surface. @nuxtjs/i18n localizes this file into two
// routes via prefix_except_default:
//   /preview      → pt-BR
//   /en/preview   → en
// Both are forced out of the shared cache and marked noindex in
// nuxt.config routeRules + server/middleware/security-headers.ts, so
// draft content never reaches the public SWR cache and never gets
// indexed. The same middleware relaxes frame-ancestors to the platform
// origin so this is the only surface that can be embedded in an iframe.
const { locale } = useI18n()
const lang = computed(() => (locale.value === 'en' ? 'en' : 'pt-BR'))
const route = useRoute()

// Theme comes from the start link (?theme=dark|light). Anything else
// falls back to the site default (dark). Validated against a fixed set
// so a crafted query can't inject an arbitrary class.
const theme = computed(() =>
  route.query.theme === 'light' ? 'light' : 'dark',
)

// Force the requested theme for the SSR render (the CSS keys off the
// html.dark / html.light class) and keep color-mode in sync for the
// client so the in-page toggle starts from the right state.
const colorMode = useColorMode()
colorMode.preference = theme.value

// Draft fetch. useRequestFetch() forwards the incoming request's
// headers — including the httpOnly `preview_token` cookie — to the
// internal /api/portfolio proxy during SSR. `cache: 'no-store'` keeps
// the browser from reusing a previously-cached PUBLIC response for the
// preview fetch. On the client useRequestFetch behaves like $fetch and
// the browser attaches the cookie itself.
const previewFetch = useRequestFetch()
const { data } = await useAsyncData(
  `preview-portfolio-${lang.value}`,
  async () => {
    const api = usePortfolio(previewFetch, { cache: 'no-store' })
    const [profile, projects, experiences, stacks] = await Promise.all([
      api.getProfile(lang.value).catch(() => null),
      api.getProjects(lang.value).catch(() => []),
      api.getExperiences(lang.value).catch(() => []),
      api.getStacks(lang.value).catch(() => []),
    ])
    return { profile, projects, experiences, stacks }
  },
  { watch: [lang], server: true },
)

const profile = computed(() => data.value?.profile ?? null)
const projects = computed(() => data.value?.projects ?? [])
const experiences = computed(() => data.value?.experiences ?? [])
const stacks = computed(() => data.value?.stacks ?? [])

// Hard no-index as defence in depth alongside the X-Robots-Tag header.
// Force the theme class on <html> so the first paint already matches.
useHead({
  htmlAttrs: { class: theme, lang: locale.value },
  meta: [{ name: 'robots', content: 'noindex, nofollow' }],
  title:
    locale.value === 'en'
      ? 'Preview — Rodolfo De Bonis'
      : 'Prévia — Rodolfo De Bonis',
})

// Any link that would navigate the iframe OUT of the preview (a blog
// post, a tag page, an external site) must open in a new tab with
// `noopener` — otherwise the iframe lands on a public page protected by
// X-Frame-Options: DENY and the reviewer sees "refused to connect".
// In-page anchors (#about, #hero, …) are left alone so they scroll
// within the preview. Capture phase + stopPropagation so this runs
// before NuxtLink's own SPA click handler.
function onDocumentClick(e) {
  if (e.defaultPrevented || e.button !== 0) return
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
  const anchor = e.target.closest?.('a[href]')
  if (!anchor || anchor.hasAttribute('download')) return
  const href = anchor.getAttribute('href')
  if (!href || href.startsWith('#')) return
  let url
  try {
    url = new URL(anchor.href, window.location.href)
  } catch {
    return
  }
  // mailto:, tel: and the like never navigate the frame.
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return
  const leavesPreview =
    url.origin !== window.location.origin || !isPreviewPath(url.pathname)
  if (leavesPreview) {
    e.preventDefault()
    e.stopPropagation()
    window.open(url.href, '_blank', 'noopener')
  }
}

onMounted(() => document.addEventListener('click', onDocumentClick, true))
onBeforeUnmount(() =>
  document.removeEventListener('click', onDocumentClick, true),
)
</script>
