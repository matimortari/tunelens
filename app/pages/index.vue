<template>
  <div v-if="loggedIn" class="flex flex-col gap-8">
    <header class="flex flex-col gap-1">
      <h2>
        Your Playlists
      </h2>
      <p class="text-caption">
        Open any playlist to view its tracks as a list or raw text.
      </p>
    </header>

    <Loading v-if="playlistStore.loading && playlistStore.playlists.length === 0" />

    <Empty v-else-if="playlistStore.playlists.length === 0" message="No playlists found." icon-name="ph:playlist-bold" />

    <div v-else class="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
      <PlaylistsCard v-for="playlist in playlistStore.playlists" :key="playlist.id" :playlist="playlist" @open="openPlaylist" />
    </div>

    <PlaylistsTracklistDialog />
  </div>

  <header v-else class="flex flex-col items-center gap-4 text-center">
    <img src="/favicon.svg" alt="TuneLens" class="size-16">

    <div class="flex max-w-xl flex-col gap-4">
      <h1>
        TuneLens
      </h1>
      <p class="text-muted-foreground">
        Browse your Spotify playlists and export any tracklist as plain text.
      </p>
    </div>

    <p v-if="errorMessage" class="text-caption-danger rounded-md bg-danger/10 p-2" role="alert">
      {{ errorMessage }}
    </p>

    <button type="button" class="btn-primary" @click="signIn('spotify')">
      <icon name="simple-icons:spotify" size="20" />
      <span>Continue with Spotify</span>
    </button>
  </header>
</template>

<script setup lang="ts">
const { baseURL } = useRuntimeConfig().public
const route = useRoute()
const { loggedIn } = useUserSession()
const { signIn } = useSession()
const { dialog } = useUI()
const playlistStore = usePlaylistStore()

const errorMessage = computed(() => {
  const error = route.query.error as string | undefined
  if (!error) {
    return null
  }

  const messages: Record<string, string> = {
    spotify_oauth_failed: "Spotify sign in failed. Please try again.",
    session_expired: "Your session has expired. Please sign in again.",
    session_timeout: "You were signed out due to inactivity.",
  }

  return messages[error] || "Authentication failed. Please try again."
})

async function openPlaylist(playlist: Playlist) {
  dialog.open("tracklist", playlist)
  await playlistStore.getTracks(playlist.id).catch(() => {})
}

watch(loggedIn, async (isLoggedIn) => {
  if (!isLoggedIn) {
    playlistStore.reset()
    dialog.close("tracklist")
    return
  }

  await playlistStore.getPlaylists().catch(() => {})
}, { immediate: true })

useHead({
  title: "Playlists",
  link: [{ rel: "canonical", href: baseURL }],
  meta: [{ name: "description", content: "Browse your Spotify playlists and export any tracklist as plain text." }],
})
</script>
