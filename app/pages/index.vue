<template>
  <div v-if="loggedIn" class="flex flex-col gap-8">
    <header class="flex flex-col gap-1">
      <h2>
        Your Playlists
      </h2>
      <p class="text-caption">
        <span v-if="playlistStore.playlists.length">
          {{ visiblePlaylists.length }} {{ visiblePlaylists.length === 1 ? "playlist" : "playlists" }} ·
        </span>
        Open any playlist to view its tracks as a list or raw text.
      </p>
    </header>

    <div class="flex flex-col gap-2 md:flex-row">
      <button
        v-for="collection in collections" :key="collection.id"
        type="button" class="btn flex-1"
        @click="openCollection(collection)"
      >
        <icon :name="collection.icon" size="20" />
        <span>{{ collection.name }}</span>
      </button>
    </div>

    <Loading v-if="playlistStore.loading && playlistStore.playlists.length === 0" />

    <Empty v-else-if="playlistStore.playlists.length === 0" message="No playlists found." icon-name="tabler:playlist" />

    <div v-else class="flex flex-col gap-4">
      <div class="flex flex-col gap-2 md:flex-row">
        <input v-model="search" type="search" placeholder="Search playlists..." aria-label="Search playlists">
        <select v-model="owner" class="md:w-48" aria-label="Filter by owner">
          <option value="all">
            All playlists
          </option>
          <option value="mine">
            Mine
          </option>
          <option value="others">
            By others
          </option>
        </select>
        <select v-model="sort" class="md:w-48" aria-label="Sort playlists">
          <option value="spotify">
            Spotify order
          </option>
          <option value="name">
            Name
          </option>
          <option value="tracks">
            Most tracks
          </option>
          <option value="owner">
            Owner
          </option>
        </select>
      </div>

      <Empty v-if="visiblePlaylists.length === 0" message="No playlists match your filters." icon-name="tabler:search" />

      <div v-else class="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        <PlaylistsCard v-for="playlist in visiblePlaylists" :key="playlist.id" :playlist="playlist" @open="openPlaylist" />
      </div>
    </div>

    <PlaylistsTracklistDialog />
  </div>

  <header v-else class="flex flex-col items-center gap-4 text-center">
    <img src="/favicon.svg" alt="TuneLens" class="size-16">

    <div class="flex max-w-xl flex-col gap-4">
      <h1 class="font-display font-normal">
        TuneLens
      </h1>
      <p class="text-muted-foreground">
        Search, edit, and reorder your Spotify playlists, revisit your listening, and create covers from album artwork.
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
const { loggedIn, user } = useUserSession()
const { signIn } = useSession()
const { dialog } = useUI()
const playlistStore = usePlaylistStore()
const search = ref("")
const owner = ref<"all" | "mine" | "others">("all")
const sort = ref<"spotify" | "name" | "tracks" | "owner">("spotify")

const comparePlaylists = {
  spotify: () => 0,
  name: (a: Playlist, b: Playlist) => a.name.localeCompare(b.name),
  tracks: (a: Playlist, b: Playlist) => b.tracksTotal - a.tracksTotal,
  owner: (a: Playlist, b: Playlist) => a.ownerName.localeCompare(b.ownerName),
}

const collections = [
  { id: "liked", name: "Liked Songs", description: "Songs you saved to your library.", icon: "tabler:heart" },
  { id: "top", name: "Top Tracks", description: "Ranked by Spotify. Play counts are not available.", icon: "tabler:chart-bar" },
  { id: "recent", name: "Recently Played", description: "Your last 50 plays.", icon: "tabler:history" },
].map(item => ({ ...item, image: null, tracksTotal: 0, ownerName: "", isPublic: null, ownerId: null, externalUrl: null, snapshotId: null }))

const visiblePlaylists = computed(() => {
  const query = search.value.trim().toLowerCase()
  return playlistStore.playlists.filter(playlist => owner.value === "all" || (playlist.ownerId === user.value?.id) === (owner.value === "mine")).filter(playlist => [playlist.name, playlist.description, playlist.ownerName].some(text => text.toLowerCase().includes(query))).sort(comparePlaylists[sort.value])
})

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

async function openCollection(collection: Playlist) {
  dialog.open("tracklist", collection)
  await playlistStore.getTracks(collection.id, `/api/spotify/me/${collection.id}`).catch(() => {})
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
  title: "Organize Your Spotify Playlists",
  link: [{ rel: "canonical", href: baseURL }],
  meta: [{ name: "description", content: "TuneLens is a Spotify playlist organizer that helps you search, edit, and reorder your playlists, revisit your listening, and create covers." }],
})
</script>
