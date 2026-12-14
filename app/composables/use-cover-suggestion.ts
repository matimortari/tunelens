import type { ColorHistogram, PaletteColor } from "~/utils/color-palette"

export type CoverStyle = "blend" | "bands"

const SAMPLE_SIZE = 64
const MAX_ALBUMS = 150
const PALETTE_SIZE = 8
const COVER_SIZE = 640

/**
 * Suggests a playlist cover from the colors of its albums' artwork.
 * Images are read in the browser through a canvas (Spotify's image CDN allows CORS).
 * With `weighted` on, each album counts as many times as it has tracks in the playlist; off, every album counts the same.
 */
export function useCoverSuggestion(tracks: Ref<PlaylistTrack[]>, weighted: Ref<boolean>) {
  const palette = ref<PaletteColor[]>([])
  const analyzing = ref(false)
  const failed = ref(false)

  // Album covers are shared by tracks of the same album, so the image URL identifies the album
  const albumImages = computed(() => {
    const counts = new Map<string, number>()
    for (const track of tracks.value) {
      if (track.image) {
        counts.set(track.image, (counts.get(track.image) ?? 0) + 1)
      }
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, MAX_ALBUMS)
  })

  // Histograms with weight 1 per image, so toggling the weighting re-mixes without downloading the covers again
  const sampled = new Map<string, ColorHistogram | null>()
  let run = 0

  async function analyze() {
    const current = ++run
    const missing = albumImages.value.filter(([url]) => !sampled.has(url))

    if (missing.length > 0) {
      analyzing.value = true
      const results = await Promise.all(missing.map(([url]) => sampleImage(url)))
      missing.forEach(([url], index) => sampled.set(url, results[index]!))
      if (current !== run) {
        return
      }
    }

    const albums = albumImages.value.filter(([url]) => sampled.get(url))
    const histograms = albums.map(([url]) => sampled.get(url)!)
    const weights = albums.map(([, count]) => (weighted.value ? count : 1))

    palette.value = extractPalette(mergeHistograms(histograms, weights), PALETTE_SIZE)
    failed.value = albumImages.value.length > 0 && histograms.length === 0
    analyzing.value = false
  }

  watch([albumImages, weighted], ([images]) => {
    if (images.length > 0) {
      analyze()
    }
    else {
      run++
      palette.value = []
      analyzing.value = false
    }
  }, { immediate: true })

  return { palette, analyzing, failed, albumCount: computed(() => albumImages.value.length) }
}

function sampleImage(url: string): Promise<ColorHistogram | null> {
  return new Promise((resolve) => {
    const image = new Image()
    image.crossOrigin = "anonymous"
    image.decoding = "async"
    image.onload = () => {
      try {
        const canvas = document.createElement("canvas")
        canvas.width = SAMPLE_SIZE
        canvas.height = SAMPLE_SIZE
        const ctx = canvas.getContext("2d", { willReadFrequently: true })!
        ctx.drawImage(image, 0, 0, SAMPLE_SIZE, SAMPLE_SIZE)
        resolve(buildHistogram(ctx.getImageData(0, 0, SAMPLE_SIZE, SAMPLE_SIZE).data))
      }
      catch {
        resolve(null)
      }
    }
    image.onerror = () => resolve(null)
    image.src = url
  })
}

interface DrawOptions {
  palette: PaletteColor[]
  style: CoverStyle
  seed: number
  title?: string
}

/** Draws the suggested cover on the given canvas (square, COVER_SIZE px). */
export function drawCover(canvas: HTMLCanvasElement, { palette, style, seed, title }: DrawOptions) {
  canvas.width = COVER_SIZE
  canvas.height = COVER_SIZE
  const ctx = canvas.getContext("2d")!
  const random = seededRandom(seed)
  const size = COVER_SIZE

  ctx.clearRect(0, 0, size, size)
  if (palette.length === 0) {
    return
  }

  const byLuminance = [...palette].sort((a, b) => luminance(a) - luminance(b))
  // The color behind the title (bottom of the cover), used to pick a readable text color
  let titleBackground = byLuminance[0]!

  if (style === "bands") {
    // One band per color, as thick as the color's share of the playlist
    const total = palette.reduce((sum, color) => sum + color.weight, 0) || 1
    const order = random() > 0.5 ? byLuminance : [...byLuminance].reverse()
    titleBackground = order.at(-1)!
    let y = 0
    for (const color of order) {
      const height = (color.weight / total) * size
      ctx.fillStyle = color.hex
      ctx.fillRect(0, y, size, height + 1)
      y += height
    }
  }
  else {
    // Dark base with soft blurred blobs of each color, bigger for the dominant ones
    ctx.fillStyle = byLuminance[0]!.hex
    ctx.fillRect(0, 0, size, size)
    ctx.filter = `blur(${size / 8}px)`
    for (const color of [...palette].reverse()) {
      const radius = size * (0.18 + color.weight * 0.6)
      ctx.fillStyle = color.hex
      ctx.beginPath()
      ctx.arc(random() * size, random() * size, radius, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.filter = "none"

    if (title) {
      // Fades the bottom into the darkest color so the title always sits on a known background
      const scrim = ctx.createLinearGradient(0, size * 0.55, 0, size)
      scrim.addColorStop(0, `${titleBackground.hex}00`)
      scrim.addColorStop(1, `${titleBackground.hex}e6`)
      ctx.fillStyle = scrim
      ctx.fillRect(0, 0, size, size)
    }
  }

  addGrain(ctx, size, random)

  if (title) {
    drawTitle(ctx, size, title, titleBackground)
  }
}

function addGrain(ctx: CanvasRenderingContext2D, size: number, random: () => number) {
  const image = ctx.getImageData(0, 0, size, size)
  const data = image.data
  for (let i = 0; i < data.length; i += 4) {
    const noise = (random() - 0.5) * 14
    data[i] = data[i]! + noise
    data[i + 1] = data[i + 1]! + noise
    data[i + 2] = data[i + 2]! + noise
  }
  ctx.putImageData(image, 0, 0)
}

function drawTitle(ctx: CanvasRenderingContext2D, size: number, title: string, background: PaletteColor) {
  const padding = size * 0.07
  const maxWidth = size - padding * 2
  const fontFamily = getComputedStyle(document.body).fontFamily || "sans-serif"

  // Shrinks the font until the longest line fits, up to 3 lines
  let fontSize = size * 0.12
  let lines: string[] = []
  while (fontSize > size * 0.04) {
    ctx.font = `800 ${fontSize}px ${fontFamily}`
    lines = wrapText(ctx, title, maxWidth)
    if (lines.length <= 3 && lines.every(line => ctx.measureText(line).width <= maxWidth)) {
      break
    }
    fontSize *= 0.9
  }

  ctx.fillStyle = readableTextColor(background)
  ctx.textBaseline = "bottom"
  const lineHeight = fontSize * 1.05
  lines.slice(0, 3).forEach((line, index, visible) => {
    ctx.fillText(line, padding, size - padding - (visible.length - 1 - index) * lineHeight)
  })
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = []
  let line = ""
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const candidate = line ? `${line} ${word}` : word
    if (line && ctx.measureText(candidate).width > maxWidth) {
      lines.push(line)
      line = word
    }
    else {
      line = candidate
    }
  }
  if (line) {
    lines.push(line)
  }
  return lines
}
