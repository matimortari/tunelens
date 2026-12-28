export default defineEventHandler(async (event) => {
  const session = await getUserSession(event)
  const validSession = await assertValidUserSession(event, session, { touch: false })

  return { valid: true, expiresAt: validSession.expiresAt }
})
