<template>
  <Dialog :is-open="dialog.isOpen('tracklist')" :title="title" @update:is-open="dialog.close('tracklist')">
    <div class="flex w-full flex-col gap-2 md:w-2xl">
      <p v-if="playlist?.description" class="text-caption">
        {{ playlist.description }}
      </p>

      <div class="navigation-group justify-between">
        <div class="navigation-group">
          <button type="button" class="btn" :class="viewMode === 'list' ? 'btn-primary' : ''" @click="viewMode = 'list'">
            List
          </button>
          <button type="button" class="btn" :class="viewMode === 'raw' ? 'btn-primary' : ''" @click="viewMode = 'raw'">
            Raw
          </button>
          <button type="button" class="btn" :class="viewMode === 'cover' ? 'btn-primary' : ''" @click="viewMode = 'cover'">
            Cover
          </button>
        </div>

        <button v-if="viewMode === 'raw' && rawTracklist" type="button" class="btn-ghost" @click="handleCopy">
          <icon :name="copied ? 'ph:check-bold' : 'ph:copy-bold'" size="20" />
          <span>Copy</span>
        </button>
      </div>

      <select v-if="playlist?.id === 'top'" v-model="range" aria-label="Time range" @change="reloadTop">
        <option value="short_term">
          Last 4 weeks
        </option>
        <option value="medium_term">
          Last 6 months
        </option>
        <option value="long_term">
          Last year
        </option>
      </select>

      <p v-if="playlistStore.tracks.length" class="text-caption">
        {{ playlistStore.tracks.length }} {{ playlistStore.tracks.length === 1 ? "track" : "tracks" }} · {{ totalDuration }}
      </p>

      <div v-if="viewMode !== 'cover' && playlistStore.tracks.length" class="flex flex-col gap-2 md:flex-row">
        <input v-model="search" type="search" placeholder="Search tracks..." aria-label="Search tracks">
        <select v-model="sort" class="md:w-48" aria-label="Sort tracks">
          <option value="playlist">
            Default order
          </option>
          <option value="title">
            Title
          </option>
          <option value="artist">
            Artist
          </option>
          <option value="album">
            Album
          </option>
          <option v-if="playlist?.id !== 'top' && playlist?.id !== 'recent'" value="added">
            Recently added
          </option>
          <option value="longest">
            Longest
          </option>
        </select>
      </div>

      <p v-if="playlistStore.loadingTracks" class="text-caption">
        Loading tracklist...
      </p>

      <Empty v-else-if="playlistStore.tracks.length === 0" :message="isCollection ? 'No tracks found.' : 'This playlist has no tracks.'" icon-name="ph:music-notes-bold" />

      <PlaylistsCoverSuggestion v-else-if="viewMode === 'cover' && playlist" :playlist="playlist" :tracks="playlistStore.tracks" />

      <p v-else-if="visibleTracks.length === 0" class="text-caption">
        No tracks match your search.
      </p>

      <ul v-else-if="viewMode === 'list'" class="card scroll-area max-h-[55vh] space-y-2 overflow-y-auto p-2">
        <li v-for="track in visibleTracks" :key="`${track.id}-${track.position}`" class="flex items-center gap-2 rounded-lg p-2">
          <img
            v-if="track.image" :src="track.image"
            :alt="`Cover art for ${track.name}`" loading="lazy"
            class="size-10 shrink-0 rounded-md object-cover"
          >
          <div v-else class="flex size-10 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
            <icon name="ph:music-note-bold" size="20" />
          </div>
          <div class="flex min-w-0 flex-1 flex-col">
            <span class="truncate text-sm font-semibold">{{ track.position }}. {{ track.name }}</span>
            <span class="text-caption truncate text-xs!">{{ track.artists.join(", ") || "Unknown Artist" }}{{ track.album ? ` · ${track.album}` : "" }}</span>
          </div>
          <div class="text-caption flex shrink-0 flex-col items-end text-xs!">
            <span>{{ formatDuration(track.durationMs) }}</span>
            <span v-if="playlist?.id === 'recent'">{{ formatDate(track.addedAt) }}</span>
          </div>
          <nuxt-link
            v-if="track.externalUrl" :to="track.externalUrl"
            target="_blank" class="btn-ghost"
            aria-label="Open in Spotify"
          >
            <icon name="simple-icons:spotify" size="20" />
          </nuxt-link>
        </li>
      </ul>

      <textarea v-else class="scroll-area h-[55vh] w-full resize-none font-mono text-xs" :value="rawTracklist" readonly />
    </div>
  </Dialog>
</template>

<script setup lang="ts">
const { dialog } = useUI()
const playlistStore = usePlaylistStore()
const viewMode = ref<"list" | "raw" | "cover">("list")
const copied = ref(false)
const search = ref("")
const sort = ref<"playlist" | "title" | "artist" | "album" | "added" | "longest">("playlist")
const range = ref("medium_term")

const compareTracks = {
  playlist: () => 0,
  title: (a: PlaylistTrack, b: PlaylistTrack) => a.name.localeCompare(b.name),
  artist: (a: PlaylistTrack, b: PlaylistTrack) => a.artists.join(", ").localeCompare(b.artists.join(", ")),
  album: (a: PlaylistTrack, b: PlaylistTrack) => (a.album ?? "").localeCompare(b.album ?? ""),
  added: (a: PlaylistTrack, b: PlaylistTrack) => (b.addedAt ?? "").localeCompare(a.addedAt ?? ""),
  longest: (a: PlaylistTrack, b: PlaylistTrack) => b.durationMs - a.durationMs,
}

const playlist = computed(() => dialog.data("tracklist"))
const isCollection = computed(() => ["liked", "top", "recent"].includes(playlist.value?.id ?? ""))
const title = computed(() => playlist.value?.name ?? "Tracklist")
const totalDuration = computed(() => formatTotalDuration(playlistStore.tracks.reduce((sum, track) => sum + track.durationMs, 0)))
const visibleTracks = computed(() => playlistStore.tracks.map((track, index) => ({ ...track, position: index + 1 })).filter(track => [track.name, ...track.artists, track.album ?? ""].some(text => text.toLowerCase().includes(search.value.trim().toLowerCase()))).sort(compareTracks[sort.value]))
const rawTracklist = computed(() => visibleTracks.value.map(track => `${track.artists.join(", ") || "Unknown Artist"} - ${track.name}`).join("\n"))

async function reloadTop() {
  await playlistStore.getTracks("top", `/api/spotify/me/top?range=${range.value}`).catch(() => {})
}

async function handleCopy() {
  await navigator.clipboard.writeText(rawTracklist.value)
  copied.value = true
  setTimeout(() => copied.value = false, 2000)
}

watch(() => dialog.isOpen("tracklist"), (isOpen) => {
  if (isOpen) {
    viewMode.value = "list"
    search.value = ""
    sort.value = "playlist"
    range.value = "medium_term"
  }
})
</script>
