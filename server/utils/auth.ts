import type { H3Event } from "h3"

export async function handleOAuthUser(event: H3Event, userData: OAuthUserData, tokens?: SpotifyOAuthTokens) {
  const { id: providerAccountId, name, image, provider } = userData
  const email = userData.email.trim().toLowerCase()

  const account = await db.account.findUnique({
    where: { provider_providerAccountId: { provider, providerAccountId } },
    select: { user: { select: { id: true, email: true, name: true, image: true } } },
  })

  let sessionUser: User | null = account?.user ?? null
  if (!sessionUser) {
    const existingUser = await db.user.findFirst({
      where: { email: { equals: email, mode: "insensitive" } },
      select: { id: true, email: true, name: true, image: true },
    })
    if (existingUser) {
      await db.account.create({ data: { userId: existingUser.id, provider, providerAccountId } })
      sessionUser = existingUser
    }
    else {
      const newUser = await db.user.create({
        data: {
          email,
          name: name?.trim() ?? email.split("@")[0]!,
          image: image || undefined,
          accounts: { create: { provider, providerAccountId } },
        },
        select: { id: true, email: true, name: true, image: true },
      })
      sessionUser = newUser
    }
  }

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
