export default defineEventHandler(async (event) => {
  const sessionUser = await getUserFromSession(event)

  // Rate limit: 200 requests per hour per user
  await enforceRateLimit(event, `spotify:tracks:${sessionUser.id}`, 200)

  const accessToken = await getSpotifyAccessToken(event)

  const playlistId = event.context.params?.playlistId
  if (!playlistId) {
    throw createError({ statusCode: 400, statusMessage: "Playlist id is required" })
  }

  const encodedPlaylistId = encodeURIComponent(playlistId)
  const tracks: PlaylistTrack[] = []

  // Spotify reference: GET /v1/playlists/{playlist_id}
  await fetchSpotify(`/playlists/${encodedPlaylistId}?fields=id,name,tracks(total)`, accessToken)

  // Spotify reference: GET /v1/playlists/{playlist_id}/items (track field is deprecated in favor of item)
  let nextURL: string | null = `/playlists/${encodedPlaylistId}/items?limit=50&offset=0&additional_types=track`

  while (nextURL) {
    let page: { items?: Array<{ item?: any, track?: any }>, next?: string | null }
    try {
      page = await fetchSpotify<{ items?: Array<{ item?: any, track?: any }>, next?: string | null }>(nextURL, accessToken)
    }
    catch (err: any) {
      if (err?.statusCode === 403 && /insufficient|scope|forbidden/i.test(err?.statusMessage ?? "")) {
        await destroyAuthenticatedSession(event)
        throw createError({ statusCode: 401, statusMessage: "Spotify authorization is missing playlist permissions. Please sign in again and approve access." })
      }

      throw err
    }

    for (const item of page.items || []) {
      const track = item.item || item.track
      if (!track || typeof track !== "object") {
        continue
      }

      tracks.push({
        id: track.id || crypto.randomUUID(),
        name: track.name || "Unknown Track",
        artists: Array.isArray(track.artists) ? track.artists.map((artist: any) => artist?.name).filter(Boolean) : [],
        durationMs: track.duration_ms || 0,
        externalUrl: track.external_urls?.spotify || null,
        image: pickThumbnail(track.album?.images ?? track.images),
      })
    }

    nextURL = page.next || null
  }

  return { tracks }
})

// Spotify returns images largest first; the smallest one that is still >= 64px is enough for a thumbnail
function pickThumbnail(images: unknown): string | null {
  if (!Array.isArray(images) || images.length === 0) {
    return null
  }

  const sorted = images.filter((image: any) => typeof image?.url === "string").sort((a: any, b: any) => (a.width ?? 0) - (b.width ?? 0))

  return (sorted.find((image: any) => (image.width ?? 0) >= 64) ?? sorted.at(-1))?.url ?? null
}
