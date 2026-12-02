import { useQueryClient } from '@tanstack/vue-query'
import { closeGlobalSse } from '~/composables/useNotifications'
import { resetGlobalAiChat } from '~/composables/useAiChat'
import { destroyActiveTourInstance } from '~/composables/useProductTour'

export interface AuthUser {
  id: string
  name: string
  email: string
  role: string
  role_name: string
  division: string
  function_id?: string
  job_title: string
  status: string
  is_active: boolean
  completed_tours?: string[]
}

export function useAuth() {
  const user = useState<AuthUser | null>('auth_user', () => null)
  const permissions = useState<string[]>('auth_permissions', () => [])
  const isChecking = useState<boolean>('auth_checking', () => true)
  const sseConnected = useState<boolean>('notifications_sse_connected', () => false)
  const aiMessages = useState<any[]>('kms_ai_chat_messages', () => [])
  const aiGenerating = useState<boolean>('kms_ai_chat_generating', () => false)
  const aiError = useState<string>('kms_ai_chat_error', () => '')
  const aiOpen = useState<boolean>('kms_ai_chat_open', () => false)
  const pendingApprovalsCount = useState<number>('global_pending_approvals_count', () => 0)

  const { fetchApi } = useApi()
  let queryClient: any = null
  try {
    queryClient = useQueryClient()
  } catch {}

  const isSuperAdmin = computed(() => {
    return user.value?.role === 'ROLE_SUPER_ADMIN' || permissions.value.includes('*')
  })

  const hasPermission = (permissionCode: string) => {
    if (isSuperAdmin.value) return true
    return permissions.value.includes(permissionCode)
  }

  const fetchCurrentUser = async () => {
    isChecking.value = true
    try {
      const res = await fetchApi<{ user: AuthUser; permissions: string[] }>('/auth/me')
      if (res.success && res.data) {
        user.value = res.data.user
        permissions.value = res.data.permissions || []
      } else {
        user.value = null
        permissions.value = []
      }
    } catch (err) {
      user.value = null
      permissions.value = []
    } finally {
      isChecking.value = false
    }
  }

  const login = async (email: string, password: string) => {
    const res = await fetchApi<{ user: AuthUser; permissions: string[] }>('/auth/login', {
      method: 'POST',
      body: { email, password },
    })

    if (res.success && res.data) {
      user.value = res.data.user
      permissions.value = res.data.permissions || []
      try {
        queryClient?.clear()
      } catch {}
    }
    return res
  }

  const logout = async () => {
    const currentUserId = user.value?.id
    // Terminate SSE, wipe AI chat, stop active tour, and reset badge without calling setup-only composables
    closeGlobalSse()
    sseConnected.value = false
    resetGlobalAiChat(currentUserId)
    aiMessages.value = []
    aiGenerating.value = false
    aiError.value = ''
    aiOpen.value = false
    destroyActiveTourInstance()
    pendingApprovalsCount.value = 0

    try {
      await fetchApi('/auth/logout', { method: 'POST' })
    } catch (e) {
      // ignore
    } finally {
      user.value = null
      permissions.value = []
      try {
        queryClient?.clear()
      } catch {}
      navigateTo('/login')
    }
  }

  const changePassword = async (
    currentPassword: string,
    newPassword: string,
    confirmPassword: string
  ) => {
    return await fetchApi('/auth/change-password', {
      method: 'PATCH',
      body: { currentPassword, newPassword, confirmPassword },
    })
  }

  return {
    user,
    permissions,
    isChecking,
    isSuperAdmin,
    hasPermission,
    fetchCurrentUser,
    login,
    logout,
    changePassword,
  }
}
