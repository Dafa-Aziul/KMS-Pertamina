import { closeGlobalSse } from '~/composables/useNotifications'
import { resetGlobalAiChat } from '~/composables/useAiChat'
import { destroyActiveTourInstance } from '~/composables/useProductTour'

function safeResetState<T>(key: string, value: T): void {
  try {
    useState<T>(key).value = value
  } catch {
    // Ignore outside Nuxt context
  }
}

export function clearAllClientSessionState(userId?: string | null): void {
  closeGlobalSse()
  resetGlobalAiChat(userId)
  destroyActiveTourInstance()

  safeResetState<any>('auth_user', null)
  safeResetState<string[]>('auth_permissions', [])
  safeResetState<boolean>('notifications_sse_connected', false)
  safeResetState<number>('global_pending_approvals_count', 0)

  safeResetState<boolean>('kms_ai_chat_open', false)
  safeResetState<any[]>('kms_ai_chat_messages', [])
  safeResetState<string>('kms_ai_chat_draft', '')
  safeResetState<boolean>('kms_ai_chat_generating', false)
  safeResetState<string>('kms_ai_chat_error', '')

  safeResetState<any[]>('cached_functions_list', [])
  safeResetState<Record<string, any>>('kms_page_tour_context', {})
  safeResetState<any>('kms_breadcrumb_dynamic_context', null)
  safeResetState<any>('kms_breadcrumb_custom_override', null)

  safeResetState<boolean>('kms_header_notif_open', false)
  safeResetState<boolean>('kms_header_profile_open', false)
  safeResetState<boolean>('kms_header_search_open', false)

  try {
    const nuxtApp = useNuxtApp() as any
    nuxtApp?.$queryClient?.clear?.()
  } catch {
    // Ignore outside Nuxt context
  }
}
