interface User {
  id: string
  name: string
  image?: string | null
}

interface Playlist {
  id: string
  name: string
  description: string
  image: string | null
  tracksTotal: number
  ownerName: string
  isPublic: boolean | null
  ownerId: string | null
  externalUrl: string | null
  snapshotId: string | null
}

interface PlaylistTrack {
  id: string
  name: string
  artists: string[]
  durationMs: number
  externalUrl: string | null
  image: string | null
  uri: string | null
  album: string | null
  addedAt: string | null
  position?: number
}

interface DialogPayloads {
  tracklist: Playlist | null
}

interface RGB {
  r: number
  g: number
  b: number
}

interface PaletteColor extends RGB {
  hex: string
  weight: number
}

type ColorHistogram = Map<number, { count: number, r: number, g: number, b: number }>

interface Toast {
  id: string
  message: string
  type: "success" | "danger" | "warning" | "info"
  duration?: number
}

interface ConfirmOptions {
  title: string
  message: string
  confirmLabel?: string
  cancelLabel?: string
  variant?: "primary" | "danger" | "warning"
}

interface UIState {
  dialogs: { [K in keyof DialogPayloads]: { isOpen: boolean, data: DialogPayloads[K] } }
  toasts: Toast[]
  confirmation: { isOpen: boolean, options: ConfirmOptions | null }
}
