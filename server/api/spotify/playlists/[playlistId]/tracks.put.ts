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

defineRouteMeta({
  openAPI: {
    summary: "Reorder playlist tracks",
    description: "Moves a range of tracks to another position in the playlist.",
    tags: ["Playlists"],
    parameters: [
      { in: "path", name: "playlistId", required: true, schema: { type: "string" }, description: "Spotify playlist ID." },
    ],
    requestBody: {
      required: true,
      content: {
        "application/json": {
          schema: {
            type: "object",
            required: ["rangeStart", "insertBefore"],
            properties: {
              rangeStart: { type: "integer", minimum: 0, description: "Position of the first track to move." },
              insertBefore: { type: "integer", minimum: 0, description: "Position to insert the tracks before." },
              rangeLength: { type: "integer", minimum: 1, default: 1, description: "Number of tracks to move." },
              snapshotId: { type: "string", description: "Playlist snapshot ID to apply the change to." },
            },
          },
        },
      },
    },
    responses: {
      200: { description: "Tracks reordered, with the new snapshot ID" },
      400: { description: "Invalid input" },
      401: { description: "Unauthenticated or expired Spotify authorization" },
      403: { description: "Spotify denied access or a required scope is missing" },
      404: { description: "Playlist not found" },
      429: { description: "Spotify rate limit reached" },
      502: { description: "Failed to reach Spotify" },
    },
  },
})
