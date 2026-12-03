import { resolveNotificationRoute, type ResolvedNotificationRoute } from '~/utils/notification-resolver'

export type ToastType = 'success' | 'error' | 'warning' | 'info'
export type ToastActionRoute = string | ResolvedNotificationRoute

export interface ToastOptions {
  id?: string
  duration?: number
  actionLabel?: string
  actionRoute?: ToastActionRoute
  onAction?: () => void
}

export interface ToastItem {
  id: string
  type: ToastType
  title: string
  message?: string
  duration: number
  actionLabel?: string
  actionRoute?: ToastActionRoute
  onAction?: () => void
  createdAt: number
}

const DEFAULT_DURATIONS: Record<ToastType, number> = {
  success: 4000,
  info: 4000,
  warning: 5000,
  error: 7000,
}

const MAX_VISIBLE_TOASTS = 4

export function useToast() {
  const toasts = useState<ToastItem[]>('global_toast_notifications', () => [])

  const dismiss = (id: string) => {
    toasts.value = toasts.value.filter((t) => t.id !== id)
  }

  const clear = () => {
    toasts.value = []
  }

  const add = (
    type: ToastType,
    title: string,
    message?: string,
    options?: ToastOptions
  ): string => {
    const id = options?.id || `toast_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
    const duration = options?.duration ?? DEFAULT_DURATIONS[type]

    // Remove existing with same ID if any
    const filtered = toasts.value.filter((t) => t.id !== id)

    const newItem: ToastItem = {
      id,
      type,
      title,
      message,
      duration,
      actionLabel: options?.actionLabel,
      actionRoute: options?.actionRoute,
      onAction: options?.onAction,
      createdAt: Date.now(),
    }

    // Keep within MAX_VISIBLE_TOASTS limit
    if (filtered.length >= MAX_VISIBLE_TOASTS) {
      filtered.shift()
    }

    toasts.value = [...filtered, newItem]
    return id
  }

  const success = (title: string, message?: string, options?: ToastOptions) => {
    return add('success', title, message, options)
  }

  const error = (title: string, message?: string, options?: ToastOptions) => {
    return add('error', title, message, options)
  }

  const warning = (title: string, message?: string, options?: ToastOptions) => {
    return add('warning', title, message, options)
  }

  const info = (title: string, message?: string, options?: ToastOptions) => {
    return add('info', title, message, options)
  }

  const fromSse = (rawItem: any) => {
    if (!rawItem) return
    const route = resolveNotificationRoute(rawItem)
    const type: ToastType = rawItem.type?.includes('REJECT')
      ? 'error'
      : rawItem.type?.includes('APPROV') || rawItem.type?.includes('PUBLISH')
      ? 'success'
      : 'info'

    return add(type, rawItem.title || 'Pemberitahuan Sistem', rawItem.message, {
      id: rawItem.id ? `sse_${rawItem.id}` : undefined,
      duration: type === 'error' ? 7000 : 5000,
      actionLabel: route ? 'Buka Dokumen' : undefined,
      actionRoute: route || undefined,
    })
  }

  return {
    toasts: computed(() => toasts.value),
    add,
    success,
    error,
    warning,
    info,
    fromSse,
    dismiss,
    clear,
  }
}
