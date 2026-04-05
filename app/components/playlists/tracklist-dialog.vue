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
        </div>

        <button v-if="viewMode === 'raw' && playlistStore.rawTracklist" type="button" class="btn-ghost" @click="handleCopy">
          <icon :name="copied ? 'ph:check-bold' : 'ph:copy-bold'" size="20" />
          <span>Copy</span>
        </button>
      </div>

      <p v-if="playlistStore.loading" class="text-caption">
        Loading tracklist...
      </p>

      <Empty v-else-if="playlistStore.tracks.length === 0" message="This playlist has no tracks." icon-name="ph:music-notes-bold" />

      <ul v-else-if="viewMode === 'list'" class="card scroll-area max-h-[55vh] space-y-2 overflow-y-auto p-2">
        <li v-for="(track, index) in playlistStore.tracks" :key="track.id + index" class="flex flex-col rounded-lg p-2">
          <span class="text-sm font-semibold">{{ index + 1 }}. {{ track.name }}</span>
          <span class="text-caption text-xs!">{{ track.artists.join(", ") || "Unknown Artist" }}</span>
        </li>
      </ul>

      <textarea v-else class="scroll-area h-[55vh] w-full resize-none font-mono text-xs" :value="playlistStore.rawTracklist" readonly />
    </div>
  </Dialog>
</template>

<script setup lang="ts">
const { dialog, toast } = useUI()
const playlistStore = usePlaylistStore()

const viewMode = ref<"list" | "raw">("list")
const copied = ref(false)

const playlist = computed(() => dialog.data("tracklist"))
const title = computed(() => playlist.value?.name ?? "Tracklist")

async function handleCopy() {
  try {
    await navigator.clipboard.writeText(playlistStore.rawTracklist)
    copied.value = true
    setTimeout(() => copied.value = false, 2000)
  }
  catch {
    toast.error("Failed to copy tracklist")
  }
}

watch(() => dialog.isOpen("tracklist"), (isOpen) => {
  if (isOpen) {
    viewMode.value = "list"
  }
})
</script>
