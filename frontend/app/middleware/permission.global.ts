export default defineNuxtRouteMiddleware(async (to) => {
  const path = to.path.toLowerCase()

  // Lewati halaman publik & halaman error sendiri
  if (path === '/login' || path === '/403') {
    return
  }

  const { user, isChecking, isSuperAdmin, hasPermission, fetchCurrentUser } = useAuth()

  // Pastikan state auth sudah terisi sebelum mengecek permission rute
  if (isChecking.value && !user.value) {
    await fetchCurrentUser()
  }

  // Redirect langsung ke /login sebelum layout/halaman privat sempat mount & memicu badai 401
  if (!user.value) {
    return navigateTo('/login', { replace: true })
  }

  // Pemetaan proteksi rute administrasi sesuai Sidebar PBAC (case-insensitive)
  if (path.startsWith('/approvals/audit')) {
    if (!isSuperAdmin.value && !hasPermission('APPROVAL_VIEW_LOGS') && !hasPermission('APPROVAL_VERIFY_INTEGRITY')) {
      return navigateTo('/403', { replace: true })
    }
  } else if (path.startsWith('/functions')) {
    if (!isSuperAdmin.value && !hasPermission('FUNCTION_VIEW')) {
      return navigateTo('/403', { replace: true })
    }
  } else if (path.startsWith('/roles')) {
    if (!isSuperAdmin.value && !hasPermission('manage_roles')) {
      return navigateTo('/403', { replace: true })
    }
  } else if (path.startsWith('/users')) {
    if (!isSuperAdmin.value && !hasPermission('manage_users')) {
      return navigateTo('/403', { replace: true })
    }
  }
})
