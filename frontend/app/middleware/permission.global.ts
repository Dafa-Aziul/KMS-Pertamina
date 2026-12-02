export default defineNuxtRouteMiddleware(async (to) => {
  // Lewati halaman publik & halaman error sendiri
  if (to.path === '/login' || to.path === '/403') {
    return
  }

  const { user, isChecking, isSuperAdmin, hasPermission, fetchCurrentUser } = useAuth()

  // Pastikan state auth sudah terisi sebelum mengecek permission rute
  if (isChecking.value && !user.value) {
    await fetchCurrentUser()
  }

  // Jika belum login, biarkan guard layout/auth mengarahkan ke /login
  if (!user.value) {
    return
  }

  // Pemetaan proteksi rute administrasi sesuai Sidebar PBAC
  if (to.path.startsWith('/approvals/audit')) {
    if (!isSuperAdmin.value && !hasPermission('APPROVAL_VIEW_LOGS') && !hasPermission('APPROVAL_VERIFY_INTEGRITY')) {
      return navigateTo('/403', { replace: true })
    }
  } else if (to.path.startsWith('/functions')) {
    if (!isSuperAdmin.value && !hasPermission('FUNCTION_VIEW')) {
      return navigateTo('/403', { replace: true })
    }
  } else if (to.path.startsWith('/roles')) {
    if (!isSuperAdmin.value && !hasPermission('manage_roles')) {
      return navigateTo('/403', { replace: true })
    }
  } else if (to.path.startsWith('/users')) {
    if (!isSuperAdmin.value && !hasPermission('manage_users')) {
      return navigateTo('/403', { replace: true })
    }
  }
})
