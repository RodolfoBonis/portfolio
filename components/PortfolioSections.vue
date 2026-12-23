<template>
  <div>
    <MainHeader />
    <main>
      <Hero :profile="profile" />
      <About :profile="profile" />
      <Stacks :stacks="stacks" />
      <Projects :projects="projects" />
      <!-- Latest posts widget feeds off the active locale so a PT
           visitor on /en still sees EN summaries via the same
           composable as the /en/blog list page. -->
      <BlogLatestPosts :lang="lang === 'en' ? 'en' : 'pt-BR'" :limit="3" />
      <Experience :experiences="experiences" />
      <Contact :profile="profile" />
    </main>
  </div>
</template>

<script setup>
/**
 * Shared presentation of the portfolio homepage. Pure props — no data
 * fetching — so both the public `/` (cacheable, live data) and the
 * uncached `/preview` route (draft data) render byte-identical markup
 * from the same component. Keeping the markup in one place means the
 * preview can never visually drift from production.
 */
defineProps({
  profile: { type: Object, default: null },
  projects: { type: Array, default: () => [] },
  experiences: { type: Array, default: () => [] },
  stacks: { type: Array, default: () => [] },
  // Active locale, used only to pick the blog-widget language.
  lang: { type: String, default: 'pt-BR' },
})
</script>
