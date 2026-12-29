export default defineEventHandler(async (event) => {
  const accessToken = await getSpotifyAccessToken(event)

  const playlistId = event.context.params?.playlistId
  if (!playlistId) {
    throw createError({ statusCode: 400, statusMessage: "Playlist id is required" })
  }

  const body = await readBody(event)
  const uris = body?.uris
  const snapshotId = body?.snapshotId
  if (!Array.isArray(uris) || uris.length < 1 || uris.length > 100 || !uris.every(uri => typeof uri === "string" && /^spotify:(?:track|episode):[a-z\d]+$/i.test(uri))) {
    throw createError({ statusCode: 400, statusMessage: "Between 1 and 100 track or episode URIs are required" })
  }
  if (snapshotId !== undefined && typeof snapshotId !== "string") {
    throw createError({ statusCode: 400, statusMessage: "Snapshot id must be a string" })
  }

  // Spotify reference: DELETE /v1/playlists/{playlist_id}/items
  const result = await fetchSpotify<{ snapshot_id: string }>(`/playlists/${encodeURIComponent(playlistId)}/items`, accessToken, { method: "DELETE", body: { items: uris.map(uri => ({ uri })), snapshot_id: snapshotId } })

  return { snapshotId: result.snapshot_id }
})

defineRouteMeta({
  openAPI: {
    summary: "Remove tracks from playlist",
    description: "Removes 1 to 100 tracks or episodes from a playlist.",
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
              snapshotId: { type: "string", description: "Playlist snapshot ID to apply the change to." },
            },
          },
        },
      },
    },
    responses: {
      200: { description: "Tracks removed, with the new snapshot ID" },
      400: { description: "Invalid input" },
      401: { description: "Unauthenticated or expired Spotify authorization" },
      403: { description: "Spotify denied access or a required scope is missing" },
      404: { description: "Playlist not found" },
      429: { description: "Spotify rate limit reached" },
      502: { description: "Failed to reach Spotify" },
    },
  },
})
