import { getApiBaseUrl } from './useApi'

export interface NotificationItem {
  id: string
  user_id?: string
  title: string
  message: string
  type: string
  reference_type?: 'PROJECT' | 'APPLICATION' | 'VERSION' | string | null
  reference_id?: string | null
  project_id?: string | null
  application_id?: string | null
  version_id?: string | null
  is_read: boolean
  read_at?: string | null
  actor?: {
    id: string
    name: string
    job_title?: string | null
  } | null
  created_at: string
}

// Module-level singleton EventSource: ensures maximum ONE SSE connection across the whole frontend
let globalEventSource: EventSource | null = null

export function useNotifications() {
  const notifications = useState<NotificationItem[]>('notifications_list', () => [])
  const unreadCount = useState<number>('notifications_unread_count', () => 0)
  const isConnected = useState<boolean>('notifications_sse_connected', () => false)

  const { fetchApi } = useApi()

  const mapNotificationDto = (item: any): NotificationItem => ({
    id: item.id,
    user_id: item.user_id,
    title: item.title,
    message: item.message,
    type: item.type,
    reference_type: item.reference_type ?? null,
    reference_id: item.reference_id ?? null,
    project_id: item.project_id ?? null,
    application_id: item.application_id ?? null,
    version_id: item.version_id ?? null,
    is_read: Boolean(item.is_read),
    read_at: item.read_at ?? null,
    actor: item.actor
      ? {
          id: item.actor.id,
          name: item.actor.name,
          job_title: item.actor.job_title ?? null,
        }
      : null,
    created_at: item.created_at,
  })

  const fetchNotifications = async () => {
    try {
      const res = await fetchApi<any>('/notifications?limit=15')
      if (res.success && res.data) {
        notifications.value = (res.data.items || []).map(mapNotificationDto)
        unreadCount.value = typeof res.data.unread_count === 'number' ? res.data.unread_count : 0
      }
    } catch (e) {
      // ignore
    }
  }

  const markAllAsRead = async () => {
    try {
      await fetchApi('/notifications/read-all', { method: 'PATCH' })
      unreadCount.value = 0
      notifications.value.forEach((n) => (n.is_read = true))
    } catch (e) {
      // ignore
    }
  }

  const markAsRead = async (id: string) => {
    try {
      await fetchApi(`/notifications/${id}/read`, { method: 'PATCH' })
      const item = notifications.value.find((n) => n.id === id)
      if (item && !item.is_read) {
        item.is_read = true
        unreadCount.value = Math.max(0, unreadCount.value - 1)
      }
    } catch (e) {
      // ignore
    }
  }

  const closeSse = () => {
    if (globalEventSource) {
      try {
        globalEventSource.close()
      } catch (err) {
        // ignore
      }
      globalEventSource = null
      isConnected.value = false
    }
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
      // If closed or errored, close and clean it up first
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
            unreadCount.value = data.unread_count
          }
        } catch {}
      })

      source.addEventListener('notification', (e: MessageEvent) => {
        try {
          const rawItem = JSON.parse(e.data)
          const item = mapNotificationDto(rawItem)
          notifications.value.unshift(item)
          unreadCount.value += 1
        } catch {}
      })

      source.addEventListener('unread_count_updated', (e: MessageEvent) => {
        try {
          const data = JSON.parse(e.data)
          if (typeof data.unread_count === 'number') {
            unreadCount.value = data.unread_count
          }
        } catch {}
      })

      source.onerror = () => {
        isConnected.value = false
        // If connection is dead, close it so it doesn't hold open zombie sockets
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
    notifications.value = []
    unreadCount.value = 0
  }

  return {
    notifications,
    unreadCount,
    isConnected,
    fetchNotifications,
    markAllAsRead,
    markAsRead,
    initSse,
    closeSse,
    resetNotificationsState,
  }
}
