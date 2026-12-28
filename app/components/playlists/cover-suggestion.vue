<template>
  <div class="flex flex-col gap-3">
    <p v-if="albumCount === 0" class="text-caption">
      No album artwork found in this playlist to build a cover from.
    </p>

    <p v-else-if="analyzing" class="text-caption">
      Reading colors from {{ albumCount }} album covers...
    </p>

    <p v-else-if="failed" class="text-caption">
      Couldn't read the album covers. Try again later.
    </p>

    <template v-else-if="palette.length > 0">
      <div class="flex flex-col gap-4 md:flex-row">
        <canvas ref="canvas" class="aspect-square w-full rounded-lg shadow-md md:w-64" :aria-label="`Suggested cover for ${playlist.name}`" role="img" />

        <div class="flex flex-1 flex-col gap-3">
          <div class="flex flex-col gap-1">
            <span class="text-sm font-semibold">Palette</span>
            <span class="text-caption text-xs!">
              From {{ albumCount }} album covers, {{ weighted ? "weighted by track count" : "each counting the same" }}.
            </span>
            <div class="flex overflow-hidden rounded-md">
              <button
                v-for="color in palette" :key="color.hex"
                type="button" class="h-8 min-w-6 cursor-copy"
                :style="{ backgroundColor: color.hex, flexGrow: color.weight }" :title="`${color.hex} (${Math.round(color.weight * 100)}%)`"
                @click="copyHex(color.hex)"
              />
            </div>
          </div>

          <button
            type="button" role="switch"
            :aria-checked="weighted" class="flex cursor-pointer items-center gap-2 text-left text-sm"
            @click="weighted = !weighted"
          >
            <span class="relative h-5 w-9 shrink-0 rounded-full transition-colors" :class="weighted ? 'bg-primary' : 'bg-muted'">
              <span class="absolute top-0.5 left-0.5 size-4 rounded-full bg-white shadow-sm transition-transform" :class="weighted ? 'translate-x-4' : ''" />
            </span>
            Weight by tracks per album
          </button>

          <div class="navigation-group">
            <button type="button" class="btn" :class="style === 'blend' ? 'btn-primary' : ''" @click="style = 'blend'">
              Blend
            </button>
            <button type="button" class="btn" :class="style === 'bands' ? 'btn-primary' : ''" @click="style = 'bands'">
              Bands
            </button>
          </div>

          <label class="flex cursor-pointer items-center gap-2 text-sm">
            <input v-model="showTitle" type="checkbox">
            Show playlist name
          </label>

          <div class="navigation-group mt-auto flex-wrap">
            <button type="button" class="btn-ghost" @click="seed++">
              <icon name="ph:shuffle-bold" size="20" />
              <span>Shuffle</span>
            </button>
            <button type="button" class="btn-ghost" @click="download">
              <icon name="ph:download-simple-bold" size="20" />
              <span>Download</span>
            </button>
            <button
              v-if="playlist.ownerId === user?.id" type="button"
              class="btn-primary" :disabled="playlistStore.uploadingCover"
              @click="upload"
            >
              <icon name="ph:upload-simple-bold" size="20" />
              <span>Set on Spotify</span>
            </button>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
const props = defineProps<{
  playlist: Playlist
  tracks: PlaylistTrack[]
}>()

const { toast, confirm } = useUI()
const { user } = useUserSession()
const playlistStore = usePlaylistStore()
const canvas = useTemplateRef<HTMLCanvasElement>("canvas")
const weighted = ref(true)
const style = ref<"blend" | "bands">("blend")
const showTitle = ref(true)
const seed = ref(1)
const { palette, analyzing, failed, albumCount } = useCoverSuggestion(toRef(props, "tracks"), weighted)

function download() {
  canvas.value?.toBlob((blob) => {
    if (!blob) {
      toast.error("Failed to export cover")
      return
    }
    const link = document.createElement("a")
    link.href = URL.createObjectURL(blob)
    link.download = `${props.playlist.name.replace(/[^\w-]+/g, "-").toLowerCase() || "playlist"}-cover.png`
    link.click()
    URL.revokeObjectURL(link.href)
  }, "image/png")
}

async function upload() {
  const confirmed = await confirm({ title: "Replace cover", message: `The current cover of "${props.playlist.name}" on Spotify will be replaced. This can't be undone.`, confirmLabel: "Replace", variant: "danger" })
  if (!confirmed || !canvas.value) {
    return
  }

  // Lowers the JPEG quality until the base64 fits Spotify's 256 KB limit
  let dataURL = ""
  for (let quality = 9; quality > 0; quality--) {
    dataURL = canvas.value.toDataURL("image/jpeg", quality / 10)
    if (dataURL.split(",")[1]!.length <= 256 * 1024) {
      break
    }
  }

  await playlistStore.uploadCover(props.playlist.id, dataURL)
  toast.success("Cover updated on Spotify")
}

async function copyHex(hex: string) {
  await navigator.clipboard.writeText(hex)
  toast.success(`Copied ${hex}`)
}

watchEffect(() => {
  if (canvas.value) {
    drawCover(canvas.value, { palette: palette.value, style: style.value, seed: seed.value, title: showTitle.value ? props.playlist.name : undefined })
  }
})
</script>
