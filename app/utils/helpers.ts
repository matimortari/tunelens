/**
 * Returns a formatted date string or a placeholder if the date is null/undefined.
 */
export function formatDate(date?: string | Date | null): string {
  if (!date) {
    return "-"
  }

  const dt = typeof date === "string" ? new Date(date) : date
  const formatted = dt.toLocaleDateString("en-US", { year: "2-digit", month: "short", day: "numeric" })
  return `${formatted.charAt(0).toLowerCase() + formatted.slice(1)}, ${dt.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: false })}`
}

/**
 * Extracts the error message from various error formats (Nuxt/H3/Zod).
 */
export function getErrorMessage(err: unknown, fallback: string): string {
  if (err && typeof err === "object") {
    const e = err as {
      data?: { statusText?: string, message?: string, issues?: Array<{ message: string }> }
      statusText?: string
      message?: string
    }
    if (e.data?.issues?.length) {
      return e.data.issues.map(i => i.message).join(", ")
    }

    return e.data?.statusText || e.data?.message || e.statusText || e.message || fallback
  }

  return fallback
}

/**
 * Formats a track duration as "3:45" or "1:02:03".
 */
export function formatDuration(ms: number): string {
  const total = Math.floor(ms / 1000)
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor(total / 60) % 60
  const seconds = String(total % 60).padStart(2, "0")

  return hours ? `${hours}:${String(minutes).padStart(2, "0")}:${seconds}` : `${minutes}:${seconds}`
}

/**
 * Formats a playlist duration as "3 hr 12 min" or "45 min".
 */
export function formatTotalDuration(ms: number): string {
  const minutes = Math.round(ms / 60000)

  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} hr ${minutes % 60} min`
}
