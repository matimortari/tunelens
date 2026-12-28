import type { H3Event } from "h3"

export const SESSION_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000
export const SESSION_INACTIVITY_MS = 24 * 60 * 60 * 1000
export const SESSION_ACTIVITY_TOUCH_MS = 60 * 1000

/**
 * Creates an authenticated session cookie.
 * Optional extras (e.g. Spotify tokens) are merged into the sealed session.
 */
export async function createAuthenticatedSession(event: H3Event, user: User, extras: Record<string, unknown> = {}): Promise<void> {
  const now = new Date()
  const expiresAt = new Date(now.getTime() + SESSION_MAX_AGE_MS)

  await setUserSession(event, { user, loggedInAt: now, expiresAt, lastActivityAt: now, ...extras })
}

/**
 * Validates absolute expiry and inactivity.
 * Clears the cookie and throws 401 when the session is no longer valid.
 * Touches lastActivityAt (throttled) so API usage counts as activity.
 */
export async function assertValidUserSession(event: H3Event, session: any, options: { touch?: boolean | "always" } = {}): Promise<any> {
  if (!session.user?.id || !session.expiresAt || !session.lastActivityAt) {
    await clearUserSession(event)
    throw createError({ statusCode: 401, statusMessage: "Unauthorized" })
  }

  const now = new Date()
  const expiresAt = new Date(session.expiresAt)
  const lastActivityAt = new Date(session.lastActivityAt)

  if (Number.isNaN(expiresAt.getTime()) || Number.isNaN(lastActivityAt.getTime())) {
    await clearUserSession(event)
    throw createError({ statusCode: 401, statusMessage: "Invalid session data" })
  }

  if (now > expiresAt) {
    await clearUserSession(event)
    throw createError({ statusCode: 401, statusMessage: "Session expired" })
  }

  if (now.getTime() - lastActivityAt.getTime() > SESSION_INACTIVITY_MS) {
    await clearUserSession(event)
    throw createError({ statusCode: 401, statusMessage: "Session timed out due to inactivity" })
  }

  const shouldTouch = options.touch === "always" || (options.touch !== false && now.getTime() - lastActivityAt.getTime() >= SESSION_ACTIVITY_TOUCH_MS)
  if (!shouldTouch) {
    return session
  }

  const nextSession = { ...session, lastActivityAt: now }
  await setUserSession(event, nextSession)
  return nextSession
}

/**
 * Clears the session cookie.
 */
export async function destroyAuthenticatedSession(event: H3Event): Promise<void> {
  await clearUserSession(event)
}
