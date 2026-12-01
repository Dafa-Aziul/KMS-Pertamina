import type { NotificationItem } from '~/composables/useNotifications'

export interface ResolvedNotificationRoute {
  path: string
  query?: Record<string, string>
}

/**
 * Notification Navigation Resolver (Frontend Nuxt 4)
 * Menentukan target route secara dinamis berdasarkan metadata eksplisit dari backend API:
 * - version_id
 * - application_id
 * - project_id
 *
 * Mengikuti arsitektur Backend Commit b07a495 & Runbook kms-notification-sse v2.0.0.
 * Zero hardcoded reference_url, zero string guessing.
 */
export function resolveNotificationRoute(notif: NotificationItem): ResolvedNotificationRoute | null {
  if (!notif) return null

  // 1. Kasus khusus: Akses dicabut (RESOURCE_UNASSIGNED)
  // Menghindari 403 Forbidden karena penugasan pengguna baru saja diakhiri
  if (notif.type === 'RESOURCE_UNASSIGNED') {
    if (notif.reference_type === 'PROJECT' || notif.project_id) {
      return { path: '/projects' }
    }
    return null
  }

  // 2. Prioritas 1: version_id tersedia
  // Mengarahkan ke detail aplikasi pada versi spesifik dengan deep-link tab kontekstual
  if (notif.version_id) {
    if (notif.application_id) {
      const query: Record<string, string> = {
        version_id: notif.version_id,
      }

      // Tentukan tab aktif berdasarkan jenis notifikasi (10 Seksi & Panel Approval)
      switch (notif.type) {
        case 'DOCUMENT_UPLOADED_BY_MEMBER':
          query.tab = 'documents'
          break

        case 'APPROVAL_REQUIRED':
        case 'VERSION_RESUBMITTED':
          return { path: '/approvals' }

        case 'VERSION_APPROVED':
        case 'VERSION_REJECTED':
          query.tab = 'verify'
          break

        case 'SECURITY_TAMPER_ALERT':
          query.tab = 'verify'
          break

        case 'VERSION_DRAFT_CREATED':
          query.tab = 'about'
          break

        case 'VERSION_PUBLISHED':
        default:
          // Tanpa tab khusus, default ke overview versi
          break
      }

      return {
        path: `/applications/${encodeURIComponent(notif.application_id)}`,
        query,
      }
    }

    // Edge case: version_id ada tapi tidak ada application_id
    // Sesuai aturan: JANGAN menebak URL jika metadata tidak relevan/lengkap
    return null
  }

  // 3. Prioritas 2: Hanya application_id tersedia (tanpa version_id)
  if (notif.application_id) {
    return {
      path: `/applications/${encodeURIComponent(notif.application_id)}`,
    }
  }

  // 4. Prioritas 3: Hanya project_id tersedia (tanpa application_id & version_id)
  if (notif.project_id) {
    return {
      path: `/projects/${encodeURIComponent(notif.project_id)}`,
    }
  }

  // 5. Tidak ada metadata resource yang relevan
  // JANGAN membuat URL berdasarkan tebakan. Kembalikan null (notifikasi hanya ditandai baca).
  return null
}
