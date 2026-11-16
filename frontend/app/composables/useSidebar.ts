import { getCurrentInstance } from 'vue'

/**
 * KMS Pertamina - Centralized Sidebar State Composable
 * Manages Desktop Collapse/Expand & Mobile Drawer state
 * Universal persistence using Nuxt useCookie + localStorage for zero flicker.
 */

export function useSidebar() {
  // Universal cookie for SSR + hydration without layout shift
  const collapsedCookie = useCookie<boolean>('kms_sidebar_collapsed', {
    default: () => false,
    watch: true,
    maxAge: 60 * 60 * 24 * 365, // 1 year
    sameSite: 'lax',
  })

  // Global shared state across all components and pages
  const isCollapsed = useState<boolean>('kms_sidebar_collapsed_state', () => {
    return Boolean(collapsedCookie.value)
  })

  // Mobile drawer state (open / closed)
  const isMobileOpen = useState<boolean>('kms_sidebar_mobile_open_state', () => false)

  // Client-side initialization to sync with localStorage if needed
  if (import.meta.client && getCurrentInstance()) {
    onMounted(() => {
      try {
        const local = localStorage.getItem('kms_sidebar_collapsed')
        if (local !== null) {
          const val = local === 'true'
          if (isCollapsed.value !== val) {
            isCollapsed.value = val
            collapsedCookie.value = val
          }
        }
      } catch {
        // Ignore localStorage access restrictions
      }
    })

    // Auto-close mobile drawer when navigating to a new route
    try {
      const route = useRoute()
      watch(
        () => route.fullPath,
        () => {
          if (isMobileOpen.value) {
            isMobileOpen.value = false
          }
        }
      )
    } catch {
      // Ignore if outside router context
    }
  }

  const toggleCollapse = () => {
    isCollapsed.value = !isCollapsed.value
    collapsedCookie.value = isCollapsed.value
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('kms_sidebar_collapsed', isCollapsed.value ? 'true' : 'false')
      } catch {}
    }
  }

  const setCollapsed = (val: boolean) => {
    isCollapsed.value = val
    collapsedCookie.value = val
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('kms_sidebar_collapsed', val ? 'true' : 'false')
      } catch {}
    }
  }

  const toggleMobile = () => {
    isMobileOpen.value = !isMobileOpen.value
  }

  const openMobile = () => {
    isMobileOpen.value = true
  }

  const closeMobile = () => {
    isMobileOpen.value = false
  }

  return {
    isCollapsed,
    isMobileOpen,
    toggleCollapse,
    setCollapsed,
    toggleMobile,
    openMobile,
    closeMobile,
  }
}
