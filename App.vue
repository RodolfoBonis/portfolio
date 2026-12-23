<template>
  <div class="min-h-screen bg-[var(--bg-primary)] text-[var(--text-secondary)] grain">
    <NuxtPage />
  </div>
</template>

<script setup>
useHead({
  htmlAttrs: { lang: 'pt-BR' },
})

// GTM lives in a shared composable so it also covers error.vue (which
// replaces App.vue on a fatal error) and is skipped on preview routes.
useSiteAnalytics()
</script>
