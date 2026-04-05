<template>
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>

  <ClientOnly>
    <Toast />
    <ConfirmDialog />
  </ClientOnly>
</template>

<script setup lang="ts">
const { public: { baseURL } } = useRuntimeConfig()
useSession()

useHead({
  htmlAttrs: { lang: "en" },
  link: [{ rel: "icon", href: "/favicon.svg" }],
  titleTemplate: "%s – TuneLens",
  meta: [
    { name: "description", content: "Browse your Spotify playlists and export any tracklist as plain text." },
    { name: "viewport", content: "width=device-width, initial-scale=1" },
    { property: "og:type", content: "website" },
    { property: "og:image", content: `${baseURL}/og-image.png` },
  ],
})
</script>
