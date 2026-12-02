export type BookmarkItemType = 'APPLICATION' | 'PROJECT' | 'DOCUMENT'

export interface BookmarkMetadata {
  title: string
  description?: string | null
  status?: string | null
  image_url?: string | null
  division?: string | null
  project_id?: string | null
  project_name?: string | null
  application_id?: string | null
  application_name?: string | null
  version_id?: string | null
  applications_count?: number | null
  document_category?: string | null
  document_date?: string | null
  file_name?: string | null
  route: string
}

export interface BookmarkRecord {
  id: string
  user_id: string
  item_id: string
  item_type: BookmarkItemType
  created_at: string
  meta: BookmarkMetadata
}

export interface CreateBookmarkPayload {
  item_id: string
  item_type: BookmarkItemType
  meta: BookmarkMetadata
}

export interface IBookmarkAdapter {
  list(userId: string): Promise<BookmarkRecord[]>
  add(userId: string, payload: CreateBookmarkPayload): Promise<BookmarkRecord>
  remove(userId: string, itemType: BookmarkItemType, itemId: string): Promise<void>
  replaceAll(userId: string, records: BookmarkRecord[]): Promise<void>
}

const STORAGE_PREFIX = 'kms_bookmarks_v1:'

const getStorageKey = (userId: string) => `${STORAGE_PREFIX}${userId}`

const generateBookmarkId = (): string => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `bm_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`
}

const readLocalRecords = (userId: string): BookmarkRecord[] => {
  if (!import.meta.client || !userId) return []
  try {
    const raw = window.localStorage.getItem(getStorageKey(userId))
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (r: any): r is BookmarkRecord =>
        r &&
        typeof r.id === 'string' &&
        typeof r.item_id === 'string' &&
        (r.item_type === 'APPLICATION' || r.item_type === 'PROJECT' || r.item_type === 'DOCUMENT') &&
        r.user_id === userId &&
        r.meta &&
        typeof r.meta.title === 'string'
    )
  } catch {
    return []
  }
}

const writeLocalRecords = (userId: string, records: BookmarkRecord[]): void => {
  if (!import.meta.client || !userId) return
  window.localStorage.setItem(getStorageKey(userId), JSON.stringify(records))
}

/**
 * Local per-user adapter.
 * Swap this adapter with an HTTP REST adapter once backend /bookmarks endpoints are introduced.
 */
class LocalBookmarkAdapter implements IBookmarkAdapter {
  async list(userId: string): Promise<BookmarkRecord[]> {
    return readLocalRecords(userId)
  }

  async add(userId: string, payload: CreateBookmarkPayload): Promise<BookmarkRecord> {
    const existing = readLocalRecords(userId)
    const found = existing.find(
      (r) => r.item_type === payload.item_type && r.item_id === payload.item_id
    )
    if (found) {
      // Update metadata in place without creating duplicates
      const updated: BookmarkRecord = {
        ...found,
        meta: { ...found.meta, ...payload.meta },
      }
      const next = existing.map((r) => (r.id === found.id ? updated : r))
      writeLocalRecords(userId, next)
      return updated
    }

    const record: BookmarkRecord = {
      id: generateBookmarkId(),
      user_id: userId,
      item_id: payload.item_id,
      item_type: payload.item_type,
      created_at: new Date().toISOString(),
      meta: payload.meta,
    }
    writeLocalRecords(userId, [record, ...existing])
    return record
  }

  async remove(userId: string, itemType: BookmarkItemType, itemId: string): Promise<void> {
    const existing = readLocalRecords(userId)
    const next = existing.filter(
      (r) => !(r.item_type === itemType && r.item_id === itemId)
    )
    writeLocalRecords(userId, next)
  }

  async replaceAll(userId: string, records: BookmarkRecord[]): Promise<void> {
    writeLocalRecords(userId, records)
  }
}

export const bookmarkService: IBookmarkAdapter = new LocalBookmarkAdapter()
