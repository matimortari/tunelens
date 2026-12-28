import type { H3Event } from "h3"

export async function handleOAuthUser(event: H3Event, userData: OAuthUserData, tokens?: SpotifyOAuthTokens) {
  const { id, name, image } = userData
  const email = userData.email.trim().toLowerCase()
  const sessionUser: User = { id, email, name: name?.trim() || email.split("@")[0]!, image: image || null }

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
