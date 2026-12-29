export default defineEventHandler(async (event) => {
  const session = await getUserSession(event)
  if (!session.user) {
    throw createError({ statusCode: 401, statusMessage: "Not authenticated" })
  }

  await destroyAuthenticatedSession(event)

  return { success: true }
})

defineRouteMeta({
  openAPI: {
    summary: "Sign out",
    description: "Ends the current session and clears the session cookie.",
    tags: ["Auth"],
    responses: {
      200: { description: "Signed out" },
      401: { description: "Unauthenticated" },
    },
  },
})
