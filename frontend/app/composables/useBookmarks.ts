import {
  bookmarkService,
  type BookmarkItemType,
  type BookmarkRecord,
  type CreateBookmarkPayload,
} from '~/services/bookmark.service'

const makeCompositeKey = (itemType: BookmarkItemType, itemId: string) => `${itemType}:${itemId}`

export function useBookmarks() {
  const { user } = useAuth()
  const { fetchApi } = useApi()
  const toast = useToast()

  const bookmarks = useState<BookmarkRecord[]>('kms_bookmarks_items', () => [])
  const loadedUserId = useState<string | null>('kms_bookmarks_loaded_user', () => null)
  const isLoading = useState<boolean>('kms_bookmarks_loading', () => false)
  const isValidating = useState<boolean>('kms_bookmarks_validating', () => false)
  const errorMessage = useState<string | null>('kms_bookmarks_error', () => null)
  const pendingKeys = useState<string[]>('kms_bookmarks_pending_keys', () => [])

  const bookmarkedKeySet = computed(() => {
    const set = new Set<string>()
    for (const item of bookmarks.value) {
      set.add(makeCompositeKey(item.item_type, item.item_id))
    }
    return set
  })

  const isBookmarked = (itemType: BookmarkItemType, itemId?: string | null): boolean => {
    if (!itemId) return false
    return bookmarkedKeySet.value.has(makeCompositeKey(itemType, itemId))
  }

  const isPending = (itemType: BookmarkItemType, itemId?: string | null): boolean => {
    if (!itemId) return false
    return pendingKeys.value.includes(makeCompositeKey(itemType, itemId))
  }

  const loadBookmarks = async (force = false) => {
    const currentUserId = user.value?.id
    if (!currentUserId) {
      bookmarks.value = []
      loadedUserId.value = null
      errorMessage.value = null
      return
    }

    if (!force && loadedUserId.value === currentUserId) {
      return
    }

    isLoading.value = true
    errorMessage.value = null
    try {
      const list = await bookmarkService.list(currentUserId)
      bookmarks.value = list
      loadedUserId.value = currentUserId
    } catch (err: any) {
      errorMessage.value = err?.message || 'Gagal memuat daftar favorit.'
    } finally {
      isLoading.value = false
    }
  }

  /**
   * Reconciles stored bookmarks against live RBAC-scoped backend Projects & Applications.
   * Ensures deleted or unauthorized items never render or crash the Favorit page,
   * and keeps metadata (title, status, counts) up to date.
   */
  const syncWithLiveAccess = async () => {
    const currentUserId = user.value?.id
    if (!currentUserId) return

    await loadBookmarks(true)
    if (!bookmarks.value.length) return

    isValidating.value = true
    errorMessage.value = null
    try {
      const [projectsRes, appsRes] = await Promise.all([
        fetchApi<any[]>('/projects?limit=200'),
        fetchApi<any[]>('/applications?limit=200'),
      ])

      const projectMap = new Map<string, any>()
      if (Array.isArray(projectsRes?.data)) {
        for (const p of projectsRes.data) {
          if (p?.id) projectMap.set(p.id, p)
        }
      }

      const appMap = new Map<string, any>()
      if (Array.isArray(appsRes?.data)) {
        for (const a of appsRes.data) {
          if (a?.id) appMap.set(a.id, a)
        }
      }

      const reconciled: BookmarkRecord[] = []
      for (const record of bookmarks.value) {
        if (record.item_type === 'PROJECT') {
          const live = projectMap.get(record.item_id)
          if (!live) continue
          reconciled.push({
            ...record,
            meta: {
              ...record.meta,
              title: live.project_name || record.meta.title,
              description: live.description ?? record.meta.description,
              division: live.division || record.meta.division,
              image_url: live.image_url ?? record.meta.image_url,
              applications_count: live.applications_count ?? record.meta.applications_count,
              route: `/projects/${live.id}`,
            },
          })
        } else if (record.item_type === 'APPLICATION') {
          const live = appMap.get(record.item_id)
          if (!live) continue
          reconciled.push({
            ...record,
            meta: {
              ...record.meta,
              title: live.application_name || record.meta.title,
              description: live.description ?? record.meta.description,
              status: live.development_status || record.meta.status,
              image_url: live.image_url ?? record.meta.image_url,
              project_id: live.project_id || record.meta.project_id,
              project_name: live.project_name || record.meta.project_name,
              route: `/applications/${live.id}`,
            },
          })
        } else if (record.item_type === 'DOCUMENT') {
          const parentAppId = record.meta.application_id
          // Enforce parent application access: if parent app is deleted or inaccessible, hide document bookmark
          if (parentAppId && !appMap.has(parentAppId)) continue
          const liveApp = parentAppId ? appMap.get(parentAppId) : null
          reconciled.push({
            ...record,
            meta: {
              ...record.meta,
              application_name: liveApp?.application_name || record.meta.application_name,
              project_id: liveApp?.project_id || record.meta.project_id,
              project_name: liveApp?.project_name || record.meta.project_name,
            },
          })
        }
      }

      bookmarks.value = reconciled
      await bookmarkService.replaceAll(currentUserId, reconciled)
    } catch (err: any) {
      errorMessage.value = err?.message || 'Gagal menyinkronkan data favorit dengan server.'
    } finally {
      isValidating.value = false
    }
  }

  const toggleBookmark = async (payload: CreateBookmarkPayload): Promise<boolean> => {
    const currentUserId = user.value?.id
    if (!currentUserId || !payload.item_id) return false

    // Ensure current user's bookmarks are hydrated before toggling
    if (loadedUserId.value !== currentUserId) {
      await loadBookmarks(true)
    }

    const key = makeCompositeKey(payload.item_type, payload.item_id)
    if (pendingKeys.value.includes(key)) {
      return isBookmarked(payload.item_type, payload.item_id)
    }

    pendingKeys.value = [...pendingKeys.value, key]
    const previous = [...bookmarks.value]
    const currentlySaved = isBookmarked(payload.item_type, payload.item_id)

    try {
      if (currentlySaved) {
        // Optimistic remove
        bookmarks.value = bookmarks.value.filter(
          (r) => !(r.item_type === payload.item_type && r.item_id === payload.item_id)
        )
        await bookmarkService.remove(currentUserId, payload.item_type, payload.item_id)
        toast.info('Dihapus dari Favorit', `"${payload.meta.title}" dihapus dari daftar favorit Anda.`)
        return false
      } else {
        // Optimistic add
        const optimistic: BookmarkRecord = {
          id: `temp_${key}_${Date.now()}`,
          user_id: currentUserId,
          item_id: payload.item_id,
          item_type: payload.item_type,
          created_at: new Date().toISOString(),
          meta: payload.meta,
        }
        bookmarks.value = [optimistic, ...bookmarks.value]
        const saved = await bookmarkService.add(currentUserId, payload)
        bookmarks.value = bookmarks.value.map((r) => (r.id === optimistic.id ? saved : r))
        toast.success('Disimpan ke Favorit', `"${payload.meta.title}" ditambahkan ke favorit Anda.`)
        return true
      }
    } catch (err: any) {
      // Rollback on failure
      bookmarks.value = previous
      toast.error('Gagal Memperbarui Favorit', err?.message || 'Terjadi kesalahan saat menyimpan perubahan.')
      return currentlySaved
    } finally {
      pendingKeys.value = pendingKeys.value.filter((k) => k !== key)
    }
  }

  const removeBookmarkByRecord = async (record: BookmarkRecord) => {
    await toggleBookmark({
      item_id: record.item_id,
      item_type: record.item_type,
      meta: record.meta,
    })
  }

  // Automatically hydrate/switch bookmarks whenever the authenticated user changes
  watch(
    () => user.value?.id,
    (newUserId) => {
      if (!newUserId) {
        bookmarks.value = []
        loadedUserId.value = null
        errorMessage.value = null
        return
      }
      if (loadedUserId.value !== newUserId) {
        loadBookmarks(true)
      }
    },
    { immediate: true }
  )

  return {
    bookmarks,
    isLoading,
    isValidating,
    errorMessage,
    isBookmarked,
    isPending,
    loadBookmarks,
    syncWithLiveAccess,
    toggleBookmark,
    removeBookmarkByRecord,
  }
}
