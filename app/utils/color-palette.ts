export interface RGB {
  r: number
  g: number
  b: number
}

export interface PaletteColor extends RGB {
  hex: string
  weight: number
}

/** Color buckets of one image: key is the quantized color, value its accumulated sums. */
export type ColorHistogram = Map<number, { count: number, r: number, g: number, b: number }>

// 4 bits per channel: 4096 buckets, coarse enough to merge JPEG noise, fine enough to keep distinct hues
const QUANT_SHIFT = 4

/**
 * Builds a color histogram from raw RGBA pixels (as returned by canvas getImageData).
 * Every image ends up with a total weight of 1, so a big cover doesn't count more than a small one.
 */
export function buildHistogram(pixels: Uint8ClampedArray, weight = 1): ColorHistogram {
  const histogram: ColorHistogram = new Map()
  let opaque = 0

  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3]! < 128) {
      continue
    }

    const r = pixels[i]!
    const g = pixels[i + 1]!
    const b = pixels[i + 2]!
    const key = ((r >> QUANT_SHIFT) << 8) | ((g >> QUANT_SHIFT) << 4) | (b >> QUANT_SHIFT)
    const bucket = histogram.get(key) ?? { count: 0, r: 0, g: 0, b: 0 }
    bucket.count++
    bucket.r += r
    bucket.g += g
    bucket.b += b
    histogram.set(key, bucket)
    opaque++
  }

  if (opaque > 0) {
    const scale = weight / opaque
    for (const bucket of histogram.values()) {
      // Scaling sums and count together keeps the average color of the bucket unchanged
      bucket.r *= scale
      bucket.g *= scale
      bucket.b *= scale
      bucket.count *= scale
    }
  }

  return histogram
}

/** Merges several histograms (one per album) into a single one, each multiplied by its weight (default 1). */
export function mergeHistograms(histograms: ColorHistogram[], weights?: number[]): ColorHistogram {
  const merged: ColorHistogram = new Map()

  for (const [index, histogram] of histograms.entries()) {
    const weight = weights?.[index] ?? 1
    for (const [key, bucket] of histogram) {
      const target = merged.get(key) ?? { count: 0, r: 0, g: 0, b: 0 }
      target.count += bucket.count * weight
      target.r += bucket.r * weight
      target.g += bucket.g * weight
      target.b += bucket.b * weight
      merged.set(key, target)
    }
  }

  return merged
}

/**
 * Picks the most representative and distinct colors of a histogram.
 * Saturated colors get a boost so a palette isn't only the black/white backgrounds most covers share.
 */
export function extractPalette(histogram: ColorHistogram, size = 8): PaletteColor[] {
  const total = [...histogram.values()].reduce((sum, bucket) => sum + bucket.count, 0)
  if (total === 0) {
    return []
  }

  const candidates = [...histogram.values()]
    .map((bucket) => {
      const color = { r: bucket.r / bucket.count, g: bucket.g / bucket.count, b: bucket.b / bucket.count }
      const share = bucket.count / total
      return { ...color, share, score: share * (0.35 + saturation(color)) }
    })
    .sort((a, b) => b.score - a.score)

  const picked: typeof candidates = []
  for (const minDistance of [60, 40, 25, 15]) {
    for (const candidate of candidates) {
      if (picked.length >= size) {
        break
      }
      if (!picked.includes(candidate) && picked.every(color => colorDistance(color, candidate) >= minDistance)) {
        picked.push(candidate)
      }
    }
  }

  // Each picked color absorbs the share of the candidates closest to it, so weights reflect the whole playlist
  const weights = picked.map(() => 0)
  for (const candidate of candidates) {
    let nearest = 0
    picked.forEach((color, index) => {
      if (colorDistance(color, candidate) < colorDistance(picked[nearest]!, candidate)) {
        nearest = index
      }
    })
    weights[nearest]! += candidate.share
  }

  return picked
    .map((color, index) => {
      const rgb = { r: Math.round(color.r), g: Math.round(color.g), b: Math.round(color.b) }
      return { ...rgb, hex: toHex(rgb), weight: weights[index]! }
    })
    .sort((a, b) => b.weight - a.weight)
}

/** Perceptually weighted RGB distance ("redmean"), cheap and good enough for palette picking. */
export function colorDistance(a: RGB, b: RGB): number {
  const rMean = (a.r + b.r) / 2
  const dr = a.r - b.r
  const dg = a.g - b.g
  const db = a.b - b.b
  return Math.sqrt((2 + rMean / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rMean) / 256) * db * db) / 3
}

export function saturation({ r, g, b }: RGB): number {
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  return max === 0 ? 0 : (max - min) / max
}

/** Relative luminance (WCAG), 0 = black, 1 = white. */
export function luminance({ r, g, b }: RGB): number {
  const channel = (value: number) => {
    const v = value / 255
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
}

/** Black or white, whichever reads better on top of the given color. */
export function readableTextColor(background: RGB): string {
  return luminance(background) > 0.4 ? "#111111" : "#ffffff"
}

export function toHex({ r, g, b }: RGB): string {
  return `#${[r, g, b].map(v => Math.round(v).toString(16).padStart(2, "0")).join("")}`
}

/** Small deterministic PRNG, so the same seed always draws the same cover. */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6D2B79F5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
