import { getApiBaseUrl } from './useApi'
import { useNotificationQueries } from './useNotificationQueries'
import type { NotificationItem } from '~/types/notification'

// Module-level singleton EventSource: ensures maximum ONE SSE connection across the whole frontend
let globalEventSource: EventSource | null = null

export function closeGlobalSse(): void {
  if (!globalEventSource) return
  try {
    globalEventSource.close()
  } catch {
    // ignore
  }
  globalEventSource = null
}

export function useNotifications() {
  const { user } = useAuth()
  const isConnected = useState<boolean>('notifications_sse_connected', () => false)

  const {
    useNotificationsList,
    useMarkAsReadMutation,
    useMarkAllAsReadMutation,
    useDeleteNotificationMutation,
    prependNotificationToCache,
    updateUnreadCountInCache,
    invalidateNotifications,
  } = useNotificationQueries()

  // TanStack Query instance for notifications list (only runs when authenticated)
  const listQuery = useNotificationsList({
    limit: 15,
    enabled: computed(() => Boolean(user.value?.id)),
  })

  // Mutations with optimistic updates
  const markAsReadMutation = useMarkAsReadMutation()
  const markAllAsReadMutation = useMarkAllAsReadMutation()
  const deleteMutation = useDeleteNotificationMutation()

  // Reactive computed properties (100% backwards-compatible with Header.vue)
  const notifications = computed<NotificationItem[]>(() => listQuery.data.value?.items || [])
  const unreadCount = computed<number>(() => listQuery.data.value?.unread_count ?? 0)
  const isLoading = computed<boolean>(() => listQuery.isLoading.value)
  const isError = computed<boolean>(() => listQuery.isError.value)

  const fetchNotifications = async () => {
    return await listQuery.refetch()
  }

  const markAllAsRead = async () => {
    try {
      await markAllAllMutationExecution()
    } catch (e) {
      // ignore
    }
  }

  const markAllAllMutationExecution = async () => {
    return await markAllAsReadMutation.mutateAsync()
  }

  const markAsRead = async (id: string) => {
    try {
      return await markAsReadMutation.mutateAsync(id)
    } catch (e) {
      // ignore
    }
  }

  const deleteNotification = async (id: string) => {
    try {
      return await deleteMutation.mutateAsync(id)
    } catch (e) {
      // ignore
    }
  }

  const closeSse = () => {
    closeGlobalSse()
    isConnected.value = false
  }

  const initSse = () => {
    if (typeof window === 'undefined') return

    // If an existing stream is already active/connecting, do not create duplicate socket!
    if (globalEventSource) {
      if (
        globalEventSource.readyState === EventSource.OPEN ||
        globalEventSource.readyState === EventSource.CONNECTING
      ) {
        return
      }
      closeSse()
    }

    try {
      const baseUrl = getApiBaseUrl()
      const source = new EventSource(`${baseUrl}/notifications/stream`, {
        withCredentials: true,
      })
      globalEventSource = source

      source.addEventListener('connected', (e: MessageEvent) => {
        isConnected.value = true
        try {
          const data = JSON.parse(e.data)
          if (typeof data.unread_count === 'number') {
            updateUnreadCountInCache(data.unread_count)
          }
        } catch {}
      })

      source.addEventListener('notification', (e: MessageEvent) => {
        try {
          const rawItem = JSON.parse(e.data)
          prependNotificationToCache(rawItem)

          // Trigger live real-time toast notification
          const toast = useToast()
          toast.fromSse(rawItem)
        } catch {}
      })

      source.addEventListener('unread_count_updated', (e: MessageEvent) => {
        try {
          const data = JSON.parse(e.data)
          if (typeof data.unread_count === 'number') {
            updateUnreadCountInCache(data.unread_count)
          }
        } catch {}
      })

      source.onerror = () => {
        isConnected.value = false
        if (source.readyState === EventSource.CLOSED) {
          closeSse()
        }
      }
    } catch (err) {
      console.warn('SSE connection failed', err)
      closeSse()
    }
  }

  // Clear all cached state and socket on logout / user switch
  const resetNotificationsState = () => {
    closeSse()
    invalidateNotifications()
  }

  return {
    notifications,
    unreadCount,
    isLoading,
    isError,
    isConnected,
    listQuery,
    fetchNotifications,
    markAllAsRead,
    markAsRead,
    deleteNotification,
    initSse,
    closeSse,
    resetNotificationsState,
    invalidateNotifications,
  }
}
