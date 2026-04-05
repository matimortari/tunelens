export default defineEventHandler(async (event) => {
  const sessionUser = await getUserFromSession(event)

  // Rate limit: 60 requests per hour per user
  await enforceRateLimit(event, `spotify:playlists:${sessionUser.id}`, 60)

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
      })
    }

    nextURL = page.next || null
  }

  return { playlists }
})
