import type { H3Event } from "h3"

export async function handleOAuthUser(event: H3Event, userData: OAuthUserData, tokens?: SpotifyOAuthTokens) {
  const { id, name, image } = userData
  const sessionUser: User = { id, name: name?.trim() || id, image: image || null }

  const spotifySession = tokens?.access_token
    ? {
        accessToken: tokens.access_token,
        refreshToken: tokens.refresh_token ?? null,
        tokenType: tokens.token_type,
        scope: tokens.scope,
        expiresAt: typeof tokens.expires_in === "number" ? Date.now() + tokens.expires_in * 1000 : null,
      }
    : undefined

  await createAuthenticatedSession(event, sessionUser, spotifySession ? { secure: { spotify: spotifySession } } : {})

  return sendRedirect(event, "/")
}
