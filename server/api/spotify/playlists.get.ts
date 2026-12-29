export default defineEventHandler(async (event) => {
  const accessToken = await getSpotifyAccessToken(event)

  const playlists: Playlist[] = []
  let nextURL: string | null = "/me/playlists?limit=50"

  while (nextURL) {
    // Spotify reference: GET /v1/me/playlists
    const page: { items?: any[], next?: string | null } = await fetchSpotify<{ items?: any[], next?: string | null }>(nextURL, accessToken)
    for (const item of page.items || []) {
      playlists.push({
        id: item.id,
        name: item.name,
        description: item.description || "",
        image: item.images?.[0]?.url || null,
        tracksTotal: item.items?.total ?? item.tracks?.total ?? 0,
        ownerName: item.owner?.display_name || "Unknown",
        isPublic: typeof item.public === "boolean" ? item.public : null,
        ownerId: item.owner?.id || null,
        externalUrl: item.external_urls?.spotify || null,
        snapshotId: item.snapshot_id || null,
      })
    }

    nextURL = page.next || null
  }

  return { playlists }
})

defineRouteMeta({
  openAPI: {
    summary: "Get playlists",
    description: "Returns all playlists owned or followed by the current user.",
    tags: ["Playlists"],
    responses: {
      200: { description: "List of playlists" },
      401: { description: "Unauthenticated or expired Spotify authorization" },
      403: { description: "Spotify denied access or a required scope is missing" },
      429: { description: "Spotify rate limit reached" },
      502: { description: "Failed to reach Spotify" },
    },
  },
})
