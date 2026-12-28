export default defineEventHandler(async (event) => {
  const accessToken = await getSpotifyAccessToken(event)

  const playlistId = event.context.params?.playlistId
  if (!playlistId) {
    throw createError({ statusCode: 400, statusMessage: "Playlist id is required" })
  }

  const body = await readBody(event)
  const uris = body?.uris
  const position = body?.position
  if (!Array.isArray(uris) || uris.length < 1 || uris.length > 100 || !uris.every(uri => typeof uri === "string" && /^spotify:(?:track|episode):[a-z\d]+$/i.test(uri))) {
    throw createError({ statusCode: 400, statusMessage: "Between 1 and 100 track or episode URIs are required" })
  }
  if (position !== undefined && (!Number.isInteger(position) || position < 0)) {
    throw createError({ statusCode: 400, statusMessage: "Position must be an integer from 0" })
  }

  // Spotify reference: POST /v1/playlists/{playlist_id}/items
  const result = await fetchSpotify<{ snapshot_id: string }>(`/playlists/${encodeURIComponent(playlistId)}/items`, accessToken, { method: "POST", body: { uris, position } })

  return { snapshotId: result.snapshot_id }
})
