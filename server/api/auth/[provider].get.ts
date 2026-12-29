import type { EventHandlerRequest, H3Event } from "h3"
import type { RequestEvent } from "nuxt/server"
import { sendRedirect as redirectOAuthError } from "nuxt/server"

function getOAuthConfig(provider: string) {
  const baseUrl = process.env.NUXT_PUBLIC_BASE_URL
  if (provider === "spotify") {
    return {
      clientId: process.env.NUXT_OAUTH_SPOTIFY_CLIENT_ID,
      clientSecret: process.env.NUXT_OAUTH_SPOTIFY_CLIENT_SECRET,
      redirectURL: `${baseUrl}/api/auth/spotify`,
      scope: [
        "playlist-read-private",
        "playlist-read-collaborative",
        "playlist-modify-private",
        "playlist-modify-public",
        "ugc-image-upload",
        "user-library-read",
        "user-library-modify",
        "user-top-read",
        "user-read-recently-played",
      ],
    }
  }

  return null
}

const extractUserData: Record<string, (user: any) => Omit<OAuthUserData, "provider">> = {
  spotify: user => ({
    id: user.id?.toString(),
    name: user.display_name || user.name,
    image: user.images?.[0]?.url ?? null,
  }),
}

export default defineEventHandler(async (event: H3Event) => {
  const provider = event.context.params?.provider
  const config = provider ? getOAuthConfig(provider) : null
  if (!provider || !config) {
    throw createError({ statusCode: 400, statusMessage: "Unknown OAuth provider" })
  }

  try {
    const oauthHandler = { spotify: defineOAuthSpotifyEventHandler }[provider]
    if (!oauthHandler) {
      throw createError({ statusCode: 400, statusMessage: `OAuth handler not found for provider: ${provider}` })
    }

    return await oauthHandler({ config, async onSuccess(event: H3Event<EventHandlerRequest>, { user, tokens }: any) {
      if (!user || typeof user !== "object") {
        throw createError({ statusCode: 400, statusMessage: `Invalid user data from ${provider}` })
      }

      const extractor = extractUserData[provider]
      if (!extractor) {
        throw createError({ statusCode: 400, statusMessage: `User data extractor not found for provider: ${provider}` })
      }

      const userData = extractor(user)
      if (!userData.id) {
        throw createError({ statusCode: 400, statusMessage: `Missing required user data from ${provider}` })
      }

      return handleOAuthUser(event, { ...userData, provider: provider as OAuthUserData["provider"] }, tokens)
    }, onError(event: RequestEvent) {
      return redirectOAuthError(event, `/?error=${provider}_oauth_failed`)
    } })(event as unknown as RequestEvent)
  }
  catch {
    return redirectOAuthError(event as unknown as RequestEvent, `/?error=${provider}_oauth_failed`)
  }
})

defineRouteMeta({
  openAPI: {
    summary: "Sign in with OAuth",
    description: "Starts the OAuth flow and also handles the provider's callback. Meant to be opened in a browser, since it responds with redirects.",
    tags: ["Auth"],
    parameters: [
      { in: "path", name: "provider", required: true, schema: { type: "string", enum: ["spotify"] }, description: "OAuth provider." },
    ],
    responses: {
      302: { description: "Redirect to Spotify, or to the app after sign-in, with an error in the query string if it fails" },
      400: { description: "Unknown OAuth provider" },
    },
  },
})
