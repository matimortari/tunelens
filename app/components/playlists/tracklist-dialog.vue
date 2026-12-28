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

      <div v-if="viewMode === 'list' && selected.length && !playlistStore.loadingTracks" class="flex flex-wrap items-center gap-2">
        <span class="text-caption">{{ selected.length }} selected</span>
        <button type="button" class="btn-ghost" :disabled="playlistStore.updatingTracks" @click="selectAll">
          Select all
        </button>
        <button type="button" class="btn-ghost" :disabled="playlistStore.updatingTracks" @click="selected = []">
          Clear
        </button>
        <select
          v-model="target" class="min-w-40 flex-1"
          aria-label="Playlist to add to" :disabled="playlistStore.updatingTracks"
        >
          <option value="" disabled>
            Add to playlist...
          </option>
          <option v-for="item in targets" :key="item.id" :value="item.id">
            {{ item.name }}
          </option>
        </select>
        <button type="button" class="btn" :disabled="!target || playlistStore.updatingTracks" @click="addSelected">
          Add
        </button>
        <template v-if="isOwner && sort === 'playlist' && !search.trim() && selected.length === 1">
          <button
            type="button" class="btn-ghost"
            aria-label="Move up" :disabled="playlistStore.updatingTracks || selected[0] === 1"
            @click="move(selected[0]!, playlistStore.tracks[selected[0]! - 2]!.position!)"
          >
            <icon name="ph:arrow-up-bold" size="20" />
          </button>
          <button
            type="button" class="btn-ghost"
            aria-label="Move down" :disabled="playlistStore.updatingTracks || selected[0] === playlistStore.tracks.length"
            @click="move(selected[0]!, playlistStore.tracks[selected[0]!]!.position! + 1)"
          >
            <icon name="ph:arrow-down-bold" size="20" />
          </button>
        </template>
        <button
          v-if="isOwner" type="button"
          class="btn-danger" :disabled="playlistStore.updatingTracks"
          @click="removeSelected"
        >
          Remove
        </button>
      </div>

      <p v-if="playlistStore.loadingTracks" class="text-caption">
        Loading tracklist...
      </p>

      <Empty v-else-if="playlistStore.tracks.length === 0" :message="isCollection ? 'No tracks found.' : 'This playlist has no tracks.'" icon-name="ph:music-notes-bold" />

      <PlaylistsCoverSuggestion v-else-if="viewMode === 'cover' && playlist" :playlist="playlist" :tracks="playlistStore.tracks" />

      <p v-else-if="visibleTracks.length === 0" class="text-caption">
        No tracks match your search.
      </p>

      <ul
        v-else-if="viewMode === 'list'" class="card scroll-area max-h-[55vh] space-y-2 overflow-y-auto p-2"
        @dragover="dragged !== null && $event.preventDefault()" @drop.prevent="drop"
      >
        <li
          v-for="track in visibleTracks" :key="`${track.id}-${track.number}`"
          class="flex items-center gap-2 rounded-lg p-2" :class="[canReorder ? 'cursor-grab' : '', over === track.number && dragged !== track.number ? 'bg-muted' : '']"
          :draggable="canReorder" @dragstart="dragged = track.number"
          @dragover="dragged !== null && (over = track.number)"
          @dragend="dragged = null; over = null"
        >
          <input
            v-model="selected" type="checkbox"
            class="shrink-0" :value="track.number"
            :aria-label="`Select ${track.name}`" :disabled="!track.selectable"
          >
          <img
            v-if="track.image" :src="track.image"
            :alt="`Cover art for ${track.name}`" loading="lazy"
            class="size-10 shrink-0 rounded-md object-cover"
          >
          <div v-else class="flex size-10 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
            <icon name="ph:music-note-bold" size="20" />
          </div>
          <div class="flex min-w-0 flex-1 flex-col">
            <span class="truncate text-sm font-semibold">{{ track.number }}. {{ track.name }}</span>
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
const { dialog, toast, confirm } = useUI()
const { user } = useUserSession()
const playlistStore = usePlaylistStore()
const viewMode = ref<"list" | "raw" | "cover">("list")
const copied = ref(false)
const search = ref("")
const sort = ref<"playlist" | "title" | "artist" | "album" | "added" | "longest">("playlist")
const range = ref("medium_term")
const selected = ref<number[]>([])
const target = ref("")
const dragged = ref<number | null>(null)
const over = ref<number | null>(null)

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
const visibleTracks = computed(() => playlistStore.tracks.map((track, index) => ({ ...track, number: index + 1, selectable: !!track.uri && !track.uri.startsWith("spotify:local:") })).filter(track => [track.name, ...track.artists, track.album ?? ""].some(text => text.toLowerCase().includes(search.value.trim().toLowerCase()))).sort(compareTracks[sort.value]))
const isOwner = computed(() => playlist.value?.ownerId === user.value?.id)
const canReorder = computed(() => isOwner.value && sort.value === "playlist" && !search.value.trim() && !playlistStore.updatingTracks)
const targets = computed(() => playlistStore.playlists.filter(item => item.ownerId === user.value?.id && item.id !== playlist.value?.id))
const rawTracklist = computed(() => visibleTracks.value.map(track => `${track.artists.join(", ") || "Unknown Artist"} - ${track.name}`).join("\n"))

async function reloadTop() {
  await playlistStore.getTracks("top", `/api/spotify/me/top?range=${range.value}`).catch(() => {})
}

function selectAll() {
  selected.value = [...new Set([...selected.value, ...visibleTracks.value.filter(track => track.selectable).map(track => track.number)])]
}

async function addSelected() {
  const destination = targets.value.find(item => item.id === target.value)!
  const uris = [...selected.value].sort((a, b) => a - b).map(number => playlistStore.tracks[number - 1]!.uri!)
  await playlistStore.addTracks(destination.id, uris)
  toast.success(`Added ${uris.length} ${uris.length === 1 ? "track" : "tracks"} to "${destination.name}"`)
  selected.value = []
}

async function removeSelected() {
  const { id, name } = playlist.value!
  const uris = selected.value.map(number => playlistStore.tracks[number - 1]!.uri!)
  const count = playlistStore.tracks.filter(track => track.uri && uris.includes(track.uri)).length
  const label = `${count} ${count === 1 ? "track" : "tracks"}`
  const confirmed = await confirm({ title: "Remove tracks", message: `${label} will be removed from "${name}" on Spotify. Every copy of a selected track is removed.`, confirmLabel: "Remove", variant: "danger" })
  if (!confirmed) {
    return
  }

  await playlistStore.removeTracks(id, uris)
  toast.success(`Removed ${label} from "${name}"`)
}

async function move(number: number, insertBefore: number) {
  const picked = selected.value.map(item => playlistStore.tracks[item - 1]!)
  await playlistStore.moveTrack(playlist.value!.id, playlistStore.tracks[number - 1]!.position!, insertBefore)
  selected.value = picked.map(track => playlistStore.tracks.indexOf(track) + 1).filter(Boolean)
}

async function drop() {
  const from = dragged.value
  const number = over.value
  dragged.value = null
  over.value = null
  if (from === null || number === null || from === number || !canReorder.value) {
    return
  }

  // Dropped below, the track goes after the target; dropped above, before it
  const position = playlistStore.tracks[number - 1]!.position!
  await move(from, number > from ? position + 1 : position)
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
    target.value = ""
  }
})

watch(() => playlistStore.loadingTracks, () => selected.value = [])
</script>
