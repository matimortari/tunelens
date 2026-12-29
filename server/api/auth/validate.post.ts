export default defineEventHandler(async (event) => {
  const session = await getUserSession(event)
  const validSession = await assertValidUserSession(event, session, { touch: false })

  return { valid: true, expiresAt: validSession.expiresAt }
})

defineRouteMeta({
  openAPI: {
    summary: "Validate session",
    description: "Checks whether the current session is still valid and returns its expiration date. Does not count as session activity.",
    tags: ["Auth"],
    responses: {
      200: { description: "Session is valid, with its expiration date" },
      401: { description: "Missing, invalid, or expired session" },
    },
  },
})
