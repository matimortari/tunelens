export default defineEventHandler(async (event) => {
  const accessToken = await getSpotifyAccessToken(event)

  const playlistId = event.context.params?.playlistId
  if (!playlistId) {
    throw createError({ statusCode: 400, statusMessage: "Playlist id is required" })
  }

  const image = (await readBody(event))?.image
  if (typeof image !== "string" || image.length > 256 * 1024 || image.length % 4 !== 0 || !/^\/9j\/[a-z\d+/]*={0,2}$/i.test(image)) {
    throw createError({ statusCode: 400, statusMessage: "Image must be a base64 JPEG of up to 256 KB" })
  }

  try {
    // Spotify reference: PUT /v1/playlists/{playlist_id}/images
    await fetchSpotify(`/playlists/${encodeURIComponent(playlistId)}/images`, accessToken, { method: "PUT", body: image, headers: { "Content-Type": "image/jpeg" } })
  }
  catch (err: any) {
    if (err?.statusCode === 403 && /insufficient client scope/i.test(err?.statusMessage ?? "")) {
      throw createError({ statusCode: 403, statusMessage: "Sign out and sign in again to allow cover uploads." })
    }

    throw err
  }

  return { success: true }
})

defineRouteMeta({
  openAPI: {
    summary: "Update playlist cover",
    description: "Replaces the playlist cover image.",
    tags: ["Playlists"],
    parameters: [
      { in: "path", name: "playlistId", required: true, schema: { type: "string" }, description: "Spotify playlist ID." },
    ],
    requestBody: {
      required: true,
      content: {
        "application/json": {
          schema: {
            type: "object",
            required: ["image"],
            properties: {
              image: { type: "string", description: "Base64-encoded JPEG of up to 256 KB, without the data URL prefix." },
            },
          },
        },
      },
    },
    responses: {
      200: { description: "Cover updated" },
      400: { description: "Invalid image" },
      401: { description: "Unauthenticated or expired Spotify authorization" },
      403: { description: "Spotify denied access or a required scope is missing" },
      404: { description: "Playlist not found" },
      429: { description: "Spotify rate limit reached" },
      502: { description: "Failed to reach Spotify" },
    },
  },
})
