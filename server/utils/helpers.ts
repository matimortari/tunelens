import type { H3Event } from "h3"

/**
 * Retrieves the Spotify access token from the validated session.
 * Throws 401 if the session has no Spotify credentials.
 */
export async function getSpotifyAccessToken(event: H3Event): Promise<string> {
  const session = await assertValidUserSession(event, await getUserSession(event))
  const accessToken = session.secure?.spotify?.accessToken
  if (!accessToken) {
    throw createError({ statusCode: 401, statusMessage: "Missing Spotify session. Please sign in." })
  }

  return accessToken
}

/**
 * Performs an authenticated GET request against the Spotify Web API (path or absolute URL).
 * Maps upstream failures to meaningful HTTP errors.
 */
export async function fetchSpotify<T>(pathOrUrl: string, accessToken: string): Promise<T> {
  const url = pathOrUrl.startsWith("http") ? pathOrUrl : `https://api.spotify.com/v1${pathOrUrl}`

  try {
    return await $fetch<T>(url, { headers: { Authorization: `Bearer ${accessToken}` } })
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
    if (statusCode === 404) {
      throw createError({ statusCode: 404, statusMessage: spotifyMessage || "Playlist not found on Spotify." })
    }

    throw createError({ statusCode: 502, statusMessage: spotifyMessage || "Failed to fetch data from Spotify" })
  }
}
