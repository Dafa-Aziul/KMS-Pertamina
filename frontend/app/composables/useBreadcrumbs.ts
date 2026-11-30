export interface BreadcrumbItem {
  label: string
  to?: string
  current?: boolean
}

interface DynamicBreadcrumbContext {
  path: string
  projectId?: string
  projectName?: string
  applicationId?: string
  applicationName?: string
  sectionLabel?: string
}

const SECTION_LABELS: Record<string, string> = {
  about: 'About',
  information: 'Information',
  links: 'Links',
  roles: 'Roles',
  features: 'Features',
  architecture: 'Architecture',
  tech_stacks: 'Tech Stacks',
  history: 'History',
  team: 'Team',
  documents: 'Documents',
  mindmap: 'Mindmap',
  verify: 'Audit Kriptografi',
}

export function formatSectionBreadcrumbLabel(tabId?: string | null): string {
  if (!tabId) return 'About'
  return SECTION_LABELS[tabId] || tabId
}

export function useBreadcrumbs() {
  const route = useRoute()

  const dynamicContext = useState<DynamicBreadcrumbContext | null>(
    'kms_breadcrumb_dynamic_context',
    () => null
  )

  const customOverride = useState<{ path: string; items: BreadcrumbItem[] } | null>(
    'kms_breadcrumb_custom_override',
    () => null
  )

  const setProjectBreadcrumb = (projectName?: string | null, projectId?: string) => {
    dynamicContext.value = {
      path: route.path,
      projectId: projectId || (route.params.id as string) || undefined,
      projectName: projectName?.trim() || undefined,
    }
  }

  const setApplicationBreadcrumb = (payload: {
    applicationName?: string | null
    applicationId?: string
    projectName?: string | null
    projectId?: string
    sectionLabel?: string | null
  }) => {
    dynamicContext.value = {
      path: route.path,
      applicationId: payload.applicationId || (route.params.id as string) || undefined,
      applicationName: payload.applicationName?.trim() || undefined,
      projectId: payload.projectId || undefined,
      projectName: payload.projectName?.trim() || undefined,
      sectionLabel: payload.sectionLabel?.trim() || undefined,
    }
  }

  const setCustomBreadcrumbs = (items: BreadcrumbItem[] | null) => {
    if (!items || !items.length) {
      customOverride.value = null
      return
    }
    customOverride.value = {
      path: route.path,
      items,
    }
  }

  const clearDynamicBreadcrumbs = () => {
    dynamicContext.value = null
    customOverride.value = null
  }

  const breadcrumbs = computed<BreadcrumbItem[]>(() => {
    const path = route.path

    // 1. Custom page-level override if explicitly set for this exact path
    if (customOverride.value && customOverride.value.path === path) {
      return customOverride.value.items.map((item, idx, arr) => ({
        ...item,
        current: idx === arr.length - 1,
        to: idx === arr.length - 1 ? undefined : item.to,
      }))
    }

    const ctx = dynamicContext.value?.path === path ? dynamicContext.value : null

    // 2. Root / Dashboard
    if (path === '/' || path === '/dashboard') {
      return [{ label: 'Dashboard', current: true }]
    }

    const root: BreadcrumbItem = { label: 'Dashboard', to: '/dashboard' }

    // 3. Projects & Apps list
    if (path === '/projects') {
      return [root, { label: 'Projects & Apps', current: true }]
    }

    // 4. Project Detail (/projects/:id)
    if (path.startsWith('/projects/')) {
      return [
        root,
        { label: 'Projects & Apps', to: '/projects' },
        {
          label: ctx?.projectName || 'Detail Proyek',
          current: true,
        },
      ]
    }

    // 5. Application Detail (/applications/:id)
    if (path.startsWith('/applications/')) {
      const appId = ctx?.applicationId || (route.params.id as string)
      const projectRoute = ctx?.projectId ? `/projects/${ctx.projectId}` : '/projects'
      const queryTab = typeof route.query.tab === 'string' ? route.query.tab : undefined
      const sectionLabel = ctx?.sectionLabel || formatSectionBreadcrumbLabel(queryTab)

      const items: BreadcrumbItem[] = [
        root,
        { label: 'Projects & Apps', to: '/projects' },
        {
          label: ctx?.projectName || 'Detail Proyek',
          to: projectRoute,
        },
        {
          label: ctx?.applicationName || 'Detail Aplikasi',
          to: appId ? `/applications/${appId}?tab=about` : undefined,
        },
        {
          label: sectionLabel,
          current: true,
        },
      ]

      return items
    }

    // 6. Governance & Approvals
    if (path === '/approvals') {
      return [root, { label: 'Approval Inbox', current: true }]
    }

    if (path === '/approvals/audit') {
      return [root, { label: 'Audit & Verifikasi', current: true }]
    }

    // 7. Administration
    if (path === '/functions') {
      return [root, { label: 'Divisi & Fungsi', current: true }]
    }

    if (path === '/roles') {
      return [root, { label: 'Role & PBAC', current: true }]
    }

    if (path === '/users') {
      return [root, { label: 'Pengguna & Scoping', current: true }]
    }

    // 8. Favorites, Notifications & Mindmap redirect
    if (path === '/favorites') {
      return [root, { label: 'Favorit', current: true }]
    }

    if (path === '/notifications') {
      return [root, { label: 'Notifikasi', current: true }]
    }

    if (path === '/mindmap') {
      return [root, { label: 'Mindmap', current: true }]
    }

    // 9. Graceful fallback for any future route
    const segments = path.split('/').filter(Boolean)
    const fallbackItems: BreadcrumbItem[] = [root]
    let accumulated = ''
    segments.forEach((seg, index) => {
      accumulated += `/${seg}`
      const isLast = index === segments.length - 1
      const label = seg
        .replace(/[-_]/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase())
      fallbackItems.push({
        label,
        to: isLast ? undefined : accumulated,
        current: isLast,
      })
    })

    return fallbackItems
  })

  return {
    breadcrumbs,
    setProjectBreadcrumb,
    setApplicationBreadcrumb,
    setCustomBreadcrumbs,
    clearDynamicBreadcrumbs,
  }
}
