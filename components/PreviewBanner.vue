<template>
  <Teleport to="body">
    <aside
      v-if="active"
      class="fixed top-0 left-0 right-0 z-[60] bg-[var(--accent)] text-[var(--bg-primary)] shadow-lg"
    >
      <div class="section-container py-2 flex items-center justify-between gap-4 text-sm mono">
        <div class="flex items-center gap-2 truncate">
          <span class="material-icons text-base">visibility</span>
          <span class="font-semibold uppercase tracking-wider text-xs">preview</span>
          <span class="truncate">{{ message }}</span>
        </div>
        <!-- "Sair" clears the cookie and lands on `/` — a public page
             that sends X-Frame-Options: DENY. Inside the platform's
             iframe that would show "refused to connect", so hide it
             there; it stays available when the preview is opened
             directly in a tab. -->
        <a
          v-if="!inIframe"
          href="/preview/exit"
          class="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-wider hover:underline shrink-0"
        >
          {{ exitLabel }}
          <span class="material-icons text-sm">logout</span>
        </a>
      </div>
    </aside>
  </Teleport>
</template>

<script setup>
import { useRequestEvent } from 'nuxt/app'

// Whether a preview token cookie is present is decided server-side
// (the cookie is httpOnly, so the client can never read it). We seed
// the result into useState during SSR so the value is carried in the
// payload and reused on hydration — no mismatch and no flicker, unlike
// reading the (absent) cookie again on the client.
const active = useState('preview-active', () => {
  const event = useRequestEvent()
  if (!event) return false
  const cookie = event.node.req.headers?.cookie ?? ''
  return /(?:^|;\s*)preview_token=/.test(cookie)
})

// Detect embedding so we can hide the exit affordance inside the iframe.
// Client-only: on the server we can't know, and rendering the link in
// SSR is harmless (it's removed on hydration when embedded).
const inIframe = ref(false)
onMounted(() => {
  try {
    inIframe.value = window.self !== window.top
  } catch {
    // Cross-origin access to window.top throws → we are framed.
    inIframe.value = true
  }
})

const { locale } = useI18n()
const message = computed(() =>
  locale.value === 'en'
    ? 'Drafts visible until your token expires.'
    : 'Rascunhos visíveis até o token expirar.',
)
const exitLabel = computed(() => (locale.value === 'en' ? 'Exit' : 'Sair'))
</script>
