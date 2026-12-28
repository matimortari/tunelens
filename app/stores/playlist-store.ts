export const usePlaylistStore = defineStore("playlist", () => {
  const { toast } = useUI()
  const playlists = ref<Playlist[]>([])
  const tracks = ref<PlaylistTrack[]>([])
  const loading = ref(false)
  const loadingTracks = ref(false)
  const uploadingCover = ref(false)

  let tracksRequest = 0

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

  async function getTracks(playlistId: string, url = `/api/spotify/playlists/${playlistId}/tracks`) {
    const request = ++tracksRequest
    loadingTracks.value = true
    tracks.value = []

    try {
      const res = await $fetch<{ tracks: PlaylistTrack[] }>(url, { method: "GET", credentials: "include", retry: false })
      if (request !== tracksRequest) {
        return
      }
      tracks.value = res.tracks || []
      return res.tracks
    }
    catch (err: unknown) {
      if (request !== tracksRequest) {
        return
      }
      const message = getErrorMessage(err, "Failed to get tracklist")
      toast.error(message)
      console.error("getTracks error:", err)
      throw err
    }
    finally {
      if (request === tracksRequest) {
        loadingTracks.value = false
      }
    }
  }

  async function uploadCover(playlistId: string, dataURL: string) {
    uploadingCover.value = true

    try {
      await $fetch(`/api/spotify/playlists/${playlistId}/cover`, { method: "PUT", body: { image: dataURL.split(",")[1] }, credentials: "include", retry: false })
      const playlist = playlists.value.find(item => item.id === playlistId)
      if (playlist) {
        playlist.image = dataURL
      }
    }
    catch (err: unknown) {
      const message = getErrorMessage(err, "Failed to upload cover")
      toast.error(message)
      console.error("uploadCover error:", err)
      throw err
    }
    finally {
      uploadingCover.value = false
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
    loadingTracks,
    uploadingCover,
    getPlaylists,
    getTracks,
    uploadCover,
    reset,
  }
})
