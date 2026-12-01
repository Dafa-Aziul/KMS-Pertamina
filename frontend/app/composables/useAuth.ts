import { useQueryClient } from '@tanstack/vue-query'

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
}

export function useAuth() {
  const user = useState<AuthUser | null>('auth_user', () => null)
  const permissions = useState<string[]>('auth_permissions', () => [])
  const isChecking = useState<boolean>('auth_checking', () => true)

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
    // Immediately terminate SSE socket connection and clear user-scoped AI chat state
    try {
      const { resetNotificationsState } = useNotifications()
      resetNotificationsState()
    } catch {}
    try {
      const { clearChat } = useAiChat()
      clearChat()
    } catch {}
    try {
      const { destroyActiveTour } = useProductTour()
      destroyActiveTour()
    } catch {}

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
