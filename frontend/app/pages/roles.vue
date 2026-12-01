<script setup lang="ts">
import {
  KeyRound,
  ShieldCheck,
  Plus,
  Save,
  Trash2,
  Check,
  RefreshCw,
  Users,
  Pencil,
  AlertTriangle,
  Eye,
  Search,
  Filter,
  ChevronLeft,
  ChevronRight,
  X,
  Lock,
  Layers,
  Info,
  CheckCircle2,
  XCircle,
  HelpCircle,
} from 'lucide-vue-next'
import EmptyState from '~/components/ui/EmptyState.vue'
import RoleForm from '~/components/roles/RoleForm.vue'
import TableSkeleton from '~/components/skeletons/TableSkeleton.vue'
import { useSmoothRefresh } from '~/composables/useSmoothRefresh'

const { fetchApi } = useApi()
const route = useRoute()

import { useQuery, useQueryClient } from '@tanstack/vue-query'
import { queryKeys } from '~/constants/queryKeys'

const queryClient = useQueryClient()
const permissionsCatalog = ref<any[]>([])
const isFormSaving = ref(false)
const formServerError = ref<unknown>(null)
const toast = useToast()
const errorMessage = ref('')
const successMessage = ref('')

watch(successMessage, (msg) => {
  if (msg) {
    toast.success('Berhasil', msg)
    successMessage.value = ''
  }
})

watch(errorMessage, (msg) => {
  if (msg) {
    toast.error('Terjadi Kesalahan', msg)
    errorMessage.value = ''
  }
})

const {
  data: rolesQueryData,
  isLoading,
  isFetching,
  refetch: loadRoles,
} = useQuery({
  queryKey: queryKeys.admin.roles({}),
  queryFn: async () => {
    const res = await fetchApi<any[]>('/roles')
    return res.data || []
  },
})

const rolesList = computed(() => rolesQueryData.value || [])
const { isRefreshing, triggerRefresh: handleRefresh } = useSmoothRefresh(loadRoles)

// View Modes: 'LIST' | 'CREATE' | 'EDIT'
const viewMode = ref<'LIST' | 'CREATE' | 'EDIT'>('LIST')
const activeEditRole = ref<any>(null)

const { triggerAutoTour } = useProductTour()
let hasTriggeredAutoTour = false
watch(
  [isLoading, viewMode],
  ([loading, mode]) => {
    if (!hasTriggeredAutoTour && !loading && mode === 'LIST') {
      hasTriggeredAutoTour = true
      triggerAutoTour('roles')
    }
  },
  { immediate: true }
)

// Search, Filter & Pagination State (for Table View)
const searchQuery = ref('')
const typeFilter = ref<'ALL' | 'SYSTEM' | 'CUSTOM'>('ALL')
const userFilter = ref<'ALL' | 'WITH_USERS' | 'WITHOUT_USERS'>('ALL')
const currentPage = ref(1)
const perPage = ref(10)
const perPageOptions = [10, 25, 50, 100]

// Detail Modal State
const showDetailModal = ref(false)
const selectedRole = ref<any>(null)
const detailActiveTab = ref<'INFO' | 'PERMISSIONS'>('INFO')

// Delete Role Modal State
const showDeleteModal = ref(false)
const roleToDelete = ref<any>(null)
const isDeleting = ref(false)
const deleteError = ref('')

// -------------------------------------------------------------
// Data Loading & Route Sync
// -------------------------------------------------------------
const syncViewFromRoute = () => {
  const mode = route.query.mode as string
  const id = route.query.id as string

  if (mode === 'create') {
    viewMode.value = 'CREATE'
    activeEditRole.value = null
  } else if (mode === 'edit' && id) {
    viewMode.value = 'EDIT'
    const found = rolesList.value.find((r) => r.id === id)
    if (found) {
      activeEditRole.value = found
    }
  } else {
    viewMode.value = 'LIST'
    activeEditRole.value = null
  }
}

const loadData = async () => {
  errorMessage.value = ''
  try {
    const [, permsRes] = await Promise.all([
      loadRoles(),
      fetchApi<any>('/roles/permissions'),
    ])

    permissionsCatalog.value = permsRes.data?.grouped_by_module || []
    syncViewFromRoute()
  } catch (err: any) {
    errorMessage.value = err.message || 'Gagal memuat data peran dan hak akses.'
  }
}

watch([() => route.query, rolesList], syncViewFromRoute)

// -------------------------------------------------------------
// Filter & Pagination Computeds
// -------------------------------------------------------------
const filteredRoles = computed(() => {
  let list = rolesList.value

  // Search filter
  const q = searchQuery.value.trim().toLowerCase()
  if (q) {
    list = list.filter((r) => {
      const code = String(r.role_code || '').toLowerCase()
      const name = String(r.role_name || '').toLowerCase()
      const desc = String(r.description || '').toLowerCase()
      return code.includes(q) || name.includes(q) || desc.includes(q)
    })
  }

  // Type filter
  if (typeFilter.value === 'SYSTEM') {
    list = list.filter((r) => r.is_system)
  } else if (typeFilter.value === 'CUSTOM') {
    list = list.filter((r) => !r.is_system)
  }

  // User filter
  if (userFilter.value === 'WITH_USERS') {
    list = list.filter((r) => (r.users_count ?? 0) > 0)
  } else if (userFilter.value === 'WITHOUT_USERS') {
    list = list.filter((r) => (r.users_count ?? 0) === 0)
  }

  return list
})

const totalPages = computed(() => {
  return Math.max(1, Math.ceil(filteredRoles.value.length / perPage.value))
})

const paginatedRoles = computed(() => {
  const start = (currentPage.value - 1) * perPage.value
  return filteredRoles.value.slice(start, start + perPage.value)
})

watch([searchQuery, typeFilter, userFilter, perPage], () => {
  currentPage.value = 1
})

const goToPage = (p: number) => {
  if (p >= 1 && p <= totalPages.value) {
    currentPage.value = p
  }
}

// -------------------------------------------------------------
// Navigation Actions
// -------------------------------------------------------------
const openCreate = () => {
  formServerError.value = null
  viewMode.value = 'CREATE'
  activeEditRole.value = null
  navigateTo({ query: { mode: 'create' } })
}

const openEdit = (role: any) => {
  formServerError.value = null
  viewMode.value = 'EDIT'
  activeEditRole.value = role
  navigateTo({ query: { mode: 'edit', id: role.id } })
}

const handleBackToList = () => {
  formServerError.value = null
  viewMode.value = 'LIST'
  activeEditRole.value = null
  navigateTo({ query: {} })
}

const openDetail = (role: any) => {
  selectedRole.value = role
  detailActiveTab.value = 'INFO'
  showDetailModal.value = true
}

const confirmDelete = (role: any) => {
  roleToDelete.value = role
  deleteError.value = ''
  showDeleteModal.value = true
}

// -------------------------------------------------------------
// Form Submission (Create & Edit)
// -------------------------------------------------------------
const handleFormSubmit = async (payload: {
  role_name: string
  role_code?: string
  description?: string
  scope_level?: string
  is_active?: boolean
  permission_ids: string[]
}) => {
  isFormSaving.value = true
  formServerError.value = null
  errorMessage.value = ''
  successMessage.value = ''

  try {
    if (viewMode.value === 'CREATE') {
      const res = await fetchApi<any>('/roles', {
        method: 'POST',
        body: {
          role_name: payload.role_name,
          role_code: payload.role_code,
          description: payload.description,
          permission_ids: payload.permission_ids?.length ? payload.permission_ids : undefined,
        },
      })
      successMessage.value = res.message || 'Peran baru berhasil dibuat.'
    } else {
      const roleId = activeEditRole.value?.id
      if (!roleId) return

      const bodyPayload: any = {
        role_name: payload.role_name,
        description: payload.description,
      }
      if (activeEditRole.value.role_code !== 'ROLE_SUPER_ADMIN') {
        bodyPayload.permission_ids = payload.permission_ids
      }

      const res = await fetchApi<any>(`/roles/${roleId}`, {
        method: 'PUT',
        body: bodyPayload,
      })
      successMessage.value = res.message || 'Konfigurasi peran berhasil diperbarui.'
    }

    await queryClient.invalidateQueries({ queryKey: queryKeys.admin.roles({}) })
    await loadData()
    handleBackToList()
  } catch (err: any) {
    formServerError.value = err
    const detailMsg = err.details && Array.isArray(err.details)
      ? err.details.map((d: any) => `${d.field ? d.field + ': ' : ''}${d.message}`).join(', ')
      : ''
    errorMessage.value = detailMsg || err.message || 'Gagal menyimpan konfigurasi peran.'
  } finally {
    isFormSaving.value = false
  }
}

const handleDeleteRole = async () => {
  if (!roleToDelete.value) return
  isDeleting.value = true
  deleteError.value = ''

  try {
    const res = await fetchApi<any>(`/roles/${roleToDelete.value.id}`, {
      method: 'DELETE',
    })
    successMessage.value = res.message || 'Peran berhasil dihapus.'
    showDeleteModal.value = false
    roleToDelete.value = null
    await queryClient.invalidateQueries({ queryKey: queryKeys.admin.roles({}) })
    await loadData()
  } catch (err: any) {
    deleteError.value = err.message || 'Gagal menghapus role.'
  } finally {
    isDeleting.value = false
  }
}

const totalCatalogPermissions = computed(() => {
  const count = permissionsCatalog.value.reduce(
    (sum: number, g: any) => sum + (Array.isArray(g.permissions) ? g.permissions.length : 0),
    0
  )
  return count > 0 ? count : 43
})

function handleDetailEscape(e: KeyboardEvent) {
  if (e.key === 'Escape' && showDetailModal.value) {
    showDetailModal.value = false
  }
}

onMounted(() => {
  loadData()
  window.addEventListener('keydown', handleDetailEscape)
})

onUnmounted(() => {
  window.removeEventListener('keydown', handleDetailEscape)
})
</script>

<template>
  <div class="page pb-12">
    <!-- MODE 1 & 2: CREATE / EDIT ROLE FORM (PREMCO Reference Form) -->
    <RoleForm
      v-if="viewMode === 'CREATE' || viewMode === 'EDIT'"
      :mode="viewMode"
      :role-data="activeEditRole"
      :permissions-catalog="permissionsCatalog"
      :is-saving="isFormSaving"
      :server-error="formServerError"
      @back="handleBackToList"
      @submit="handleFormSubmit"
    />

    <!-- MODE 3: ROLE LIST TABLE (PREMCO Reference Table) -->
    <div v-else class="space-y-4">
      <!-- Header Halaman (PREMCO Typography Scale) -->
      <div class="page-heading">
        <div>
          <span class="kicker">ADMINISTRASI KEAMANAN</span>
          <h1 class="page-title text-[1.75rem] font-bold text-slate-900 leading-tight max-[1200px]:text-2xl max-[640px]:text-xl">
            Role & Matriks Dynamic PBAC
          </h1>
          <p class="text-[0.95rem] text-slate-500 max-[640px]:text-sm mt-1 leading-normal">
            Kelola peran pengguna, hak akses, dan permission secara dinamis dalam sistem KMS Pertamina.
          </p>
        </div>

        <div class="flex items-center gap-2.5">
          <button
            type="button"
            @click="handleRefresh"
            :disabled="isRefreshing"
            class="button button-secondary h-9 w-9 !p-0 rounded-xl shadow-2xs hover:shadow-xs transition flex items-center justify-center cursor-pointer"
            :class="{ 'opacity-70 cursor-not-allowed': isRefreshing }"
            title="Muat ulang data"
            aria-label="Muat ulang data"
          >
            <RefreshCw class="h-4 w-4 transition-transform duration-300" :class="{ 'animate-spin': isRefreshing }" />
          </button>

          <button
            data-tour="roles-create-btn"
            @click="openCreate"
            class="button button-primary shadow-2xs text-xs"
          >
            <Plus class="h-4 w-4" />
            <span>Buat Role Baru</span>
          </button>
        </div>
      </div>

      <!-- Search & Filter Bar (PREMCO Enterprise Style) -->
      <div class="rounded-2xl border border-[#eaf1f6] bg-white p-4 shadow-[0_4px_16px_rgba(23,70,111,0.05)]">
        <div class="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          <!-- Search Input -->
          <div class="flex-1 min-w-[240px] flex items-center gap-2.5 rounded-xl border border-slate-200 bg-[#f8fafc] px-3.5 py-2 transition focus-within:border-[#0066b3] focus-within:bg-white focus-within:ring-2 focus-within:ring-blue-500/10">
            <Search class="h-4 w-4 shrink-0 text-slate-400" />
            <input
              v-model="searchQuery"
              type="text"
              placeholder="Cari kode role, nama role, atau deskripsi..."
              class="w-full bg-transparent border-0 text-xs text-slate-800 placeholder:text-slate-400 outline-none font-normal"
            />
            <button
              v-if="searchQuery"
              type="button"
              @click="searchQuery = ''"
              class="text-slate-400 hover:text-slate-600 p-0.5 rounded transition shrink-0"
              title="Hapus Pencarian"
            >
              <X class="h-3.5 w-3.5" />
            </button>
          </div>

          <!-- Filters Group -->
          <div class="flex flex-wrap items-center gap-2.5">
            <!-- Role Type Filter -->
            <div class="flex items-center gap-1.5">
              <span class="text-[11px] font-semibold text-slate-500">Tipe:</span>
              <select
                v-model="typeFilter"
                class="rounded-xl border border-slate-200 bg-[#f8fafc] px-3 py-2 text-xs font-medium text-slate-700 outline-none transition focus:border-[#0066b3] focus:bg-white"
              >
                <option value="ALL">Semua Tipe Role</option>
                <option value="SYSTEM">Role Sistem (System)</option>
                <option value="CUSTOM">Role Kustom (Custom)</option>
              </select>
            </div>

            <!-- User Count Filter -->
            <div class="flex items-center gap-1.5">
              <span class="text-[11px] font-semibold text-slate-500">Pengguna:</span>
              <select
                v-model="userFilter"
                class="rounded-xl border border-slate-200 bg-[#f8fafc] px-3 py-2 text-xs font-medium text-slate-700 outline-none transition focus:border-[#0066b3] focus:bg-white"
              >
                <option value="ALL">Semua Status</option>
                <option value="WITH_USERS">Ada Pengguna Terdaftar</option>
                <option value="WITHOUT_USERS">Belum Ada Pengguna</option>
              </select>
            </div>

            <!-- Reset Filter -->
            <button
              v-if="searchQuery || typeFilter !== 'ALL' || userFilter !== 'ALL'"
              @click="searchQuery = ''; typeFilter = 'ALL'; userFilter = 'ALL'"
              class="button button-ghost text-[11px] font-semibold text-slate-500 hover:text-red-600"
            >
              Reset Filter
            </button>
          </div>
        </div>
      </div>

      <!-- Main Table Container (PREMCO Reference Layout) -->
      <div data-tour="roles-table" class="overflow-hidden rounded-2xl border border-[#eaf1f6] bg-white shadow-[0_6px_22px_rgba(23,70,111,0.07)]">
        <!-- Slim top loading indicator during filter / search / refresh -->
        <div v-if="isLoading || isRefreshing" class="h-1 w-full bg-blue-100/70 overflow-hidden relative">
          <div class="h-full bg-[#0066b3] rounded-full animate-indeterminate"></div>
        </div>

        <!-- Loading State (Initial Load Only) -->
        <TableSkeleton v-if="isLoading && !rolesList.length" :rows="5" :show-header="false" />

        <!-- Empty State -->
        <div v-else-if="!filteredRoles.length && !isLoading" class="p-8">
          <EmptyState
            :icon="KeyRound"
            title="Tidak ada role yang sesuai"
            description="Coba ubah kata kunci pencarian atau sesuaikan filter tipe role."
          />
        </div>

        <!-- Table View (Retains DOM smoothly during background filter / search) -->
        <div v-else class="transition-opacity duration-150" :class="{ 'opacity-60 pointer-events-none': isFetching }">
          <!-- Desktop & Tablet Table -->
          <div class="hidden md:block overflow-x-auto">
          <table class="w-full text-left text-xs text-slate-800 border-collapse">
            <thead>
              <tr class="border-b border-slate-200 bg-white text-xs font-semibold text-slate-900 whitespace-nowrap">
                <th class="py-3 px-2.5 text-center w-10">No.</th>
                <th class="py-3 px-2.5 text-center w-24 sticky left-0 z-10 bg-white border-r border-slate-100">Aksi</th>
                <th class="py-3 px-3">Kode Role</th>
                <th class="py-3 px-3">Nama Role</th>
                <th class="py-3 px-3 hidden xl:table-cell">Deskripsi</th>
                <th class="py-3 px-3 text-center">Jumlah Izin</th>
                <th class="py-3 px-3 text-center hidden lg:table-cell">Jumlah Pengguna</th>
                <th class="py-3 px-3 text-center">Status</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              <tr
                v-for="(role, index) in paginatedRoles"
                :key="role.id"
                class="transition"
                :class="index % 2 === 0 ? 'bg-slate-50/60 hover:bg-blue-50/40' : 'bg-white hover:bg-blue-50/40'"
              >
                <!-- 1. No. -->
                <td class="py-3 px-2.5 text-center font-mono text-slate-500 font-semibold">
                  {{ (currentPage - 1) * perPage + index + 1 }}
                </td>

                <!-- 2. Aksi (Sticky Left) -->
                <td
                  class="py-3 px-2.5 sticky left-0 z-10 border-r border-slate-100"
                  :class="index % 2 === 0 ? 'bg-slate-50' : 'bg-white'"
                >
                  <div class="flex items-center justify-center gap-1">
                    <!-- Detail Button -->
                    <button
                      @click="openDetail(role)"
                      class="h-7 w-7 rounded-lg border border-slate-200 bg-white text-slate-600 hover:border-[#0066b3] hover:text-[#0066b3] hover:bg-blue-50/50 flex items-center justify-center transition shadow-2xs cursor-pointer"
                      title="Lihat Detail & Hak Akses"
                      aria-label="Lihat Detail & Hak Akses"
                    >
                      <Eye class="h-3.5 w-3.5" />
                    </button>

                    <!-- Edit Button (Directs to PREMCO Full Edit Form) -->
                    <button
                      @click="openEdit(role)"
                      class="h-7 w-7 rounded-lg border border-blue-200 bg-blue-50/60 text-[#0066b3] hover:bg-blue-100/80 flex items-center justify-center transition shadow-2xs cursor-pointer"
                      title="Edit Role & Matriks PBAC"
                      aria-label="Edit Role & Matriks PBAC"
                    >
                      <Pencil class="h-3.5 w-3.5" />
                    </button>

                    <!-- Delete Button -->
                    <button
                      v-if="!role.is_system"
                      @click="confirmDelete(role)"
                      class="h-7 w-7 rounded-lg border border-red-200 bg-red-50/60 text-red-600 hover:bg-red-100/80 flex items-center justify-center transition shadow-2xs cursor-pointer"
                      title="Hapus Role Kustom"
                      aria-label="Hapus Role Kustom"
                    >
                      <Trash2 class="h-3.5 w-3.5" />
                    </button>

                    <!-- Protected System Role Lock Icon -->
                    <div
                      v-else
                      class="h-7 w-7 rounded-lg border border-slate-200 bg-slate-100 text-slate-400 flex items-center justify-center cursor-not-allowed"
                      title="Role sistem inti dilindungi dan tidak dapat dihapus"
                    >
                      <Lock class="h-3 w-3" />
                    </div>
                  </div>
                </td>

                <!-- 3. Kode Role -->
                <td class="py-3 px-3 whitespace-nowrap">
                  <span class="inline-block rounded-md bg-[#eaf1f6] px-2 py-0.5 font-mono text-[10.5px] font-bold text-[#004B87]">
                    {{ role.role_code }}
                  </span>
                </td>

                <!-- 4. Nama Role -->
                <td class="py-3 px-3 font-bold text-slate-800">
                  <div class="flex items-center gap-2 min-w-0">
                    <div
                      class="grid h-7 w-7 place-items-center rounded-lg text-[10px] font-bold shrink-0"
                      :class="role.is_system ? 'bg-[#004B87] text-white' : 'bg-emerald-600 text-white'"
                    >
                      {{ role.role_name.slice(0, 2).toUpperCase() }}
                    </div>
                    <span class="text-xs truncate max-w-[160px]">{{ role.role_name }}</span>
                  </div>
                </td>

                <!-- 5. Deskripsi -->
                <td class="py-3 px-3 text-slate-500 max-w-[220px] truncate hidden xl:table-cell" :title="role.description ? role.description.replace(/applications\.pic_id/g, 'penanggung jawab (PIC) aplikasi') : ''">
                  {{ role.description ? role.description.replace(/applications\.pic_id/g, 'penanggung jawab (PIC) aplikasi') : '-' }}
                </td>

                <!-- 6. Jumlah Izin -->
                <td class="py-3 px-3 text-center whitespace-nowrap">
                  <span
                    class="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold font-mono"
                    :class="role.role_code === 'ROLE_SUPER_ADMIN' ? 'bg-purple-100 text-purple-700' : 'bg-blue-100/80 text-[#0066b3]'"
                  >
                    <ShieldCheck class="h-3 w-3" />
                    <span>{{ role.role_code === 'ROLE_SUPER_ADMIN' ? `${totalCatalogPermissions} (Wildcard)` : `${role.permissions_count ?? role.permissions?.length ?? 0} Izin` }}</span>
                  </span>
                </td>

                <!-- 7. Jumlah Pengguna -->
                <td class="py-3 px-3 text-center whitespace-nowrap hidden lg:table-cell">
                  <span class="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                    <Users class="h-3 w-3 text-slate-400" />
                    <span>{{ role.users_count ?? 0 }} Pengguna</span>
                  </span>
                </td>

                <!-- 8. Status -->
                <td class="py-3 px-3 text-center whitespace-nowrap">
                  <span
                    class="inline-flex items-center gap-1.5 rounded-[30px] px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider border shadow-2xs"
                    :class="role.is_system ? 'bg-blue-50 text-[#004B87] border-blue-200' : 'bg-emerald-50 text-emerald-800 border-emerald-200'"
                  >
                    <span class="h-1.5 w-1.5 rounded-full" :class="role.is_system ? 'bg-[#004B87]' : 'bg-emerald-600'"></span>
                    <span>{{ role.is_system ? 'SISTEM' : 'KUSTOM' }}</span>
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
          </div>

          <!-- Mobile Card Layout (< 768px) -->
          <div class="md:hidden divide-y divide-slate-100">
            <div v-for="role in paginatedRoles" :key="`mob-${role.id}`" class="p-4 space-y-2.5">
              <div class="flex items-start justify-between gap-2">
                <div class="min-w-0">
                  <p class="text-sm font-bold text-slate-900 truncate">{{ role.role_name }}</p>
                  <span class="inline-block mt-1 rounded bg-[#eaf1f6] px-2 py-0.5 font-mono text-[10px] font-bold text-[#004B87]">
                    {{ role.role_code }}
                  </span>
                </div>
                <span
                  class="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase border shrink-0"
                  :class="role.is_system ? 'bg-blue-50 text-[#004B87] border-blue-200' : 'bg-emerald-50 text-emerald-800 border-emerald-200'"
                >
                  {{ role.is_system ? 'SISTEM' : 'KUSTOM' }}
                </span>
              </div>
              <p v-if="role.description" class="text-xs text-slate-500 line-clamp-2">
                {{ role.description.replace(/applications\.pic_id/g, 'penanggung jawab (PIC) aplikasi') }}
              </p>
              <div class="flex items-center justify-between pt-1">
                <span class="text-[11px] font-semibold text-[#0066b3]">
                  {{ role.role_code === 'ROLE_SUPER_ADMIN' ? `${totalCatalogPermissions} Izin (Wildcard)` : `${role.permissions_count ?? role.permissions?.length ?? 0} Izin` }} • {{ role.users_count ?? 0 }} Pengguna
                </span>
                <div class="flex items-center gap-1.5">
                  <button @click="openDetail(role)" class="h-8 w-8 rounded-lg border border-slate-200 bg-white text-slate-600 flex items-center justify-center cursor-pointer" title="Lihat Detail">
                    <Eye class="h-3.5 w-3.5" />
                  </button>
                  <button @click="openEdit(role)" class="h-8 w-8 rounded-lg border border-blue-200 bg-blue-50 text-[#0066b3] flex items-center justify-center cursor-pointer" title="Edit Role">
                    <Pencil class="h-3.5 w-3.5" />
                  </button>
                  <button v-if="!role.is_system" @click="confirmDelete(role)" class="h-8 w-8 rounded-lg border border-red-200 bg-red-50 text-red-600 flex items-center justify-center cursor-pointer" title="Hapus Role">
                    <Trash2 class="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Pagination Footer (PREMCO Reference) -->
        <div class="border-t border-slate-200 bg-[#f8fafc] px-4 py-3 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-600">
          <!-- Left: Per Page & Record Info -->
          <div class="flex items-center gap-3">
            <div class="flex items-center gap-1.5">
              <span class="text-[11px] text-slate-500">Tampilkan</span>
              <select
                v-model="perPage"
                class="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-700 outline-none focus:border-[#0066b3]"
              >
                <option v-for="opt in perPageOptions" :key="opt" :value="opt">
                  {{ opt }}
                </option>
              </select>
              <span class="text-[11px] text-slate-500">data per halaman</span>
            </div>

            <span class="text-slate-300">|</span>

            <span class="text-[11px] font-medium text-slate-500">
              Menampilkan <strong>{{ filteredRoles.length ? (currentPage - 1) * perPage + 1 : 0 }}</strong> - <strong>{{ Math.min(currentPage * perPage, filteredRoles.length) }}</strong> dari <strong>{{ filteredRoles.length }}</strong> peran
            </span>
          </div>

          <!-- Right: Page Controls -->
          <div class="flex items-center gap-1">
            <!-- Prev Button -->
            <button
              @click="goToPage(currentPage - 1)"
              :disabled="currentPage <= 1"
              class="h-8 w-8 rounded-lg border border-slate-200 bg-white flex items-center justify-center text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition"
              title="Halaman Sebelumnya"
            >
              <ChevronLeft class="h-4 w-4" />
            </button>

            <!-- Page Numbers -->
            <button
              v-for="p in totalPages"
              :key="p"
              @click="goToPage(p)"
              class="h-8 min-w-[32px] px-2 rounded-lg text-xs font-bold transition flex items-center justify-center"
              :class="currentPage === p ? 'bg-[#0066b3] text-white shadow-xs' : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'"
            >
              {{ p }}
            </button>

            <!-- Next Button -->
            <button
              @click="goToPage(currentPage + 1)"
              :disabled="currentPage >= totalPages"
              class="h-8 w-8 rounded-lg border border-slate-200 bg-white flex items-center justify-center text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition"
              title="Halaman Berikutnya"
            >
              <ChevronRight class="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- DETAIL ROLE MODAL -->
    <Teleport to="body">
      <Transition name="kms-modal">
        <div
          v-if="showDetailModal && selectedRole"
          class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
          @click.self="showDetailModal = false"
        >
          <div class="kms-modal-panel w-full max-w-3xl rounded-2xl bg-white shadow-2xl border border-slate-100 max-h-[90vh] flex flex-col">
          <!-- Header Modal -->
          <div class="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
            <div class="flex items-center gap-3">
              <div
                class="grid h-10 w-10 place-items-center rounded-xl text-xs font-bold text-white shadow-sm"
                :class="selectedRole.is_system ? 'bg-[#004B87]' : 'bg-emerald-600'"
              >
                {{ selectedRole.role_name.slice(0, 2).toUpperCase() }}
              </div>
              <div>
                <div class="flex items-center gap-2">
                  <h3 class="text-base font-bold text-slate-800">{{ selectedRole.role_name }}</h3>
                  <span class="rounded bg-blue-50 px-2 py-0.5 font-mono text-[10px] font-bold text-[#0066b3]">
                    {{ selectedRole.role_code }}
                  </span>
                  <span
                    class="rounded-full px-2 py-0.5 text-[9px] font-bold uppercase"
                    :class="selectedRole.is_system ? 'bg-blue-100 text-[#004B87]' : 'bg-emerald-100 text-emerald-800'"
                  >
                    {{ selectedRole.is_system ? 'System Role' : 'Custom Role' }}
                  </span>
                </div>
                <p class="text-xs text-slate-500 mt-0.5">{{ selectedRole.description || 'Tidak ada deskripsi peran.' }}</p>
              </div>
            </div>

            <button
              @click="showDetailModal = false"
              class="h-8 w-8 rounded-lg border border-slate-200 text-slate-400 hover:text-slate-600 hover:bg-slate-50 flex items-center justify-center"
            >
              <X class="h-4 w-4" />
            </button>
          </div>

          <!-- Tabs Navigation -->
          <div class="flex border-b border-slate-100 px-6 pt-2 bg-slate-50/30 gap-6">
            <button
              @click="detailActiveTab = 'INFO'"
              class="pb-2.5 text-xs font-bold transition border-b-2"
              :class="detailActiveTab === 'INFO' ? 'border-[#0066b3] text-[#0066b3]' : 'border-transparent text-slate-500 hover:text-slate-800'"
            >
              Informasi Umum & Ringkasan
            </button>
            <button
              @click="detailActiveTab = 'PERMISSIONS'"
              class="pb-2.5 text-xs font-bold transition border-b-2 flex items-center gap-1.5"
              :class="detailActiveTab === 'PERMISSIONS' ? 'border-[#0066b3] text-[#0066b3]' : 'border-transparent text-slate-500 hover:text-slate-800'"
            >
              <span>Matriks Hak Akses PBAC</span>
              <span class="rounded-full bg-blue-100 px-1.5 py-0.2 text-[10px] font-mono text-[#0066b3]">
                {{ selectedRole.role_code === 'ROLE_SUPER_ADMIN' ? `${totalCatalogPermissions} Wildcard` : (selectedRole.permissions?.length || 0) }}
              </span>
            </button>
          </div>

          <!-- Content Body -->
          <div class="flex-1 overflow-y-auto p-6">
            <!-- TAB 1: INFO -->
            <div v-if="detailActiveTab === 'INFO'" class="space-y-4">
              <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div class="rounded-xl border border-slate-200/80 bg-slate-50/50 p-4">
                  <span class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Pengguna</span>
                  <p class="mt-1 text-xl font-bold text-slate-800">{{ selectedRole.users_count ?? 0 }}</p>
                  <p class="text-[11px] text-slate-500 mt-0.5">Akun yang memiliki peran ini</p>
                </div>

                <div class="rounded-xl border border-slate-200/80 bg-slate-50/50 p-4">
                  <span class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Hak Akses (PBAC)</span>
                  <p class="mt-1 text-xl font-bold text-[#0066b3]">
                    {{ selectedRole.role_code === 'ROLE_SUPER_ADMIN' ? `${totalCatalogPermissions} / ${totalCatalogPermissions}` : `${selectedRole.permissions?.length || 0} / ${totalCatalogPermissions}` }}
                  </p>
                  <p class="text-[11px] text-slate-500 mt-0.5">Permission aktif di sistem</p>
                </div>

                <div class="rounded-xl border border-slate-200/80 bg-slate-50/50 p-4">
                  <span class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Tipe Peran</span>
                  <p class="mt-1 text-sm font-bold text-slate-800">
                    {{ selectedRole.is_system ? 'Sistem Bawaan' : 'Kustom' }}
                  </p>
                  <p class="text-[11px] text-slate-500 mt-0.5">
                    {{ selectedRole.is_system ? 'Dilindungi oleh aturan inti' : 'Dapat disesuaikan / dihapus' }}
                  </p>
                </div>
              </div>

              <div class="rounded-xl border border-slate-200 p-4 bg-white">
                <h4 class="text-xs font-bold text-slate-800 mb-1">Deskripsi Tugas & Wewenang</h4>
                <p class="text-xs text-slate-600 leading-relaxed">
                  {{ selectedRole.description || 'Tidak ada catatan deskripsi khusus untuk peran ini.' }}
                </p>
              </div>

              <!-- Scoping Information Callout -->
              <div class="rounded-xl border border-blue-100 bg-blue-50/50 p-4 text-xs text-slate-700 space-y-1.5">
                <div class="flex items-center gap-2 text-[#0066b3] font-bold">
                  <ShieldCheck class="h-4 w-4" />
                  <span>Karakteristik Hierarki & Scope Akses KMS</span>
                </div>
                <p class="text-[11px] text-slate-600 leading-relaxed">
                  Peran ini tunduk pada aturan <strong>3 Mandatory Security Guards</strong> KMS: autentikasi sesi, verifikasi izin PBAC instan (0 ms in-memory), dan pembatasan cakupan penugasan (<em>Assignment-Driven Resource Scoping</em>).
                </p>
              </div>
            </div>

            <!-- TAB 2: PERMISSIONS MATRIX (READ ONLY DETAIL) -->
            <div v-else class="space-y-4">
              <!-- Super Admin Notice -->
              <div
                v-if="selectedRole.role_code === 'ROLE_SUPER_ADMIN'"
                class="p-4 rounded-xl border border-purple-200 bg-purple-50 text-xs text-purple-800 flex items-center gap-3"
              >
                <ShieldCheck class="h-6 w-6 text-purple-600 shrink-0" />
                <div>
                  <strong class="font-bold">Wildcard Access ("*") Penuh</strong>
                  <p class="mt-0.5 text-purple-700">
                    Role Super Administrator memiliki izin mutlak ke seluruh {{ totalCatalogPermissions }} permissions dan melewati seluruh batasan scoping.
                  </p>
                </div>
              </div>

              <!-- Module Groups -->
              <div v-else class="space-y-4">
                <div
                  v-for="group in permissionsCatalog"
                  :key="group.module"
                  class="rounded-xl border border-slate-200 overflow-hidden"
                >
                  <div class="p-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                    <span class="text-xs font-bold uppercase tracking-wider text-slate-700">
                      Modul {{ group.module }}
                    </span>
                    <span class="text-[10px] font-mono font-semibold text-slate-500">
                      {{ (group.permissions || []).filter((p: any) => (selectedRole.permissions || []).some((rp: any) => rp.id === p.id)).length }} / {{ group.permissions?.length || 0 }} Izin Aktif
                    </span>
                  </div>

                  <div class="p-3.5 grid grid-cols-1 sm:grid-cols-2 gap-2.5 bg-white">
                    <div
                      v-for="perm in group.permissions"
                      :key="perm.id"
                      class="flex items-start gap-2.5 p-2 rounded-lg border text-xs"
                      :class="(selectedRole.permissions || []).some((rp: any) => rp.id === perm.id) ? 'bg-emerald-50/60 border-emerald-200' : 'bg-slate-50/40 border-slate-200/60 opacity-55'"
                    >
                      <CheckCircle2
                        v-if="(selectedRole.permissions || []).some((rp: any) => rp.id === perm.id)"
                        class="h-4 w-4 text-emerald-600 shrink-0 mt-0.5"
                      />
                      <XCircle
                        v-else
                        class="h-4 w-4 text-slate-300 shrink-0 mt-0.5"
                      />
                      <div class="min-w-0">
                        <p class="font-bold text-slate-800 leading-tight">{{ perm.permission_name }}</p>
                        <p class="font-mono text-[9px] text-[#0066b3] mt-0.5">{{ perm.permission_code }}</p>
                        <p class="text-[10px] text-slate-500 mt-0.5 line-clamp-1">{{ perm.description }}</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- Footer Modal -->
          <div class="p-4 border-t border-slate-100 flex items-center justify-end gap-2 bg-slate-50/50">
            <button
              @click="showDetailModal = false"
              class="button button-secondary text-xs"
            >
              Tutup
            </button>
            <button
              @click="showDetailModal = false; openEdit(selectedRole)"
              class="button button-primary text-xs"
            >
              <Pencil class="h-3.5 w-3.5" />
              <span>Edit Peran Ini</span>
            </button>
          </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- DELETE ROLE CONFIRMATION MODAL -->
    <Teleport to="body">
      <Transition name="kms-modal">
        <div
          v-if="showDeleteModal && roleToDelete"
          class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
          @click.self="showDeleteModal = false"
        >
          <div class="kms-modal-panel w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-100">
          <div class="flex items-center gap-3 text-red-600 mb-3">
            <div class="h-10 w-10 rounded-full bg-red-100 flex items-center justify-center shrink-0">
              <AlertTriangle class="h-5 w-5" />
            </div>
            <div>
              <h3 class="text-base font-bold text-slate-800">Hapus Peran (Role)?</h3>
              <p class="text-xs text-slate-500">Tindakan ini permanen dan tidak dapat dibatalkan.</p>
            </div>
          </div>

          <div v-if="deleteError" class="mb-3 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
            {{ deleteError }}
          </div>

          <div class="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700 mb-4 space-y-1">
            <div class="flex justify-between">
              <span class="text-slate-400">Nama Role:</span>
              <strong class="text-slate-800">{{ roleToDelete.role_name }}</strong>
            </div>
            <div class="flex justify-between">
              <span class="text-slate-400">Kode:</span>
              <span class="font-mono font-bold text-[#0066b3]">{{ roleToDelete.role_code }}</span>
            </div>
            <div class="flex justify-between">
              <span class="text-slate-400">Pengguna Terkait:</span>
              <strong :class="roleToDelete.users_count > 0 ? 'text-red-600' : 'text-slate-700'">
                {{ roleToDelete.users_count ?? 0 }} Pengguna
              </strong>
            </div>
          </div>

          <p v-if="roleToDelete.users_count > 0" class="text-xs text-red-600 font-semibold mb-4 bg-red-50 p-2.5 rounded-lg border border-red-200">
            ⚠️ Peran ini tidak dapat dihapus karena masih digunakan oleh {{ roleToDelete.users_count }} akun pengguna. Alihkan pengguna ke peran lain terlebih dahulu.
          </p>

          <div class="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              class="button button-secondary text-xs"
              @click="showDeleteModal = false"
            >
              Batal
            </button>
            <button
              type="button"
              :disabled="isDeleting || roleToDelete.users_count > 0"
              @click="handleDeleteRole"
              class="button button-danger text-xs disabled:opacity-50"
            >
              <Trash2 class="h-3.5 w-3.5" :class="{ 'animate-spin': isDeleting }" />
              <span>{{ isDeleting ? 'Menghapus...' : 'Ya, Hapus Peran' }}</span>
            </button>
          </div>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>
