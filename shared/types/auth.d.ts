declare module "#auth-utils" {
  interface User {
    id: string
    email: string
    name: string
    image?: string | null
  }

  interface UserSession {
    user: User
    loggedInAt: Date | string
    expiresAt: Date | string
    lastActivityAt: Date | string
    sessionId?: string
  }

  // Server-only: never sent to the browser
  interface SecureSessionData {
    spotify?: {
      accessToken: string
      refreshToken?: string | null
      tokenType?: string
      scope?: string
      expiresAt?: number | null
    }
  }

  interface Account {
    id: string
    userId: string
    provider: string
    providerAccountId: string
    user?: User
    createdAt?: Date | string
    updatedAt?: Date | string
  }
}

interface OAuthUserData {
  id: string
  email: string
  name: string
  image: string | null
  provider: "spotify"
}

interface SpotifyOAuthTokens {
  access_token?: string
  refresh_token?: string
  token_type?: string
  scope?: string
  expires_in?: number
}
