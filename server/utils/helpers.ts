import type { H3Event } from "h3"
import { Buffer } from "node:buffer"

/**
 * Retrieves the Spotify access token from the validated session, refreshing it when about to expire.
 * Throws 401 if the session has no Spotify credentials.
 */
export async function getSpotifyAccessToken(event: H3Event): Promise<string> {
  const session = await assertValidUserSession(event, await getUserSession(event))
  const spotify = session.secure?.spotify
  if (!spotify?.accessToken) {
    throw createError({ statusCode: 401, statusMessage: "Missing Spotify session. Please sign in." })
  }
  if (!spotify.expiresAt || spotify.expiresAt - Date.now() > 60 * 1000) {
    return spotify.accessToken
  }

  return refreshSpotifyToken(event, session)
}

async function refreshSpotifyToken(event: H3Event, session: any): Promise<string> {
  const spotify = session.secure.spotify
  const expired = { statusCode: 401, statusMessage: "Spotify authorization expired. Please sign in again." }
  if (!spotify.refreshToken) {
    await destroyAuthenticatedSession(event)
    throw createError(expired)
  }

  const credentials = Buffer.from(`${process.env.NUXT_OAUTH_SPOTIFY_CLIENT_ID}:${process.env.NUXT_OAUTH_SPOTIFY_CLIENT_SECRET}`).toString("base64")

  let tokens: SpotifyOAuthTokens
  try {
    tokens = await $fetch<SpotifyOAuthTokens>("https://accounts.spotify.com/api/token", {
      method: "POST",
      headers: { Authorization: `Basic ${credentials}` },
      body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: spotify.refreshToken }),
      retry: false,
    })
  }
  catch (err: any) {
    if (err?.data?.error === "invalid_grant") {
      await destroyAuthenticatedSession(event)
      throw createError(expired)
    }

    throw createError({ statusCode: 502, statusMessage: "Failed to refresh the Spotify session" })
  }

  await setUserSession(event, { ...session, secure: {
    spotify: {
      ...spotify,
      accessToken: tokens.access_token!,
      refreshToken: tokens.refresh_token || spotify.refreshToken,
      expiresAt: Date.now() + tokens.expires_in! * 1000,
    },
  } })

  return tokens.access_token!
}

/**
 * Performs an authenticated request against the Spotify Web API (path or absolute URL).
 * Maps upstream failures to meaningful HTTP errors.
 */
export async function fetchSpotify<T>(pathOrUrl: string, accessToken: string, options: { method?: "POST" | "PUT" | "DELETE", body?: string | Record<string, unknown>, headers?: Record<string, string> } = {}): Promise<T> {
  const url = pathOrUrl.startsWith("http") ? pathOrUrl : `https://api.spotify.com/v1${pathOrUrl}`

  try {
    // 429 is not retried automatically, so the caller is told how long to wait
    return await $fetch<T>(url, { ...options, headers: { ...options.headers, Authorization: `Bearer ${accessToken}` }, retryStatusCodes: [500, 502, 503, 504] })
  }
  catch (err: any) {
    const statusCode = err?.statusCode || err?.status
    const spotifyMessage = err?.data?.error?.message || err?.data?.message

    if (statusCode === 401) {
      throw createError({ statusCode: 401, statusMessage: "Spotify token expired. Please sign in again." })
    }
    if (statusCode === 403) {
      throw createError({ statusCode: 403, statusMessage: spotifyMessage || "Spotify access denied. Required scopes may be missing, or this playlist is not owned/collaborative for the signed-in user." })
    }
    if (statusCode === 429) {
      const retryAfter = err?.response?.headers?.get("retry-after")
      throw createError({ statusCode: 429, statusMessage: `Spotify rate limit reached. Try again ${retryAfter ? `in ${retryAfter} seconds` : "later"}.` })
    }
    if (statusCode === 404) {
      throw createError({ statusCode: 404, statusMessage: spotifyMessage || "Playlist not found on Spotify." })
    }

    throw createError({ statusCode: 502, statusMessage: spotifyMessage || "Failed to fetch data from Spotify" })
  }
}

/**
 * Maps a Spotify track object; addedAt is when it was added, liked or played.
 */
export function toPlaylistTrack(track: any, addedAt?: string | null): PlaylistTrack {
  return {
    id: track.id || crypto.randomUUID(),
    name: track.name || "Unknown Track",
    artists: Array.isArray(track.artists) ? track.artists.map((artist: any) => artist?.name).filter(Boolean) : [],
    durationMs: track.duration_ms || 0,
    externalUrl: track.external_urls?.spotify || null,
    image: pickThumbnail(track.album?.images ?? track.images),
    uri: track.uri || null,
    album: track.album?.name || null,
    addedAt: addedAt || null,
  }
}

/**
 * Picks the smallest image that is still at least 64px wide, enough for a thumbnail.
 * Falls back to the largest one available, or null when there are no images.
 */
export function pickThumbnail(images: unknown): string | null {
  if (!Array.isArray(images) || images.length === 0) {
    return null
  }

  const sorted = images.filter((image: any) => typeof image?.url === "string").sort((a: any, b: any) => (a.width ?? 0) - (b.width ?? 0))

  return (sorted.find((image: any) => (image.width ?? 0) >= 64) ?? sorted.at(-1))?.url ?? null
}
