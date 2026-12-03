<script setup lang="ts">
import {
  Search,
  X,
  Layers,
  FolderKanban,
  Zap,
  FileText,
  Loader2,
  ArrowRight,
  Building2,
  KeyRound,
  Users,
  Compass,
} from 'lucide-vue-next'
import { highlightMatch } from '~/utils/sanitize'

const route = useRoute()
const { isSuperAdmin, hasPermission } = useAuth()
const query = ref('')
const isOpen = useState<boolean>('kms_header_search_open', () => false)
const isLoading = ref(false)
const searchInputRef = ref<HTMLInputElement | null>(null)
const selectedIndex = ref(-1)

const EMPTY_RESULTS = {
  applications: [],
  projects: [],
  features: [],
  documents: [],
  functions: [],
  roles: [],
  users: [],
}

const results = ref<any>({ ...EMPTY_RESULTS })
const totalMatches = ref(0)
const { fetchApi } = useApi()

// Preset recommendations when input is empty (filtered by PBAC permissions)
const QUICK_SUGGESTIONS = computed(() => {
  const items = [{ title: 'IT Digital Development', type: 'division', desc: 'Fungsi / Divisi Korporat' }]
  if (isSuperAdmin.value || hasPermission('FUNCTION_VIEW')) {
    items.push({ title: 'Divisi & Fungsi', type: 'page', desc: 'Menu Administrasi Divisi' })
  }
  if (isSuperAdmin.value || hasPermission('manage_roles')) {
    items.push({ title: 'Role Management', type: 'page', desc: 'Pengaturan Peran & Hak Akses' })
  }
  return items
})

// Static navigation pages indexed for global search
const NAV_PAGES = computed(() => {
  const pages = [
    { id: 'nav-dashboard', title: 'Dashboard', desc: 'Ringkasan Arsitektur & Pengetahuan Sistem', url: '/dashboard', keywords: 'dashboard beranda ringkasan statistik' },
    { id: 'nav-projects', title: 'Projects & Apps', desc: 'Direktori Proyek dan Aplikasi KMS', url: '/projects', keywords: 'projects proyek aplikasi apps direktori' },
    { id: 'nav-approvals', title: 'Approval Inbox', desc: 'Antrean Persetujuan Dokumen', url: '/approvals', keywords: 'approval inbox persetujuan review' },
  ]
  if (isSuperAdmin.value || hasPermission('APPROVAL_VIEW_LOGS') || hasPermission('APPROVAL_VERIFY_INTEGRITY')) {
    pages.push({ id: 'nav-audit', title: 'Audit & Verifikasi', desc: 'Log Audit Kriptografi HMAC-SHA256', url: '/approvals/audit', keywords: 'audit verifikasi log kriptografi' })
  }
  if (isSuperAdmin.value || hasPermission('FUNCTION_VIEW')) {
    pages.push({ id: 'nav-functions', title: 'Divisi & Fungsi', desc: 'Kelola Struktur Divisi & Fungsi Organisasi', url: '/functions', keywords: 'divisi fungsi departemen organisasi' })
  }
  if (isSuperAdmin.value || hasPermission('manage_roles')) {
    pages.push({ id: 'nav-roles', title: 'Role Management', desc: 'Kelola Peran & Matriks Izin PBAC', url: '/roles', keywords: 'role peran hak akses permission rbac pbac' })
  }
  if (isSuperAdmin.value || hasPermission('manage_users')) {
    pages.push({ id: 'nav-users', title: 'User Management', desc: 'Kelola Akun Karyawan & Penugasan', url: '/users', keywords: 'user pengguna karyawan akun' })
  }
  return pages
})

const matchedPages = computed(() => {
  const q = query.value.trim().toLowerCase()
  if (!q) return []
  return NAV_PAGES.value.filter(
    (p) =>
      p.title.toLowerCase().includes(q) ||
      p.desc.toLowerCase().includes(q) ||
      p.keywords.includes(q)
  )
})

const effectiveTotalMatches = computed(() => totalMatches.value + matchedPages.value.length)

// Flattened list of active results for keyboard navigation
interface FlatResultItem {
  id: string
  title: string
  subtitle: string
  category: 'query' | 'page' | 'app' | 'project' | 'feature' | 'document' | 'function' | 'role' | 'user' | 'suggestion'
  url: string
}

// Smart substring & word-start sorting (Prefix First)
function sortPrefixFirst<T extends Record<string, any>>(items: T[], key: string, q: string): T[] {
  if (!items || !items.length) return []
  const lowerQ = q.trim().toLowerCase()
  if (!lowerQ) return items

  return [...items].sort((a, b) => {
    const valA = String(a[key] || '').toLowerCase()
    const valB = String(b[key] || '').toLowerCase()

    // 1. Exact prefix match first (e.g. "Pertamina" starts with "pe")
    const exactA = valA.startsWith(lowerQ)
    const exactB = valB.startsWith(lowerQ)
    if (exactA && !exactB) return -1
    if (!exactA && exactB) return 1

    // 2. Word prefix match (e.g. "MyPertamina" -> "pertamina" starts with "pe")
    const wordsA = valA.split(/[\s_\-.]+/)
    const wordsB = valB.split(/[\s_\-.]+/)
    const wordA = wordsA.some((w) => w.startsWith(lowerQ))
    const wordB = wordsB.some((w) => w.startsWith(lowerQ))
    if (wordA && !wordB) return -1
    if (!wordA && wordB) return 1

    return 0
  })
}

// Computed sorted results so prefix matches always appear at the top
const sortedResults = computed(() => {
  const q = query.value.trim()
  return {
    applications: sortPrefixFirst(results.value.applications || [], 'application_name', q),
    projects: sortPrefixFirst(results.value.projects || [], 'project_name', q),
    features: sortPrefixFirst(results.value.features || [], 'feature_name', q),
    documents: sortPrefixFirst(results.value.documents || [], 'document_name', q),
    functions: sortPrefixFirst(results.value.functions || [], 'name', q),
    roles: sortPrefixFirst(results.value.roles || [], 'role_name', q),
    users: sortPrefixFirst(results.value.users || [], 'name', q),
  }
})

const flatItems = computed<FlatResultItem[]>(() => {
  const list: FlatResultItem[] = []
  const q = query.value.trim()

  if (!q) {
    // Show suggestions when empty
    QUICK_SUGGESTIONS.value.forEach((s, idx) => {
      list.push({
        id: `sug-${idx}`,
        title: s.title,
        subtitle: s.desc,
        category: 'suggestion',
        url: '',
      })
    })
    return list
  }

  // Row 1: Search as query
  list.push({
    id: 'query-search',
    title: q,
    subtitle: 'Cari di seluruh sistem KMS',
    category: 'query',
    url: '',
  })

  // Pages / Menus
  for (const page of matchedPages.value) {
    list.push({
      id: page.id,
      title: page.title,
      subtitle: page.desc,
      category: 'page',
      url: page.url,
    })
  }

  // Functions / Divisi
  for (const fn of sortedResults.value.functions) {
    list.push({
      id: `fn-${fn.id}`,
      title: fn.name,
      subtitle: fn.description || 'Divisi & Fungsi Organisasi',
      category: 'function',
      url: '/functions',
    })
  }

  // Roles
  for (const role of sortedResults.value.roles) {
    list.push({
      id: `role-${role.id}`,
      title: role.role_name,
      subtitle: `${role.role_code} • Role Management`,
      category: 'role',
      url: '/roles',
    })
  }

  // Users
  for (const u of sortedResults.value.users) {
    list.push({
      id: `user-${u.id}`,
      title: u.name,
      subtitle: `${u.email}${u.role_name ? ' • ' + u.role_name : ''}`,
      category: 'user',
      url: '/users',
    })
  }

  // Applications
  for (const app of sortedResults.value.applications) {
    list.push({
      id: `app-${app.id}`,
      title: app.application_name,
      subtitle: `Proyek: ${app.project_name || '-'} • ${app.development_status || 'DEV'}`,
      category: 'app',
      url: `/applications/${app.id}`,
    })
  }

  // Projects
  for (const proj of sortedResults.value.projects) {
    list.push({
      id: `proj-${proj.id}`,
      title: proj.project_name,
      subtitle: `Divisi: ${proj.function_name || '-'}`,
      category: 'project',
      url: `/projects/${proj.id}`,
    })
  }

  // Features
  for (const feat of sortedResults.value.features) {
    list.push({
      id: `feat-${feat.id}`,
      title: feat.feature_name,
      subtitle: `Fitur • Aplikasi: ${feat.application_name || '-'}`,
      category: 'feature',
      url: `/applications/${feat.application_id}`,
    })
  }

  // Documents
  for (const doc of sortedResults.value.documents) {
    list.push({
      id: `doc-${doc.id}`,
      title: doc.document_name,
      subtitle: `Berkas: ${doc.file_name} • ${doc.application_name || '-'}`,
      category: 'document',
      url: `/applications/${doc.application_id}`,
    })
  }

  return list
})

// Highlight matched substring safely with HTML escaping to prevent XSS
function highlight(text: string, q: string): string {
  return highlightMatch(text, q, 'font-bold text-[#0066b3] bg-blue-50/90 rounded-sm')
}

let debounceTimer: ReturnType<typeof setTimeout> | null = null
let searchRequestId = 0
const hasSearched = ref(false)

const performSearch = async () => {
  const trimmed = query.value.trim()
  if (!trimmed) {
    results.value = { ...EMPTY_RESULTS }
    totalMatches.value = 0
    isLoading.value = false
    hasSearched.value = false
    return
  }

  const currentReqId = ++searchRequestId
  isLoading.value = true
  try {
    const res = await fetchApi<any>(`/search?q=${encodeURIComponent(trimmed)}&limit=6`)
    // Race-condition guard: Only accept response if it matches the latest search ID
    if (currentReqId === searchRequestId) {
      if (res.success && res.data) {
        results.value = res.data.results || { ...EMPTY_RESULTS }
        totalMatches.value = res.data.total_matches || 0
      }
      hasSearched.value = true
    }
  } catch (err) {
    if (currentReqId === searchRequestId) {
      console.error('Search error:', err)
      hasSearched.value = true
    }
  } finally {
    if (currentReqId === searchRequestId) {
      isLoading.value = false
    }
  }
}

const clearSearch = () => {
  if (debounceTimer) {
    clearTimeout(debounceTimer)
    debounceTimer = null
  }
  query.value = ''
  results.value = { ...EMPTY_RESULTS }
  totalMatches.value = 0
  hasSearched.value = false
  isLoading.value = false
  selectedIndex.value = -1
}

// Reset search query & close dropdown when navigating to another page
watch(
  () => route.fullPath,
  () => {
    clearSearch()
    isOpen.value = false
  }
)

// 300ms Smooth Debounce: Keystrokes cancel previous pending search timer
watch(query, (newVal) => {
  if (debounceTimer) {
    clearTimeout(debounceTimer)
    debounceTimer = null
  }

  const trimmed = newVal.trim()
  if (!trimmed) {
    results.value = { ...EMPTY_RESULTS }
    totalMatches.value = 0
    isLoading.value = false
    hasSearched.value = false
    return
  }

  // Smooth loading indicator without wiping out previous results
  isLoading.value = true

  debounceTimer = setTimeout(() => {
    performSearch()
  }, 300)
})

const onFocus = () => {
  isOpen.value = true
  // Only trigger if query is already present but results are empty and not loading
  if (query.value.trim() && totalMatches.value === 0 && !isLoading.value) {
    performSearch()
  }
}

const selectItem = (item: FlatResultItem) => {
  if (item.category === 'suggestion') {
    query.value = item.title
    // watch(query) will cleanly trigger debounceTimer and performSearch
    return
  }
  if (item.category === 'query') {
    const firstMatch = flatItems.value.find(
      (i) => i.category !== 'query' && i.category !== 'suggestion' && i.url
    )
    if (firstMatch?.url) {
      isOpen.value = false
      navigateTo(firstMatch.url)
    } else if (!hasSearched.value && !isLoading.value) {
      performSearch()
    }
    return
  }
  if (item.url) {
    isOpen.value = false
    navigateTo(item.url)
  }
}

// Keyboard navigation (ArrowDown, ArrowUp, Enter, Esc)
const handleKey = (e: KeyboardEvent) => {
  if (!isOpen.value) return

  if (e.key === 'ArrowDown') {
    e.preventDefault()
    if (selectedIndex.value < flatItems.value.length - 1) {
      selectedIndex.value++
    } else {
      selectedIndex.value = 0
    }
  } else if (e.key === 'ArrowUp') {
    e.preventDefault()
    if (selectedIndex.value > 0) {
      selectedIndex.value--
    } else {
      selectedIndex.value = flatItems.value.length - 1
    }
  } else if (e.key === 'Enter') {
    e.preventDefault()
    const targetItem = flatItems.value[selectedIndex.value]
    if (targetItem) {
      selectItem(targetItem)
    }
  } else if (e.key === 'Escape') {
    isOpen.value = false
    searchInputRef.value?.blur()
  }
}

// Global Ctrl+K trigger
const handleGlobalKey = (e: KeyboardEvent) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault()
    searchInputRef.value?.focus()
    isOpen.value = true
  }
}

// Click outside detection
const containerRef = ref<HTMLElement | null>(null)
const handleClickOutside = (e: MouseEvent) => {
  const target = e.target as Node
  if (
    target instanceof Element &&
    (target.closest('.driver-popover') || document.body.classList.contains('driver-active'))
  ) {
    return
  }
  if (containerRef.value && !containerRef.value.contains(target)) {
    isOpen.value = false
  }
}

onMounted(() => {
  window.addEventListener('keydown', handleGlobalKey)
  window.addEventListener('click', handleClickOutside)
})

onUnmounted(() => {
  if (debounceTimer) {
    clearTimeout(debounceTimer)
    debounceTimer = null
  }
  window.removeEventListener('keydown', handleGlobalKey)
  window.removeEventListener('click', handleClickOutside)
})
</script>

<template>
  <div ref="containerRef" data-tour="header-search" class="relative w-72 sm:w-96 lg:w-[460px]">
    <!-- Search Bar Input (Anchor - PREMCO Uniform h-10 Style) -->
    <div
      class="flex items-center gap-2.5 h-10 px-3.5 rounded-xl bg-white border transition duration-150 shadow-2xs"
      :class="isOpen ? 'border-[#0066b3] ring-4 ring-blue-500/10' : 'border-slate-200/80 hover:border-slate-300'"
    >
      <Search class="w-4 h-4 text-[#0066b3] shrink-0" />
      
      <input
        ref="searchInputRef"
        v-model="query"
        type="text"
        placeholder="Cari apa saja di KMS..."
        class="w-full bg-transparent border-0 outline-none text-sm text-slate-800 placeholder:text-slate-400 font-medium"
        @focus="onFocus"
        @keydown="handleKey"
      />

      <!-- Loading Spinner -->
      <Loader2 v-if="isLoading" class="w-3.5 h-3.5 text-[#0066b3] animate-spin shrink-0" />

      <!-- Clear Button -->
      <button
        v-if="query"
        type="button"
        @click="clearSearch"
        aria-label="Hapus pencarian"
        title="Hapus pencarian"
        class="text-slate-400 hover:text-slate-600 p-0.5 rounded transition cursor-pointer"
      >
        <X class="w-3.5 h-3.5" />
      </button>

      <!-- Ctrl+K Badge -->
      <kbd
        v-else
        class="hidden sm:inline-block px-1.5 py-0.5 text-[9px] font-mono bg-[#f4f8fb] text-[#8aa0b3] rounded border border-slate-200 shrink-0"
      >
        Ctrl K
      </kbd>
    </div>

    <!-- Dropdown Menu Directly Underneath (Matching Browser Address Bar Dropdown) -->
    <div
      v-if="isOpen"
      data-tour="header-search-dropdown"
      class="absolute top-full left-0 right-0 mt-1.5 z-50 bg-white rounded-2xl shadow-2xl border border-slate-200/90 overflow-hidden animate-in fade-in zoom-in-95 duration-100"
    >
      <!-- Dropdown Items List -->
      <div class="max-h-[420px] overflow-y-auto divide-y divide-slate-100">
        
        <!-- Case A: Query is typed -->
        <template v-if="query.trim()">
          
          <!-- Query row (Search: "query") -->
          <div
            @click="flatItems[0] && selectItem(flatItems[0])"
            class="flex items-center gap-3 px-4 py-2.5 hover:bg-slate-50 cursor-pointer transition text-xs"
            :class="{ 'bg-blue-50/70 text-[#0066b3]': selectedIndex === 0 }"
          >
            <Search class="w-4 h-4 text-slate-400 shrink-0" />
            <div class="flex-1 min-w-0 flex items-center gap-2">
              <span class="font-bold text-slate-800 truncate">"{{ query }}"</span>
              <span class="text-slate-400 text-[11px]">— Cari di seluruh sistem KMS</span>
            </div>
          </div>

          <!-- Slim Top Indeterminate Loading Bar -->
          <div v-if="isLoading" class="h-0.5 w-full bg-blue-100/70 overflow-hidden relative">
            <div class="h-full bg-[#0066b3] rounded-full animate-indeterminate"></div>
          </div>

          <!-- 1. Skeleton Loading State (Displayed smoothly when searching from empty / 0 prior matches) -->
          <div v-if="isLoading && effectiveTotalMatches === 0" class="p-2 space-y-1.5">
            <div
              v-for="i in 3"
              :key="i"
              class="flex items-center gap-3 px-3 py-2.5 rounded-xl bg-slate-50 animate-pulse"
            >
              <div class="w-7 h-7 rounded-lg bg-slate-200/80 shrink-0"></div>
              <div class="flex-1 space-y-1.5 min-w-0">
                <div class="h-3 bg-slate-200/80 rounded w-1/3"></div>
                <div class="h-2 bg-slate-200/50 rounded w-1/2"></div>
              </div>
            </div>
          </div>

          <!-- 2. Results Container (Optimistic Retention: Keep existing results visible during typing with smooth opacity) -->
          <div
            v-else-if="effectiveTotalMatches > 0"
            class="transition-opacity duration-150"
            :class="{ 'opacity-70': isLoading }"
          >
            <!-- Halaman & Menu -->
            <div v-if="matchedPages.length" class="p-1">
              <div class="px-3 py-1 text-[9px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <Compass class="w-3 h-3 text-[#0066b3]" />
                <span>Halaman & Menu</span>
              </div>
              <div
                v-for="page in matchedPages"
                :key="page.id"
                @click="selectItem({ id: page.id, title: page.title, subtitle: page.desc, category: 'page', url: page.url })"
                class="flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-blue-50/60 cursor-pointer transition group"
              >
                <div class="w-7 h-7 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center shrink-0 group-hover:bg-[#0066b3] group-hover:text-white transition">
                  <Compass class="w-3.5 h-3.5" />
                </div>
                <div class="flex-1 min-w-0">
                  <p class="text-xs font-semibold text-slate-800 group-hover:text-[#0066b3] transition truncate" v-html="highlight(page.title, query)"></p>
                  <p class="text-[10px] text-slate-400 truncate">{{ page.desc }}</p>
                </div>
                <ArrowRight class="w-3.5 h-3.5 text-slate-300 group-hover:text-[#0066b3] transition shrink-0" />
              </div>
            </div>

            <!-- Functions / Divisi -->
            <div v-if="sortedResults.functions?.length" class="p-1">
              <div class="px-3 py-1 text-[9px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <Building2 class="w-3 h-3 text-[#0066b3]" />
                <span>Divisi & Fungsi</span>
              </div>
              <div
                v-for="fn in sortedResults.functions"
                :key="fn.id"
                @click="selectItem({ id: fn.id, title: fn.name, subtitle: '', category: 'function', url: '/functions' })"
                class="flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-blue-50/60 cursor-pointer transition group"
              >
                <div class="w-7 h-7 rounded-lg bg-blue-100/70 text-[#0066b3] flex items-center justify-center shrink-0 group-hover:bg-[#0066b3] group-hover:text-white transition">
                  <Building2 class="w-3.5 h-3.5" />
                </div>
                <div class="flex-1 min-w-0">
                  <p class="text-xs font-semibold text-slate-800 group-hover:text-[#0066b3] transition truncate" v-html="highlight(fn.name, query)"></p>
                  <p class="text-[10px] text-slate-400 truncate">{{ fn.description || 'Divisi & Fungsi Organisasi' }}</p>
                </div>
                <ArrowRight class="w-3.5 h-3.5 text-slate-300 group-hover:text-[#0066b3] transition shrink-0" />
              </div>
            </div>

            <!-- Roles -->
            <div v-if="sortedResults.roles?.length" class="p-1">
              <div class="px-3 py-1 text-[9px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <KeyRound class="w-3 h-3 text-amber-600" />
                <span>Peran (Role)</span>
              </div>
              <div
                v-for="role in sortedResults.roles"
                :key="role.id"
                @click="selectItem({ id: role.id, title: role.role_name, subtitle: '', category: 'role', url: '/roles' })"
                class="flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-amber-50/60 cursor-pointer transition group"
              >
                <div class="w-7 h-7 rounded-lg bg-amber-100/70 text-amber-700 flex items-center justify-center shrink-0 group-hover:bg-amber-600 group-hover:text-white transition">
                  <KeyRound class="w-3.5 h-3.5" />
                </div>
                <div class="flex-1 min-w-0">
                  <p class="text-xs font-semibold text-slate-800 group-hover:text-amber-700 transition truncate" v-html="highlight(role.role_name, query)"></p>
                  <p class="text-[10px] text-slate-400 truncate font-mono">{{ role.role_code }}</p>
                </div>
                <ArrowRight class="w-3.5 h-3.5 text-slate-300 group-hover:text-amber-600 transition shrink-0" />
              </div>
            </div>

            <!-- Users -->
            <div v-if="sortedResults.users?.length" class="p-1">
              <div class="px-3 py-1 text-[9px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <Users class="w-3 h-3 text-emerald-600" />
                <span>Pengguna</span>
              </div>
              <div
                v-for="u in sortedResults.users"
                :key="u.id"
                @click="selectItem({ id: u.id, title: u.name, subtitle: '', category: 'user', url: '/users' })"
                class="flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-emerald-50/60 cursor-pointer transition group"
              >
                <div class="w-7 h-7 rounded-lg bg-emerald-100/70 text-emerald-700 flex items-center justify-center shrink-0 group-hover:bg-emerald-600 group-hover:text-white transition">
                  <Users class="w-3.5 h-3.5" />
                </div>
                <div class="flex-1 min-w-0">
                  <p class="text-xs font-semibold text-slate-800 group-hover:text-emerald-700 transition truncate" v-html="highlight(u.name, query)"></p>
                  <p class="text-[10px] text-slate-400 truncate">{{ u.email }}{{ u.role_name ? ' • ' + u.role_name : '' }}</p>
                </div>
                <ArrowRight class="w-3.5 h-3.5 text-slate-300 group-hover:text-emerald-600 transition shrink-0" />
              </div>
            </div>
            <!-- Applications -->
            <div v-if="sortedResults.applications?.length" class="p-1">
              <div class="px-3 py-1 text-[9px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <Layers class="w-3 h-3 text-[#0066b3]" />
                <span>Aplikasi</span>
              </div>
              <div
                v-for="app in sortedResults.applications"
                :key="app.id"
                @click="selectItem({ id: app.id, title: app.application_name, subtitle: '', category: 'app', url: `/applications/${app.id}` })"
                class="flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-blue-50/60 cursor-pointer transition group"
              >
                <div class="w-7 h-7 rounded-lg bg-blue-100/70 text-[#0066b3] flex items-center justify-center font-bold text-xs shrink-0 group-hover:bg-[#0066b3] group-hover:text-white transition">
                  <Layers class="w-3.5 h-3.5" />
                </div>
                <div class="flex-1 min-w-0">
                  <p
                    class="text-xs font-semibold text-slate-800 group-hover:text-[#0066b3] transition truncate"
                    v-html="highlight(app.application_name, query)"
                  ></p>
                  <p class="text-[10px] text-slate-400 truncate">
                    Proyek: <span v-html="highlight(app.project_name || '-', query)"></span> • {{ app.development_status }}
                  </p>
                </div>
                <ArrowRight class="w-3.5 h-3.5 text-slate-300 group-hover:text-[#0066b3] transition shrink-0" />
              </div>
            </div>

            <!-- Projects -->
            <div v-if="sortedResults.projects?.length" class="p-1">
              <div class="px-3 py-1 text-[9px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <FolderKanban class="w-3 h-3 text-emerald-600" />
                <span>Proyek</span>
              </div>
              <div
                v-for="proj in sortedResults.projects"
                :key="proj.id"
                @click="selectItem({ id: proj.id, title: proj.project_name, subtitle: '', category: 'project', url: `/projects/${proj.id}` })"
                class="flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-emerald-50/60 cursor-pointer transition group"
              >
                <div class="w-7 h-7 rounded-lg bg-emerald-100/70 text-emerald-700 flex items-center justify-center font-bold text-xs shrink-0 group-hover:bg-emerald-600 group-hover:text-white transition">
                  <FolderKanban class="w-3.5 h-3.5" />
                </div>
                <div class="flex-1 min-w-0">
                  <p
                    class="text-xs font-semibold text-slate-800 group-hover:text-emerald-700 transition truncate"
                    v-html="highlight(proj.project_name, query)"
                  ></p>
                  <p class="text-[10px] text-slate-400 truncate">
                    Divisi: <span v-html="highlight(proj.function_name || '-', query)"></span>
                  </p>
                </div>
                <ArrowRight class="w-3.5 h-3.5 text-slate-300 group-hover:text-emerald-600 transition shrink-0" />
              </div>
            </div>

            <!-- Features -->
            <div v-if="sortedResults.features?.length" class="p-1">
              <div class="px-3 py-1 text-[9px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <Zap class="w-3 h-3 text-amber-500" />
                <span>Fitur</span>
              </div>
              <div
                v-for="feat in sortedResults.features"
                :key="feat.id"
                @click="selectItem({ id: feat.id, title: feat.feature_name, subtitle: '', category: 'feature', url: `/applications/${feat.application_id}` })"
                class="flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-amber-50/60 cursor-pointer transition group"
              >
                <div class="w-7 h-7 rounded-lg bg-amber-100/70 text-amber-700 flex items-center justify-center font-bold text-xs shrink-0 group-hover:bg-amber-500 group-hover:text-white transition">
                  <Zap class="w-3.5 h-3.5" />
                </div>
                <div class="flex-1 min-w-0">
                  <p
                    class="text-xs font-semibold text-slate-800 group-hover:text-amber-700 transition truncate"
                    v-html="highlight(feat.feature_name, query)"
                  ></p>
                  <p class="text-[10px] text-slate-400 truncate">
                    Aplikasi: {{ feat.application_name }}
                  </p>
                </div>
                <ArrowRight class="w-3.5 h-3.5 text-slate-300 group-hover:text-amber-600 transition shrink-0" />
              </div>
            </div>

            <!-- Documents -->
            <div v-if="sortedResults.documents?.length" class="p-1">
              <div class="px-3 py-1 text-[9px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <FileText class="w-3 h-3 text-purple-600" />
                <span>Dokumen</span>
              </div>
              <div
                v-for="doc in sortedResults.documents"
                :key="doc.id"
                @click="selectItem({ id: doc.id, title: doc.document_name, subtitle: '', category: 'document', url: `/applications/${doc.application_id}` })"
                class="flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-purple-50/60 cursor-pointer transition group"
              >
                <div class="w-7 h-7 rounded-lg bg-purple-100/70 text-purple-700 flex items-center justify-center font-bold text-xs shrink-0 group-hover:bg-purple-600 group-hover:text-white transition">
                  <FileText class="w-3.5 h-3.5" />
                </div>
                <div class="flex-1 min-w-0">
                  <p
                    class="text-xs font-semibold text-slate-800 group-hover:text-purple-700 transition truncate"
                    v-html="highlight(doc.document_name, query)"
                  ></p>
                  <p class="text-[10px] text-slate-400 truncate">
                    {{ doc.file_name }} • {{ doc.application_name }}
                  </p>
                </div>
                <ArrowRight class="w-3.5 h-3.5 text-slate-300 group-hover:text-purple-600 transition shrink-0" />
              </div>
            </div>
          </div>

          <!-- 3. Zero Matches (Only when finished loading and truly 0 matches) -->
          <div v-else-if="!isLoading && effectiveTotalMatches === 0 && hasSearched" class="py-6 px-4 text-center animate-in fade-in">
            <p class="text-xs font-semibold text-slate-700">Tidak ada hasil untuk "{{ query }}"</p>
            <p class="text-[11px] text-slate-400 mt-0.5">Coba kata kunci lain seperti nama divisi, peran, pengguna, atau proyek.</p>
          </div>
        </template>

        <!-- Case B: Query is empty (Show quick suggestions) -->
        <template v-else>
          <div class="p-2">
            <div class="px-3 py-1.5 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
              Pencarian Cepat / Rekomendasi
            </div>
            <div
              v-for="(sug, idx) in QUICK_SUGGESTIONS"
              :key="idx"
              @click="query = sug.title"
              class="flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-slate-50 cursor-pointer transition"
            >
              <Search class="w-4 h-4 text-slate-400" />
              <div class="flex-1 min-w-0">
                <p class="text-xs font-semibold text-slate-800">{{ sug.title }}</p>
                <p class="text-[10px] text-slate-400">{{ sug.desc }}</p>
              </div>
              <ArrowRight class="w-3.5 h-3.5 text-slate-300" />
            </div>
          </div>
        </template>

      </div>

      <!-- Dropdown Footer -->
      <div class="px-4 py-2 bg-slate-50 border-t border-slate-100 text-[10px] text-slate-400 flex items-center justify-between">
        <span>Gunakan <strong>↑</strong> <strong>↓</strong> untuk memilih, <strong>Enter</strong> untuk membuka</span>
        <span>Esc untuk tutup</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
@keyframes indeterminate {
  0% {
    transform: translateX(-100%);
  }
  50% {
    transform: translateX(120%);
  }
  100% {
    transform: translateX(350%);
  }
}

.animate-indeterminate {
  width: 35%;
  animation: indeterminate 1.3s cubic-bezier(0.4, 0, 0.2, 1) infinite;
}
</style>
