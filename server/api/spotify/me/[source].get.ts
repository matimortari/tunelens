export default defineEventHandler(async (event) => {
  const accessToken = await getSpotifyAccessToken(event)

  const source = event.context.params?.source
  const range = String(getQuery(event).range ?? "medium_term")
  if (source !== "liked" && source !== "top" && source !== "recent") {
    throw createError({ statusCode: 400, statusMessage: "Unknown source" })
  }
  if (source === "top" && !["short_term", "medium_term", "long_term"].includes(range)) {
    throw createError({ statusCode: 400, statusMessage: "Unknown time range" })
  }

  // Spotify reference: GET /v1/me/tracks, /v1/me/top/tracks and /v1/me/player/recently-played
  let nextURL: string | null = { liked: "/me/tracks?limit=50", top: `/me/top/tracks?limit=50&time_range=${range}`, recent: "/me/player/recently-played?limit=50" }[source]

  const tracks: PlaylistTrack[] = []

  while (nextURL) {
    let page: { items?: any[], next?: string | null }
    try {
      page = await fetchSpotify<{ items?: any[], next?: string | null }>(nextURL, accessToken)
    }
    catch (err: any) {
      if (err?.statusCode === 403 && /insufficient client scope/i.test(err?.statusMessage ?? "")) {
        throw createError({ statusCode: 403, statusMessage: "Sign out and sign in again to allow access to your library and history." })
      }

      throw err
    }

    for (const item of page.items || []) {
      const track = source === "top" ? item : item.track
      if (!track || typeof track !== "object") {
        continue
      }

      tracks.push(toPlaylistTrack(track, item.added_at ?? item.played_at))
    }

    nextURL = source === "liked" ? page.next || null : null
  }

  return { tracks }
})

defineRouteMeta({
  openAPI: {
    summary: "Get library tracks",
    description: "Returns the current user's liked, top, or recently played tracks. Top and recent are limited to 50.",
    tags: ["Library"],
    parameters: [
      { in: "path", name: "source", required: true, schema: { type: "string", enum: ["liked", "top", "recent"] }, description: "Track source." },
      { in: "query", name: "range", required: false, schema: { type: "string", enum: ["short_term", "medium_term", "long_term"], default: "medium_term" }, description: "Time range, used only by the top source." },
    ],
    responses: {
      200: { description: "List of tracks" },
      400: { description: "Unknown source or time range" },
      401: { description: "Unauthenticated or expired Spotify authorization" },
      403: { description: "Spotify denied access or a required scope is missing" },
      429: { description: "Spotify rate limit reached" },
      502: { description: "Failed to reach Spotify" },
    },
  },
})
