interface User {
  id: string
  name: string
  email: string
  image?: string | null
  createdAt?: Date | string
  updatedAt?: Date | string
}

interface Playlist {
  id: string
  name: string
  description: string
  image: string | null
  tracksTotal: number
  ownerName: string
  isPublic: boolean | null
}

interface PlaylistTrack {
  id: string
  name: string
  artists: string[]
  durationMs: number
  externalUrl: string | null
  image: string | null
}

interface DialogPayloads {
  tracklist: Playlist | null
}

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
