export const usePlaylistStore = defineStore("playlist", () => {
  const { toast } = useUI()
  const playlists = ref<Playlist[]>([])
  const tracks = ref<PlaylistTrack[]>([])
  const loading = ref(false)

  const rawTracklist = computed(() => tracks.value.map(track => `${track.artists.join(", ") || "Unknown Artist"} - ${track.name}`).join("\n"))

  async function getPlaylists() {
    loading.value = true

    try {
      const res = await $fetch<{ playlists: Playlist[] }>("/api/spotify/playlists", { method: "GET", credentials: "include", retry: false })
      playlists.value = res.playlists || []
      return res.playlists
    }
    catch (err: unknown) {
      const message = getErrorMessage(err, "Failed to get playlists")
      toast.error(message)
      console.error("getPlaylists error:", err)
      throw err
    }
    finally {
      loading.value = false
    }
  }

  async function getTracks(playlistId: string) {
    loading.value = true
    tracks.value = []

    try {
      const res = await $fetch<{ tracks: PlaylistTrack[] }>(`/api/spotify/playlists/${playlistId}/tracks`, { method: "GET", credentials: "include", retry: false })
      tracks.value = res.tracks || []
      return res.tracks
    }
    catch (err: unknown) {
      const message = getErrorMessage(err, "Failed to get tracklist")
      toast.error(message)
      console.error("getTracks error:", err)
      throw err
    }
    finally {
      loading.value = false
    }
  }

  function reset() {
    playlists.value = []
    tracks.value = []
  }

  return {
    playlists,
    tracks,
    loading,
    rawTracklist,
    getPlaylists,
    getTracks,
    reset,
  }
})
