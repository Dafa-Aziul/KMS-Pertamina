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

export interface NotificationPaginationMeta {
  page: number
  limit?: number
  total_items: number
  total_pages: number
  has_prev?: boolean
  has_next?: boolean
}

export interface NotificationsData {
  unread_count: number
  items: NotificationItem[]
  meta?: NotificationPaginationMeta | null
}
