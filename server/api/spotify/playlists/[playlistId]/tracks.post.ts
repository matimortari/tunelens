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

defineRouteMeta({
  openAPI: {
    summary: "Add tracks to playlist",
    description: "Adds 1 to 100 tracks or episodes to a playlist, at the end or at a given position.",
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
            required: ["uris"],
            properties: {
              uris: { type: "array", items: { type: "string" }, minItems: 1, maxItems: 100, description: "Spotify track or episode URIs." },
              position: { type: "integer", minimum: 0, description: "Position to insert at. Defaults to the end." },
            },
          },
        },
      },
    },
    responses: {
      200: { description: "Tracks added, with the new snapshot ID" },
      400: { description: "Invalid input" },
      401: { description: "Unauthenticated or expired Spotify authorization" },
      403: { description: "Spotify denied access or a required scope is missing" },
      404: { description: "Playlist not found" },
      429: { description: "Spotify rate limit reached" },
      502: { description: "Failed to reach Spotify" },
    },
  },
})
