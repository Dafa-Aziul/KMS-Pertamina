import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/vue-query'
import type { Ref } from 'vue'
import { queryKeys } from '~/constants/queryKeys'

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

export interface NotificationsData {
  unread_count: number
  items: NotificationItem[]
  meta?: any
}

export interface NotificationListParams {
  limit?: number | Ref<number>
  page?: number | Ref<number>
  unreadOnly?: boolean | Ref<boolean>
  type?: string | Ref<string>
  enabled?: boolean | Ref<boolean>
}

export function mapNotificationDto(item: any): NotificationItem {
  return {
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
  }
}

export function useNotificationQueries() {
  const { fetchApi } = useApi()
  const queryClient = useQueryClient()

  /**
   * Query untuk mengambil riwayat notifikasi terpaginasi beserta angka unread_count
   */
  const useNotificationsList = (params?: NotificationListParams) => {
    const limitRef = computed(() => unref(params?.limit) || 15)
    const pageRef = computed(() => unref(params?.page) || 1)
    const unreadOnlyRef = computed(() => Boolean(unref(params?.unreadOnly)))
    const typeRef = computed(() => unref(params?.type) || '')
    const enabledRef = computed(() => (params?.enabled !== undefined ? Boolean(unref(params.enabled)) : true))

    return useQuery({
      queryKey: computed(() =>
        queryKeys.notifications.list({
          page: pageRef.value,
          limit: limitRef.value,
          unread_only: unreadOnlyRef.value,
          type: typeRef.value,
        })
      ),
      queryFn: async (): Promise<NotificationsData> => {
        let url = `/notifications?page=${pageRef.value}&limit=${limitRef.value}`
        if (unreadOnlyRef.value) url += `&unread_only=true`
        if (typeRef.value) url += `&type=${encodeURIComponent(typeRef.value)}`

        const res = await fetchApi<any>(url)
        const unreadCount = typeof res.data?.unread_count === 'number' ? res.data.unread_count : 0
        const rawItems = Array.isArray(res.data?.items) ? res.data.items : []
        const items = rawItems.map(mapNotificationDto)

        return {
          unread_count: unreadCount,
          items,
          meta: res.meta || null,
        }
      },
      enabled: enabledRef,
      placeholderData: keepPreviousData,
      staleTime: 1000 * 30, // 30 detik (SSE akan meng-update secara real-time)
    })
  }

  /**
   * Mutasi untuk menandai 1 notifikasi sebagai sudah dibaca (dengan Optimistic Update)
   */
  const useMarkAsReadMutation = () => {
    return useMutation({
      mutationFn: async (notificationId: string) => {
        const res = await fetchApi<any>(`/notifications/${encodeURIComponent(notificationId)}/read`, {
          method: 'PATCH',
        })
        return res.data
      },
      onMutate: async (notificationId: string) => {
        // Cancel ongoing refetches so they don't overwrite optimistic update
        await queryClient.cancelQueries({ queryKey: queryKeys.notifications.all })

        // Snapshot previous queries data for rollback
        const previousData = queryClient.getQueriesData<NotificationsData>({
          queryKey: queryKeys.notifications.all,
        })

        // Optimistically update all notifications queries in cache
        queryClient.setQueriesData<NotificationsData>(
          { queryKey: queryKeys.notifications.all },
          (old) => {
            if (!old) return old
            let decrementCount = false
            const nextItems = old.items.map((item) => {
              if (item.id === notificationId && !item.is_read) {
                decrementCount = true
                return { ...item, is_read: true, read_at: new Date().toISOString() }
              }
              return item
            })

            return {
              ...old,
              items: nextItems,
              unread_count: decrementCount ? Math.max(0, old.unread_count - 1) : old.unread_count,
            }
          }
        )

        return { previousData }
      },
      onError: (_err, _id, context) => {
        // Rollback on error
        if (context?.previousData) {
          context.previousData.forEach(([key, val]) => {
            queryClient.setQueryData(key, val)
          })
        }
      },
      onSettled: () => {
        queryClient.invalidateQueries({ queryKey: queryKeys.notifications.all })
      },
    })
  }

  /**
   * Mutasi untuk menandai seluruh notifikasi user sebagai sudah dibaca (Optimistic Update)
   */
  const useMarkAllAsReadMutation = () => {
    return useMutation({
      mutationFn: async () => {
        const res = await fetchApi<any>('/notifications/read-all', { method: 'PATCH' })
        return res.data
      },
      onMutate: async () => {
        await queryClient.cancelQueries({ queryKey: queryKeys.notifications.all })

        const previousData = queryClient.getQueriesData<NotificationsData>({
          queryKey: queryKeys.notifications.all,
        })

        queryClient.setQueriesData<NotificationsData>(
          { queryKey: queryKeys.notifications.all },
          (old) => {
            if (!old) return old
            return {
              ...old,
              unread_count: 0,
              items: old.items.map((item) => ({
                ...item,
                is_read: true,
                read_at: item.read_at || new Date().toISOString(),
              })),
            }
          }
        )

        return { previousData }
      },
      onError: (_err, _vars, context) => {
        if (context?.previousData) {
          context.previousData.forEach(([key, val]) => {
            queryClient.setQueryData(key, val)
          })
        }
      },
      onSettled: () => {
        queryClient.invalidateQueries({ queryKey: queryKeys.notifications.all })
      },
    })
  }

  /**
   * Mutasi untuk menghapus notifikasi (Soft Delete)
   */
  const useDeleteNotificationMutation = () => {
    return useMutation({
      mutationFn: async (notificationId: string) => {
        const res = await fetchApi<any>(`/notifications/${encodeURIComponent(notificationId)}`, {
          method: 'DELETE',
        })
        return res.data
      },
      onMutate: async (notificationId: string) => {
        await queryClient.cancelQueries({ queryKey: queryKeys.notifications.all })
        const previousData = queryClient.getQueriesData<NotificationsData>({
          queryKey: queryKeys.notifications.all,
        })

        queryClient.setQueriesData<NotificationsData>(
          { queryKey: queryKeys.notifications.all },
          (old) => {
            if (!old) return old
            const target = old.items.find((item) => item.id === notificationId)
            const wasUnread = target && !target.is_read
            return {
              ...old,
              items: old.items.filter((item) => item.id !== notificationId),
              unread_count: wasUnread ? Math.max(0, old.unread_count - 1) : old.unread_count,
            }
          }
        )

        return { previousData }
      },
      onError: (_err, _vars, context) => {
        if (context?.previousData) {
          context.previousData.forEach(([key, val]) => {
            queryClient.setQueryData(key, val)
          })
        }
      },
      onSettled: () => {
        queryClient.invalidateQueries({ queryKey: queryKeys.notifications.all })
      },
    })
  }

  /**
   * Helper untuk menyisipkan notifikasi baru dari event SSE secara langsung ke TanStack cache
   */
  const prependNotificationToCache = (rawItem: any) => {
    const item = mapNotificationDto(rawItem)

    queryClient.setQueriesData<NotificationsData>(
      { queryKey: queryKeys.notifications.all },
      (old) => {
        if (!old) {
          return {
            unread_count: 1,
            items: [item],
          }
        }
        // Avoid duplicate items if SSE fired while query fetched
        const exists = old.items.some((existing) => existing.id === item.id)
        if (exists) return old

        return {
          ...old,
          unread_count: old.unread_count + 1,
          items: [item, ...old.items],
        }
      }
    )
  }

  /**
   * Helper untuk memperbarui unread_count dari event SSE
   */
  const updateUnreadCountInCache = (count: number) => {
    queryClient.setQueriesData<NotificationsData>(
      { queryKey: queryKeys.notifications.all },
      (old) => {
        if (!old) return old
        return {
          ...old,
          unread_count: Math.max(0, count),
        }
      }
    )
  }

  /**
   * Invalidate seluruh query notifikasi
   */
  const invalidateNotifications = () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.notifications.all })
  }

  return {
    useNotificationsList,
    useMarkAsReadMutation,
    useMarkAllAsReadMutation,
    useDeleteNotificationMutation,
    prependNotificationToCache,
    updateUnreadCountInCache,
    invalidateNotifications,
  }
}
