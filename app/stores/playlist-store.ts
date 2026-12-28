export const usePlaylistStore = defineStore("playlist", () => {
  const { toast } = useUI()
  const playlists = ref<Playlist[]>([])
  const tracks = ref<PlaylistTrack[]>([])
  const loading = ref(false)
  const loadingTracks = ref(false)
  const uploadingCover = ref(false)
  const updatingTracks = ref(false)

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

  async function addTracks(playlistId: string, uris: string[]) {
    updatingTracks.value = true

    try {
      for (let start = 0; start < uris.length; start += 100) {
        const batch = uris.slice(start, start + 100)
        await $fetch(`/api/spotify/playlists/${playlistId}/tracks`, { method: "POST", body: { uris: batch }, credentials: "include", retry: false })
        const playlist = playlists.value.find(item => item.id === playlistId)
        if (playlist) {
          playlist.tracksTotal += batch.length
        }
      }
    }
    catch (err: unknown) {
      const message = getErrorMessage(err, "Failed to add tracks")
      toast.error(message)
      console.error("addTracks error:", err)
      throw err
    }
    finally {
      updatingTracks.value = false
    }
  }

  async function removeTracks(playlistId: string, uris: string[]) {
    const request = tracksRequest
    const loaded = tracks.value
    const unique = [...new Set(uris)]
    updatingTracks.value = true

    try {
      for (let start = 0; start < unique.length; start += 100) {
        const batch = unique.slice(start, start + 100)
        await $fetch(`/api/spotify/playlists/${playlistId}/tracks`, { method: "DELETE", body: { uris: batch }, credentials: "include", retry: false })
        const playlist = playlists.value.find(item => item.id === playlistId)
        if (playlist) {
          playlist.tracksTotal -= loaded.filter(track => track.uri && batch.includes(track.uri)).length
        }
      }
    }
    catch (err: unknown) {
      const message = getErrorMessage(err, "Failed to remove tracks")
      toast.error(message)
      console.error("removeTracks error:", err)
      throw err
    }
    finally {
      updatingTracks.value = false
      if (request === tracksRequest) {
        await getTracks(playlistId).catch(() => {})
      }
    }
  }

  async function moveTrack(playlistId: string, from: number, insertBefore: number) {
    const request = tracksRequest
    updatingTracks.value = true

    try {
      await $fetch(`/api/spotify/playlists/${playlistId}/tracks`, { method: "PUT", body: { rangeStart: from, insertBefore }, credentials: "include", retry: false })
      if (request !== tracksRequest) {
        return
      }

      const to = insertBefore > from ? insertBefore - 1 : insertBefore
      for (const track of tracks.value) {
        const position = track.position!
        if (position === from) {
          track.position = to
        }
        else if (position > from && position <= to) {
          track.position = position - 1
        }
        else if (position >= to && position < from) {
          track.position = position + 1
        }
      }
      tracks.value.sort((a, b) => a.position! - b.position!)
    }
    catch (err: unknown) {
      const message = getErrorMessage(err, "Failed to move track")
      toast.error(message)
      console.error("moveTrack error:", err)
      throw err
    }
    finally {
      updatingTracks.value = false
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
    updatingTracks,
    getPlaylists,
    getTracks,
    uploadCover,
    addTracks,
    removeTracks,
    moveTrack,
    reset,
  }
})
