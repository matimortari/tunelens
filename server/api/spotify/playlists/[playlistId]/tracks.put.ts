export default defineEventHandler(async (event) => {
  const accessToken = await getSpotifyAccessToken(event)

  const playlistId = event.context.params?.playlistId
  if (!playlistId) {
    throw createError({ statusCode: 400, statusMessage: "Playlist id is required" })
  }

  const { rangeStart, insertBefore, rangeLength = 1, snapshotId } = (await readBody(event)) ?? {}
  if (!Number.isInteger(rangeStart) || rangeStart < 0 || !Number.isInteger(insertBefore) || insertBefore < 0 || !Number.isInteger(rangeLength) || rangeLength < 1) {
    throw createError({ statusCode: 400, statusMessage: "rangeStart and insertBefore must be integers from 0, and rangeLength from 1" })
  }

  // Spotify reference: PUT /v1/playlists/{playlist_id}/items
  const result = await fetchSpotify<{ snapshot_id: string }>(`/playlists/${encodeURIComponent(playlistId)}/items`, accessToken, { method: "PUT", body: { range_start: rangeStart, insert_before: insertBefore, range_length: rangeLength, snapshot_id: snapshotId } })

  return { snapshotId: result.snapshot_id }
})
