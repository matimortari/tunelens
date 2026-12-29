export default defineEventHandler(async (event) => {
  const accessToken = await getSpotifyAccessToken(event)

  const playlistId = event.context.params?.playlistId
  if (!playlistId) {
    throw createError({ statusCode: 400, statusMessage: "Playlist id is required" })
  }

  const encodedPlaylistId = encodeURIComponent(playlistId)
  const tracks: PlaylistTrack[] = []
  let position = 0

  // Spotify reference: GET /v1/playlists/{playlist_id}/items
  let nextURL: string | null = `/playlists/${encodedPlaylistId}/items?limit=100`

  while (nextURL) {
    let page: { items?: Array<{ item?: any, track?: any, added_at?: string }>, next?: string | null }
    try {
      page = await fetchSpotify<{ items?: Array<{ item?: any, track?: any, added_at?: string }>, next?: string | null }>(nextURL, accessToken)
    }
    catch (err: any) {
      if (err?.statusCode === 403 && /insufficient client scope/i.test(err?.statusMessage ?? "")) {
        await destroyAuthenticatedSession(event)
        throw createError({ statusCode: 401, statusMessage: "Spotify authorization is missing playlist permissions. Please sign in again and approve access." })
      }

      throw err
    }

    for (const item of page.items || []) {
      const track = item.item || item.track
      const index = position++
      if (!track || typeof track !== "object") {
        continue
      }

      tracks.push({ ...toPlaylistTrack(track, item.added_at), position: index })
    }

    nextURL = page.next || null
  }

  return { tracks }
})

defineRouteMeta({
  openAPI: {
    summary: "Get playlist tracks",
    description: "Returns all tracks of a playlist, with their positions.",
    tags: ["Playlists"],
    parameters: [
      { in: "path", name: "playlistId", required: true, schema: { type: "string" }, description: "Spotify playlist ID." },
    ],
    responses: {
      200: { description: "List of tracks" },
      400: { description: "Missing playlist ID" },
      401: { description: "Unauthenticated or expired Spotify authorization" },
      403: { description: "Spotify denied access or a required scope is missing" },
      404: { description: "Playlist not found" },
      429: { description: "Spotify rate limit reached" },
      502: { description: "Failed to reach Spotify" },
    },
  },
})
