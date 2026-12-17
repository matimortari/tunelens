import type { EventHandlerRequest, H3Event } from "h3"
import { randomBytes } from "node:crypto"

/**
 * Ensure required environment variables are set, throwing an error if missing.
 */
export function requireEnv(name: string): string {
  const value = process.env[name]
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`)
  }

  return value
}

/**
 * Retrieves the authenticated user from the current session.
 * Throws 401 if no valid session exists.
 */
export async function getUserFromSession(event: H3Event<EventHandlerRequest>): Promise<User> {
  const session = await getUserSession(event)
  if (session?.user?.id) {
    const validSession = await assertValidUserSession(event, session)
    const { id, email, name, image } = validSession.user
    return { id, email, name, image: image ?? "" }
  }

  throw createError({ statusCode: 401, statusMessage: "Unauthorized" })
}

/**
 * Generates a secure random token as a hexadecimal string.
 * Default length is 12 bytes (24 hex characters).
 */
export function generateToken(byteLength: number = 12): string {
  return randomBytes(byteLength).toString("hex")
}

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
