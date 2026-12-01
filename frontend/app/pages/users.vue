<script setup lang="ts">
import {
  Users,
  UserPlus,
  Search,
  CheckCircle2,
  XCircle,
  Shield,
  Building2,
  Mail,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Edit2,
  Layers,
  Sparkles,
  Check,
  Loader2,
  AlertTriangle,
} from 'lucide-vue-next'
import StatusBadge from '~/components/ui/StatusBadge.vue'
import EmptyState from '~/components/ui/EmptyState.vue'
import { useFormValidation, validateRequired, validateMinMax, validateEmail } from '~/composables/useFormValidation'

const { fetchApi } = useApi()

import { useQuery, useQueryClient, keepPreviousData } from '@tanstack/vue-query'
import { queryKeys } from '~/constants/queryKeys'

const rolesOptions = ref<any[]>([])
const functionsOptions = ref<any[]>([])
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

// Filters
const search = ref('')
const selectedRole = ref('')
const selectedFunction = ref('')
const page = ref(1)

const queryClient = useQueryClient()
const {
  data: usersQueryData,
  isLoading,
  isFetching,
  refetch: loadUsers,
} = useQuery({
  queryKey: computed(() => queryKeys.admin.users({
    page: page.value,
    search: search.value,
    roleId: selectedRole.value,
    functionId: selectedFunction.value,
  })),
  queryFn: async () => {
    const res = await fetchApi<any[]>('/users', {
      query: {
        page: page.value,
        limit: 10,
        search: search.value.trim() || undefined,
        role_id: selectedRole.value || undefined,
        function_id: selectedFunction.value || undefined,
      },
    })
    return {
      items: res.data || [],
      meta: res.meta || null,
    }
  },
  placeholderData: keepPreviousData,
})

const usersList = computed(() => usersQueryData.value?.items || [])
const meta = computed(() => usersQueryData.value?.meta || null)

const { triggerAutoTour } = useProductTour()
let hasTriggeredAutoTour = false
watch(
  isLoading,
  (loading) => {
    if (!hasTriggeredAutoTour && !loading) {
      hasTriggeredAutoTour = true
      triggerAutoTour('users')
    }
  },
  { immediate: true }
)

// Create User Modal
const showCreateModal = ref(false)
const isCreating = ref(false)
const createModalError = ref('')
const newUser = ref({
  name: '',
  email: '',
  password: '',
  job_title: '',
  role_id: '',
  function_id: '',
})
const {
  errors: createFieldErrors,
  setFieldError: setCreateFieldError,
  clearFieldError: clearCreateFieldError,
  clearErrors: clearCreateErrors,
  hasErrors: hasCreateErrors,
  applyServerValidationErrors: applyCreateServerErrors,
} = useFormValidation()

const openCreateModal = () => {
  newUser.value = {
    name: '',
    email: '',
    password: '',
    job_title: '',
    role_id: '',
    function_id: '',
  }
  clearCreateErrors()
  createModalError.value = ''
  errorMessage.value = ''
  showCreateModal.value = true
}

// Edit User Modal
const showEditModal = ref(false)
const isUpdating = ref(false)
const editModalError = ref('')
const editUser = ref({
  id: '',
  name: '',
  email: '',
  password: '',
  job_title: '',
  role_id: '',
  function_id: '',
})
const {
  errors: editFieldErrors,
  setFieldError: setEditFieldError,
  clearFieldError: clearEditFieldError,
  clearErrors: clearEditErrors,
  hasErrors: hasEditErrors,
  applyServerValidationErrors: applyEditServerErrors,
} = useFormValidation()

const openEditUser = (u: any) => {
  editUser.value = {
    id: u.id,
    name: u.name || '',
    email: u.email || '',
    password: '',
    job_title: u.job_title || '',
    role_id: u.role_id || (rolesOptions.value.find(r => r.role_code === u.role)?.id || ''),
    function_id: u.function_id || (functionsOptions.value.find(f => f.name === u.division)?.id || ''),
  }
  clearEditErrors()
  editModalError.value = ''
  showEditModal.value = true
}

const handleUpdateUser = async () => {
  clearEditErrors()
  editModalError.value = ''

  const nameErr = validateMinMax(editUser.value.name, 'Nama lengkap', 2, 150, true)
  if (nameErr) setEditFieldError('name', nameErr)

  const emailErr = validateEmail(editUser.value.email, true)
  if (emailErr) setEditFieldError('email', emailErr)

  if (editUser.value.password) {
    const passErr = validateMinMax(editUser.value.password, 'Kata sandi baru', 6, 100, false)
    if (passErr) setEditFieldError('password', passErr)
  }

  const jobErr = validateMinMax(editUser.value.job_title, 'Jabatan', 0, 100, false)
  if (jobErr) setEditFieldError('job_title', jobErr)

  const roleErr = validateRequired(editUser.value.role_id, 'Peran (Role)')
  if (roleErr) setEditFieldError('role_id', roleErr)

  if (hasEditErrors.value) return

  isUpdating.value = true
  errorMessage.value = ''
  successMessage.value = ''

  try {
    const payload: any = {
      name: editUser.value.name.trim(),
      email: editUser.value.email.trim(),
      job_title: editUser.value.job_title.trim() || undefined,
      role_id: editUser.value.role_id,
      function_id: editUser.value.function_id || undefined,
    }
    if (editUser.value.password?.trim()) {
      payload.password = editUser.value.password.trim()
    }

    const res = await fetchApi<any>(`/users/${editUser.value.id}`, {
      method: 'PUT',
      body: payload,
    })
    successMessage.value = res.message || 'Data pengguna berhasil diperbarui.'
    showEditModal.value = false
    queryClient.invalidateQueries({ queryKey: queryKeys.admin.users({}) }); await loadUsers()
  } catch (err: any) {
    editModalError.value = applyEditServerErrors(err)
  } finally {
    isUpdating.value = false
  }
}

// -------------------------------------------------------------------
// Manage Assigned Applications (Application Scoping)
// -------------------------------------------------------------------
const showAssignAppsModal = ref(false)
const selectedUserForApps = ref<any>(null)
const userAssignedAppIds = ref<string[]>([])
const allApplicationsList = ref<any[]>([])
const isLoadingUserApps = ref(false)
const isSavingUserApps = ref(false)
const appSearchQuery = ref('')
const assignAppsError = ref('')

const openManageUserApps = async (u: any) => {
  selectedUserForApps.value = u
  showAssignAppsModal.value = true
  isLoadingUserApps.value = true
  assignAppsError.value = ''
  appSearchQuery.value = ''

  try {
    const [userRes, appsRes] = await Promise.all([
      fetchApi<any>(`/users/${u.id}`),
      fetchApi<any[]>('/applications', { query: { limit: 200 } }),
    ])
    allApplicationsList.value = appsRes.data || []
    const assigned = userRes.data?.assigned_applications || []
    userAssignedAppIds.value = assigned.map((a: any) => a.application_id || a.id)
  } catch (err: any) {
    assignAppsError.value = err.message || 'Gagal memuat daftar aplikasi.'
  } finally {
    isLoadingUserApps.value = false
  }
}

const toggleAppSelection = (appId: string) => {
  const idx = userAssignedAppIds.value.indexOf(appId)
  if (idx > -1) {
    userAssignedAppIds.value.splice(idx, 1)
  } else {
    userAssignedAppIds.value.push(appId)
  }
}

const selectAllApps = () => {
  userAssignedAppIds.value = allApplicationsList.value.map((a) => a.id)
}

const deselectAllApps = () => {
  userAssignedAppIds.value = []
}

const filteredAppsList = computed(() => {
  const q = appSearchQuery.value.trim().toLowerCase()
  if (!q) return allApplicationsList.value
  return allApplicationsList.value.filter((app: any) => {
    const nameMatch = app.application_name?.toLowerCase().includes(q)
    const projMatch = app.project_name?.toLowerCase().includes(q) || app.project?.project_name?.toLowerCase().includes(q)
    return nameMatch || projMatch
  })
})

const handleSaveUserApps = async () => {
  if (!selectedUserForApps.value) return
  isSavingUserApps.value = true
  assignAppsError.value = ''
  try {
    const res = await fetchApi<any>(`/users/${selectedUserForApps.value.id}/applications`, {
      method: 'POST',
      body: {
        application_ids: userAssignedAppIds.value,
      },
    })
    successMessage.value = res.message || 'Penugasan aplikasi pengguna berhasil disimpan.'
    showAssignAppsModal.value = false
  } catch (err: any) {
    assignAppsError.value = err.message || 'Gagal menyimpan penugasan aplikasi pengguna.'
  } finally {
    isSavingUserApps.value = false
  }
}

// -------------------------------------------------------------------
// Global AI Knowledge Sync (Admin Reindex All)
// -------------------------------------------------------------------
const isReindexingAllAi = ref(false)
const handleReindexAllAi = async () => {
  isReindexingAllAi.value = true
  errorMessage.value = ''
  successMessage.value = ''
  try {
    const res = await fetchApi<any>('/ai/reindex', { method: 'POST' })
    successMessage.value = res.message || 'Sinkronisasi seluruh aplikasi terpublikasi ke AI berhasil dijadwalkan!'
  } catch (err: any) {
    errorMessage.value = err.message || 'Gagal menjadwalkan sinkronisasi AI seluruh sistem.'
  } finally {
    isReindexingAllAi.value = false
  }
}

// Data loading handled by TanStack Query useAdminUsers

const loadOptions = async () => {
  try {
    const [rolesRes, funcsRes] = await Promise.all([
      fetchApi<any[]>('/roles'),
      fetchApi<any[]>('/functions'),
    ])
    rolesOptions.value = rolesRes.data || []
    functionsOptions.value = funcsRes.data || []
  } catch {}
}

let searchTimer: any = null
watch(search, () => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => {
    page.value = 1
    loadUsers()
  }, 300)
})

watch([selectedRole, selectedFunction], () => {
  page.value = 1
  loadUsers()
})

// Status Confirmation Modal
const showStatusModal = ref(false)
const statusTargetUser = ref<any>(null)
const statusTargetNext = ref<'ACTIVE' | 'INACTIVE'>('INACTIVE')
const isUpdatingStatus = ref(false)
const statusModalError = ref('')

const openStatusModal = (user: any) => {
  const isCurrentlyActive = user.status === 'ACTIVE' || user.is_active
  statusTargetUser.value = user
  statusTargetNext.value = isCurrentlyActive ? 'INACTIVE' : 'ACTIVE'
  statusModalError.value = ''
  showStatusModal.value = true
}

const closeStatusModal = () => {
  if (isUpdatingStatus.value) return
  showStatusModal.value = false
  statusTargetUser.value = null
  statusModalError.value = ''
}

const confirmToggleUserStatus = async () => {
  if (!statusTargetUser.value || isUpdatingStatus.value) return
  const target = statusTargetUser.value
  const newStatus = statusTargetNext.value

  isUpdatingStatus.value = true
  statusModalError.value = ''
  errorMessage.value = ''
  successMessage.value = ''

  try {
    const res = await fetchApi<any>(`/users/${target.id}`, {
      method: 'PUT',
      body: { status: newStatus },
    })
    successMessage.value = res.message || `Status user ${target.name} berhasil diubah.`
    target.status = newStatus
    target.is_active = newStatus === 'ACTIVE'
    showStatusModal.value = false
    statusTargetUser.value = null
  } catch (err: any) {
    statusModalError.value = err.message || 'Gagal mengubah status pengguna.'
  } finally {
    isUpdatingStatus.value = false
  }
}

const handleCreateUser = async () => {
  clearCreateErrors()
  createModalError.value = ''

  const nameErr = validateMinMax(newUser.value.name, 'Nama lengkap', 2, 150, true)
  if (nameErr) setCreateFieldError('name', nameErr)

  const emailErr = validateEmail(newUser.value.email, true)
  if (emailErr) setCreateFieldError('email', emailErr)

  const passErr = validateMinMax(newUser.value.password, 'Kata sandi awal', 6, 100, true)
  if (passErr) setCreateFieldError('password', passErr)

  const jobErr = validateMinMax(newUser.value.job_title, 'Jabatan', 0, 100, false)
  if (jobErr) setCreateFieldError('job_title', jobErr)

  const roleErr = validateRequired(newUser.value.role_id, 'Peran (Role)')
  if (roleErr) setCreateFieldError('role_id', roleErr)

  const fnErr = validateRequired(newUser.value.function_id, 'Divisi (Function)')
  if (fnErr) setCreateFieldError('function_id', fnErr)

  if (hasCreateErrors.value) return

  isCreating.value = true
  errorMessage.value = ''
  successMessage.value = ''

  try {
    const res = await fetchApi<any>('/users', {
      method: 'POST',
      body: {
        name: newUser.value.name.trim(),
        email: newUser.value.email.trim(),
        password: newUser.value.password,
        job_title: newUser.value.job_title.trim() || undefined,
        role_id: newUser.value.role_id,
        function_id: newUser.value.function_id,
      },
    })
    successMessage.value = res.message || 'Pengguna baru berhasil ditambahkan.'
    showCreateModal.value = false
    newUser.value = { name: '', email: '', password: '', job_title: '', role_id: '', function_id: '' }
    await loadUsers()
  } catch (err: any) {
    createModalError.value = applyCreateServerErrors(err)
  } finally {
    isCreating.value = false
  }
}

onMounted(() => {
  loadOptions()
})
</script>

<template>
  <div class="page pb-12">
    <!-- Page Heading -->
    <div class="page-heading">
      <div>
        <span class="kicker">MANAJEMEN PENGGUNA</span>
        <h1 class="page-title">Pengguna & Penugasan Scoping</h1>
        <p>Kelola akun karyawan korporat, status keaktifan sesi, dan penugasan hierarki 4-Tier.</p>
      </div>

      <div class="flex items-center gap-2">
        <button
          type="button"
          :disabled="isReindexingAllAi"
          @click="handleReindexAllAi"
          class="button button-secondary text-xs shadow-xs"
          title="Jadwalkan sinkronisasi seluruh dokumentasi terpublikasi ke memori AI Assistant (RAG)"
        >
          <Sparkles class="h-3.5 w-3.5 text-amber-500" :class="{ 'animate-spin': isReindexingAllAi }" />
          <span>{{ isReindexingAllAi ? 'Menyinkronkan AI...' : 'Sinkronkan Semua AI' }}</span>
        </button>
        <button
          data-tour="users-create-btn"
          @click="openCreateModal"
          class="button button-primary text-xs shadow-sm"
        >
          <UserPlus class="h-3.5 w-3.5" />
          <span>Tambah Pengguna</span>
        </button>
      </div>
    </div>

    <!-- Search & Filter Toolbar -->
    <div data-tour="users-filters" class="mb-5 flex flex-col sm:flex-row gap-3">
      <label class="flex h-11 flex-1 items-center gap-3 rounded-xl border border-[#eaf1f6] bg-white px-4 shadow-[0_6px_22px_rgba(23,70,111,0.07)] focus-within:border-[#8bbbe8]">
        <Search class="h-4 w-4 shrink-0 text-[#0066b3]" />
        <input
          v-model="search"
          type="search"
          placeholder="Cari nama, email, atau jabatan karyawan..."
          class="min-w-0 flex-1 border-0 bg-transparent text-xs text-slate-800 outline-none placeholder:text-slate-400"
        />
      </label>

      <select
        v-model="selectedRole"
        class="h-11 rounded-xl border border-[#eaf1f6] bg-white px-3 text-xs text-slate-700 shadow-[0_6px_22px_rgba(23,70,111,0.07)] outline-none sm:w-56"
      >
        <option value="">Semua Peran (Roles)</option>
        <option v-for="r in rolesOptions" :key="r.id" :value="r.id">{{ r.role_name }}</option>
      </select>

      <select
        v-model="selectedFunction"
        class="h-11 rounded-xl border border-[#eaf1f6] bg-white px-3 text-xs text-slate-700 shadow-[0_6px_22px_rgba(23,70,111,0.07)] outline-none sm:w-56"
      >
        <option value="">Semua Divisi</option>
        <option v-for="f in functionsOptions" :key="f.id" :value="f.id">{{ f.name }}</option>
      </select>
    </div>

    <!-- Loading Skeleton -->
    <!-- Slim top loading indicator during filter / search -->
    <div v-if="isLoading" class="h-1 w-full bg-blue-100/70 overflow-hidden relative rounded-full mb-4">
      <div class="h-full bg-[#0066b3] rounded-full animate-indeterminate"></div>
    </div>

    <!-- Loading Skeleton (Initial Load Only) -->
    <div v-if="isLoading && !usersList.length" class="space-y-3">
      <div v-for="i in 5" :key="i" class="h-16 animate-pulse rounded-2xl bg-white border border-[#eaf1f6]"></div>
    </div>

    <!-- Empty State -->
    <div
      v-else-if="!usersList.length"
      data-tour="users-table"
      class="rounded-2xl border border-[#eaf1f6] bg-white shadow-[0_6px_22px_rgba(23,70,111,0.07)]"
    >
      <EmptyState
        :icon="Users"
        title="Tidak ada pengguna yang cocok"
        description="Coba ubah kata kunci pencarian atau sesuaikan filter divisi dan role."
      />
    </div>

    <!-- Users Table (Retains DOM smoothly during background filter / search) -->
    <div
      v-else
      data-tour="users-table"
      class="overflow-hidden rounded-2xl border border-[#eaf1f6] bg-white shadow-[0_6px_22px_rgba(23,70,111,0.07)] transition-opacity duration-150"
      :class="{ 'opacity-60 pointer-events-none': isFetching }"
    >
      <div class="hidden md:block overflow-x-auto">
        <table class="w-full text-left text-xs text-slate-800">
          <thead>
            <tr class="border-b border-slate-200 bg-white text-xs font-semibold text-slate-900">
              <th class="px-4 py-3">Karyawan</th>
              <th class="px-3 py-3">Peran (Role)</th>
              <th class="px-3 py-3 hidden lg:table-cell">Divisi / Function</th>
              <th class="px-3 py-3">Status Akun</th>
              <th class="px-4 py-3 text-right sticky right-0 z-10 bg-white border-l border-slate-100">Aksi</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            <tr
              v-for="(u, idx) in usersList"
              :key="u.id"
              class="transition"
              :class="idx % 2 === 0 ? 'bg-slate-50/60 hover:bg-blue-50/40' : 'bg-white hover:bg-blue-50/40'"
            >
              <td class="px-4 py-3 max-w-[260px]">
                <div class="flex items-center gap-3 min-w-0">
                  <div class="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-blue-50 font-bold text-xs text-[#0066b3] border border-blue-100 shadow-2xs">
                    {{ initials(u.name) }}
                  </div>
                  <div class="min-w-0">
                    <p class="font-bold text-slate-900 text-xs leading-snug truncate">{{ u.name }}</p>
                    <p class="text-[11px] text-slate-500 mt-0.5 truncate">{{ u.email }}</p>
                    <p v-if="u.job_title" class="text-[10.5px] text-slate-400 mt-0.5 truncate">{{ u.job_title }}</p>
                  </div>
                </div>
              </td>

              <td class="px-3 py-3 whitespace-nowrap">
                <span class="inline-flex items-center rounded-[30px] bg-blue-50 border border-blue-200/80 px-2.5 py-0.5 text-[11px] font-semibold text-[#0066b3]">
                  {{ u.role_name || u.role }}
                </span>
              </td>

              <td class="px-3 py-3 text-slate-700 text-xs font-medium hidden lg:table-cell max-w-[180px] truncate">
                {{ u.division || '-' }}
              </td>

              <td class="px-3 py-3 whitespace-nowrap">
                <span
                  class="inline-flex items-center gap-1.5 rounded-[30px] border px-2.5 py-0.5 text-[11px] font-medium"
                  :class="u.status === 'ACTIVE' || u.is_active
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                    : 'border-red-300 bg-red-50 text-red-700'"
                >
                  <span class="h-1.5 w-1.5 rounded-full" :class="u.status === 'ACTIVE' || u.is_active ? 'bg-emerald-600' : 'bg-red-500'"></span>
                  <span>{{ u.status === 'ACTIVE' || u.is_active ? 'Aktif' : 'Dinonaktifkan' }}</span>
                </span>
              </td>

              <td
                class="px-4 py-3 text-right whitespace-nowrap sticky right-0 z-10 border-l border-slate-100 shadow-[-4px_0_8px_-4px_rgba(0,0,0,0.05)]"
                :class="idx % 2 === 0 ? 'bg-slate-50' : 'bg-white'"
              >
                <div class="inline-flex items-center gap-1.5">
                  <button
                    @click="openManageUserApps(u)"
                    class="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:border-[#0066b3] hover:text-[#0066b3] transition shadow-2xs cursor-pointer"
                    title="Kelola Penugasan Aplikasi Pengguna"
                  >
                    <Layers class="h-3 w-3 text-[#0066b3]" />
                    <span>Aplikasi</span>
                  </button>
                  <button
                    @click="openEditUser(u)"
                    class="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:border-[#0066b3] hover:text-[#0066b3] transition shadow-2xs cursor-pointer"
                    title="Edit Profil & Scoping"
                  >
                    <Edit2 class="h-3 w-3" />
                    <span>Edit</span>
                  </button>
                  <button
                    @click="openStatusModal(u)"
                    class="text-[11px] font-semibold underline transition ml-0.5 cursor-pointer"
                    :class="u.status === 'ACTIVE' || u.is_active ? 'text-red-600 hover:text-red-800' : 'text-emerald-600 hover:text-emerald-800'"
                  >
                    {{ u.status === 'ACTIVE' || u.is_active ? 'Nonaktifkan' : 'Aktifkan' }}
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Mobile Card Layout (< 768px) -->
      <div class="md:hidden divide-y divide-slate-100">
        <div v-for="u in usersList" :key="`mob-${u.id}`" class="p-4 space-y-2.5">
          <div class="flex items-start justify-between gap-2">
            <div class="flex items-center gap-2.5 min-w-0">
              <div class="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-blue-50 font-bold text-xs text-[#0066b3] border border-blue-100">
                {{ initials(u.name) }}
              </div>
              <div class="min-w-0">
                <p class="font-bold text-slate-900 text-sm truncate">{{ u.name }}</p>
                <p class="text-xs text-slate-500 truncate">{{ u.email }}</p>
              </div>
            </div>
            <span
              class="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium shrink-0"
              :class="u.status === 'ACTIVE' || u.is_active ? 'border-emerald-300 bg-emerald-50 text-emerald-800' : 'border-red-300 bg-red-50 text-red-700'"
            >
              {{ u.status === 'ACTIVE' || u.is_active ? 'Aktif' : 'Nonaktif' }}
            </span>
          </div>
          <div class="text-xs text-slate-600">
            <span class="font-semibold text-[#0066b3]">{{ u.role_name || u.role }}</span>
            <span v-if="u.division"> • {{ u.division }}</span>
          </div>
          <div class="flex items-center justify-end gap-2 pt-1">
            <button @click="openManageUserApps(u)" class="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 cursor-pointer">Aplikasi</button>
            <button @click="openEditUser(u)" class="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 cursor-pointer">Edit</button>
            <button @click="openStatusModal(u)" class="text-xs font-semibold underline cursor-pointer" :class="u.status === 'ACTIVE' || u.is_active ? 'text-red-600' : 'text-emerald-600'">
              {{ u.status === 'ACTIVE' || u.is_active ? 'Nonaktifkan' : 'Aktifkan' }}
            </button>
          </div>
        </div>
      </div>

      <!-- Pagination -->
      <div
        v-if="meta && meta.total_pages > 1"
        class="p-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500"
      >
        <span>Halaman {{ meta.page }} dari {{ meta.total_pages }} • Total {{ meta.total_items }} Pengguna</span>
        <div class="flex gap-2">
          <button
            :disabled="!meta.has_prev"
            class="button button-secondary text-xs"
            @click="page--; loadUsers()"
          >
            <ChevronLeft class="h-3 w-3" /> Sebelumnya
          </button>
          <button
            :disabled="!meta.has_next"
            class="button button-secondary text-xs"
            @click="page++; loadUsers()"
          >
            Berikutnya <ChevronRight class="h-3 w-3" />
          </button>
        </div>
      </div>
    </div>

    <!-- Create User Modal -->
    <Teleport to="body">
      <Transition name="kms-modal">
        <div
          v-if="showCreateModal"
          class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
          @click.self="showCreateModal = false"
        >
          <div class="kms-modal-panel w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-100">
          <h3 class="text-base font-bold text-slate-800">Tambah Pengguna Baru</h3>
          <p class="mt-1 text-xs text-slate-500">
            Pengguna baru akan otomatis berstatus AKTIF dan siap mengakses modul sesuai perannya.
          </p>

          <div
            v-if="createModalError"
            class="mt-3 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs"
          >
            {{ createModalError }}
          </div>

          <form autocomplete="off" novalidate @submit.prevent="handleCreateUser" class="mt-4 space-y-3">
            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">
                Nama Lengkap <span class="text-red-500">*</span>
              </label>
              <input
                v-model="newUser.name"
                type="text"
                autocomplete="off"
                placeholder="Nama Karyawan"
                @input="clearCreateFieldError('name')"
                class="w-full rounded-xl border px-3.5 py-2 text-xs outline-none"
                :class="createFieldErrors.name ? 'border-red-400 focus:border-red-500' : 'border-slate-200 focus:border-[#0066b3]'"
              />
              <p v-if="createFieldErrors.name" class="mt-1 text-[11px] font-medium text-red-600">{{ createFieldErrors.name }}</p>
            </div>

            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">
                Email Korporat <span class="text-red-500">*</span>
              </label>
              <input
                v-model="newUser.email"
                type="email"
                name="kms_new_user_email"
                autocomplete="off"
                placeholder="nama@kms.local"
                @input="clearCreateFieldError('email')"
                class="w-full rounded-xl border px-3.5 py-2 text-xs outline-none"
                :class="createFieldErrors.email ? 'border-red-400 focus:border-red-500' : 'border-slate-200 focus:border-[#0066b3]'"
              />
              <p v-if="createFieldErrors.email" class="mt-1 text-[11px] font-medium text-red-600">{{ createFieldErrors.email }}</p>
            </div>

            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">
                Kata Sandi Awal <span class="text-red-500">*</span>
              </label>
              <input
                v-model="newUser.password"
                type="password"
                name="kms_new_user_password"
                autocomplete="new-password"
                placeholder="Minimal 6 karakter"
                @input="clearCreateFieldError('password')"
                class="w-full rounded-xl border px-3.5 py-2 text-xs outline-none"
                :class="createFieldErrors.password ? 'border-red-400 focus:border-red-500' : 'border-slate-200 focus:border-[#0066b3]'"
              />
              <p v-if="createFieldErrors.password" class="mt-1 text-[11px] font-medium text-red-600">{{ createFieldErrors.password }}</p>
            </div>

            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Jabatan / Job Title</label>
              <input
                v-model="newUser.job_title"
                type="text"
                placeholder="Contoh: Solution Architect"
                @input="clearCreateFieldError('job_title')"
                class="w-full rounded-xl border px-3.5 py-2 text-xs outline-none"
                :class="createFieldErrors.job_title ? 'border-red-400 focus:border-red-500' : 'border-slate-200 focus:border-[#0066b3]'"
              />
              <p v-if="createFieldErrors.job_title" class="mt-1 text-[11px] font-medium text-red-600">{{ createFieldErrors.job_title }}</p>
            </div>

            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="block text-xs font-semibold text-slate-700 mb-1">
                  Peran (Role) <span class="text-red-500">*</span>
                </label>
                <select
                  v-model="newUser.role_id"
                  @change="clearCreateFieldError('role_id')"
                  class="w-full rounded-xl border px-3 py-2 text-xs outline-none"
                  :class="createFieldErrors.role_id ? 'border-red-400 focus:border-red-500' : 'border-slate-200 focus:border-[#0066b3]'"
                >
                  <option value="" disabled>Pilih Role</option>
                  <option v-for="r in rolesOptions" :key="r.id" :value="r.id">{{ r.role_name }}</option>
                </select>
                <p v-if="createFieldErrors.role_id" class="mt-1 text-[11px] font-medium text-red-600">{{ createFieldErrors.role_id }}</p>
              </div>

              <div>
                <label class="block text-xs font-semibold text-slate-700 mb-1">
                  Divisi (Function) <span class="text-red-500">*</span>
                </label>
                <select
                  v-model="newUser.function_id"
                  @change="clearCreateFieldError('function_id')"
                  class="w-full rounded-xl border px-3 py-2 text-xs outline-none"
                  :class="createFieldErrors.function_id ? 'border-red-400 focus:border-red-500' : 'border-slate-200 focus:border-[#0066b3]'"
                >
                  <option value="" disabled>Pilih Divisi</option>
                  <option v-for="f in functionsOptions" :key="f.id" :value="f.id">{{ f.name }}</option>
                </select>
                <p v-if="createFieldErrors.function_id" class="mt-1 text-[11px] font-medium text-red-600">{{ createFieldErrors.function_id }}</p>
              </div>
            </div>

            <div class="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                class="button button-secondary text-xs"
                @click="showCreateModal = false"
              >
                Batal
              </button>
              <button
                type="submit"
                :disabled="isCreating"
                class="button button-primary text-xs"
              >
                {{ isCreating ? 'Menyimpan...' : 'Tambah Pengguna' }}
              </button>
            </div>
          </form>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- Edit User Modal -->
    <Teleport to="body">
      <Transition name="kms-modal">
        <div
          v-if="showEditModal"
          class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
          @click.self="showEditModal = false"
        >
          <div class="kms-modal-panel w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-100">
          <h3 class="text-base font-bold text-slate-800">Edit Profil & Peran Pengguna</h3>
          <p class="mt-1 text-xs text-slate-500">
            Perbarui data identitas, jabatan, penugasan role, dan divisi scoping pengguna ini.
          </p>

          <div
            v-if="editModalError"
            class="mt-3 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs"
          >
            {{ editModalError }}
          </div>

          <form autocomplete="off" novalidate @submit.prevent="handleUpdateUser" class="mt-4 space-y-3">
            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">
                Nama Lengkap <span class="text-red-500">*</span>
              </label>
              <input
                v-model="editUser.name"
                type="text"
                placeholder="Nama Karyawan"
                @input="clearEditFieldError('name')"
                class="w-full rounded-xl border px-3.5 py-2 text-xs outline-none"
                :class="editFieldErrors.name ? 'border-red-400 focus:border-red-500' : 'border-slate-200 focus:border-[#0066b3]'"
              />
              <p v-if="editFieldErrors.name" class="mt-1 text-[11px] font-medium text-red-600">{{ editFieldErrors.name }}</p>
            </div>

            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">
                Email Korporat <span class="text-red-500">*</span>
              </label>
              <input
                v-model="editUser.email"
                type="email"
                autocomplete="off"
                placeholder="nama@kms.local"
                @input="clearEditFieldError('email')"
                class="w-full rounded-xl border px-3.5 py-2 text-xs outline-none"
                :class="editFieldErrors.email ? 'border-red-400 focus:border-red-500' : 'border-slate-200 focus:border-[#0066b3]'"
              />
              <p v-if="editFieldErrors.email" class="mt-1 text-[11px] font-medium text-red-600">{{ editFieldErrors.email }}</p>
            </div>

            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">
                Kata Sandi Baru <span class="text-slate-400 font-normal">(Opsional)</span>
              </label>
              <input
                v-model="editUser.password"
                type="password"
                autocomplete="new-password"
                placeholder="Kosongkan jika tidak ingin mengubah kata sandi"
                @input="clearEditFieldError('password')"
                class="w-full rounded-xl border px-3.5 py-2 text-xs outline-none"
                :class="editFieldErrors.password ? 'border-red-400 focus:border-red-500' : 'border-slate-200 focus:border-[#0066b3]'"
              />
              <p v-if="editFieldErrors.password" class="mt-1 text-[11px] font-medium text-red-600">{{ editFieldErrors.password }}</p>
              <p v-else class="text-[10px] text-slate-400 mt-0.5">Isi hanya jika ingin mengubah atau mereset kata sandi akun ini (min. 6 karakter).</p>
            </div>

            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Jabatan / Job Title</label>
              <input
                v-model="editUser.job_title"
                type="text"
                placeholder="Contoh: Solution Architect"
                @input="clearEditFieldError('job_title')"
                class="w-full rounded-xl border px-3.5 py-2 text-xs outline-none"
                :class="editFieldErrors.job_title ? 'border-red-400 focus:border-red-500' : 'border-slate-200 focus:border-[#0066b3]'"
              />
              <p v-if="editFieldErrors.job_title" class="mt-1 text-[11px] font-medium text-red-600">{{ editFieldErrors.job_title }}</p>
            </div>

            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="block text-xs font-semibold text-slate-700 mb-1">
                  Peran (Role) <span class="text-red-500">*</span>
                </label>
                <select
                  v-model="editUser.role_id"
                  @change="clearEditFieldError('role_id')"
                  class="w-full rounded-xl border px-3 py-2 text-xs outline-none"
                  :class="editFieldErrors.role_id ? 'border-red-400 focus:border-red-500' : 'border-slate-200 focus:border-[#0066b3]'"
                >
                  <option value="" disabled>Pilih Role</option>
                  <option v-for="r in rolesOptions" :key="r.id" :value="r.id">{{ r.role_name }}</option>
                </select>
                <p v-if="editFieldErrors.role_id" class="mt-1 text-[11px] font-medium text-red-600">{{ editFieldErrors.role_id }}</p>
              </div>

              <div>
                <label class="block text-xs font-semibold text-slate-700 mb-1">Divisi (Function)</label>
                <select
                  v-model="editUser.function_id"
                  @change="clearEditFieldError('function_id')"
                  class="w-full rounded-xl border px-3 py-2 text-xs outline-none"
                  :class="editFieldErrors.function_id ? 'border-red-400 focus:border-red-500' : 'border-slate-200 focus:border-[#0066b3]'"
                >
                  <option value="">Tanpa Divisi (Cross-Div)</option>
                  <option v-for="f in functionsOptions" :key="f.id" :value="f.id">{{ f.name }}</option>
                </select>
                <p v-if="editFieldErrors.function_id" class="mt-1 text-[11px] font-medium text-red-600">{{ editFieldErrors.function_id }}</p>
              </div>
            </div>

            <div class="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                class="button button-secondary text-xs"
                @click="showEditModal = false"
              >
                Batal
              </button>
              <button
                type="submit"
                :disabled="isUpdating"
                class="button button-primary text-xs"
              >
                {{ isUpdating ? 'Menyimpan...' : 'Simpan Perubahan' }}
              </button>
            </div>
          </form>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- Manage User Applications Scoping Modal -->
    <Teleport to="body">
      <Transition name="kms-modal">
        <div
          v-if="showAssignAppsModal"
          class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
          @click.self="showAssignAppsModal = false"
        >
          <div class="kms-modal-panel w-full max-w-xl rounded-2xl bg-white p-6 shadow-2xl border border-slate-100 flex flex-col max-h-[90vh]">
          <!-- Modal Header -->
          <div class="flex items-start justify-between pb-4 border-b border-slate-100">
            <div class="flex items-center gap-2.5">
              <div class="w-9 h-9 rounded-xl bg-blue-50 text-[#0066b3] flex items-center justify-center shrink-0">
                <Layers class="w-4 h-4" />
              </div>
              <div>
                <h3 class="text-base font-bold text-slate-800">
                  Penugasan Aplikasi: {{ selectedUserForApps?.name }}
                </h3>
                <p class="text-xs text-slate-400">
                  {{ selectedUserForApps?.email }} • Role: {{ selectedUserForApps?.role_name || selectedUserForApps?.role }}
                </p>
              </div>
            </div>
            <button
              type="button"
              @click="showAssignAppsModal = false"
              class="text-slate-400 hover:text-slate-600 p-1 rounded-lg cursor-pointer"
            >
              ✕
            </button>
          </div>

          <!-- Description & Search Toolbar -->
          <div class="pt-4 space-y-3">
            <p class="text-xs text-slate-500 leading-relaxed">
              Pilih aplikasi yang dapat diakses oleh pengguna ini dalam skema <strong>Assignment-Driven Scoping</strong>. Pengguna akan secara otomatis melihat proyek induk dan aplikasi yang ditugaskan.
            </p>

            <div class="flex items-center gap-2">
              <label class="flex h-9 flex-1 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/50 px-3 text-xs focus-within:border-[#0066b3] focus-within:bg-white">
                <Search class="h-3.5 w-3.5 text-slate-400" />
                <input
                  v-model="appSearchQuery"
                  type="search"
                  placeholder="Cari nama aplikasi atau proyek..."
                  class="w-full bg-transparent outline-none text-xs text-slate-800 placeholder:text-slate-400"
                />
              </label>

              <button
                type="button"
                @click="selectAllApps"
                class="px-2.5 py-1.5 rounded-lg border border-slate-200 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
              >
                Pilih Semua
              </button>
              <button
                type="button"
                @click="deselectAllApps"
                class="px-2.5 py-1.5 rounded-lg border border-slate-200 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
              >
                Kosongkan
              </button>
            </div>

            <div class="flex items-center justify-between text-[11px] text-slate-500 font-semibold px-1">
              <span>{{ userAssignedAppIds.length }} aplikasi dipilih dari total {{ allApplicationsList.length }} aplikasi</span>
            </div>
          </div>

          <!-- Error Alert -->
          <div v-if="assignAppsError" class="mt-2 p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
            {{ assignAppsError }}
          </div>

          <!-- Applications List Area -->
          <div class="my-3 flex-1 overflow-y-auto min-h-[220px] max-h-[360px] border border-slate-100 rounded-xl divide-y divide-slate-100">
            <div v-if="isLoadingUserApps" class="p-8 text-center text-xs text-slate-400">
              <Loader2 class="w-6 h-6 animate-spin text-[#0066b3] mx-auto mb-2" />
              <span>Memuat data aplikasi...</span>
            </div>

            <div v-else-if="!filteredAppsList.length" class="p-8 text-center text-xs text-slate-400">
              Tidak ada aplikasi yang sesuai dengan pencarian.
            </div>

            <div
              v-else
              v-for="app in filteredAppsList"
              :key="app.id"
              @click="toggleAppSelection(app.id)"
              class="flex items-center justify-between p-3 hover:bg-blue-50/40 cursor-pointer transition select-none"
              :class="{ 'bg-blue-50/20': userAssignedAppIds.includes(app.id) }"
            >
              <div class="flex items-center gap-3 min-w-0">
                <input
                  type="checkbox"
                  :checked="userAssignedAppIds.includes(app.id)"
                  @click.stop="toggleAppSelection(app.id)"
                  class="rounded text-[#0066b3] focus:ring-[#0066b3] h-4 w-4 border-slate-300 cursor-pointer"
                />
                <div class="min-w-0">
                  <div class="flex items-center gap-2">
                    <p class="text-xs font-bold text-slate-800 truncate">{{ app.application_name }}</p>
                    <span class="rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-semibold text-slate-600">
                      {{ app.application_type || 'WEB' }}
                    </span>
                  </div>
                  <p class="text-[11px] text-slate-400 truncate">
                    Proyek: <span class="text-slate-600 font-medium">{{ app.project_name || app.project?.project_name || '-' }}</span>
                  </p>
                </div>
              </div>

              <div class="shrink-0 flex items-center gap-2">
                <span
                  v-if="userAssignedAppIds.includes(app.id)"
                  class="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-[#0066b3]"
                >
                  Ditugaskan
                </span>
              </div>
            </div>
          </div>

          <!-- Modal Footer -->
          <div class="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              class="button button-secondary text-xs cursor-pointer"
              @click="showAssignAppsModal = false"
            >
              Batal
            </button>
            <button
              type="button"
              :disabled="isSavingUserApps"
              @click="handleSaveUserApps"
              class="button button-primary text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Loader2 v-if="isSavingUserApps" class="w-3.5 h-3.5 animate-spin" />
              <span>{{ isSavingUserApps ? 'Menyimpan Penugasan...' : 'Simpan Penugasan' }}</span>
            </button>
          </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- User Status Confirmation Modal -->
    <Teleport to="body">
      <Transition name="kms-modal">
        <div
          v-if="showStatusModal"
          class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
          @click.self="closeStatusModal"
        >
          <div class="kms-modal-panel w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-100">
          <div class="flex items-center gap-3 mb-3">
            <div
              class="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
              :class="statusTargetNext === 'INACTIVE' ? 'bg-red-50 text-red-600' : 'bg-emerald-50 text-emerald-600'"
            >
              <AlertTriangle v-if="statusTargetNext === 'INACTIVE'" class="w-5 h-5" />
              <CheckCircle2 v-else class="w-5 h-5" />
            </div>
            <div>
              <h3 class="font-bold text-slate-800 text-sm">
                {{ statusTargetNext === 'INACTIVE' ? 'Nonaktifkan Pengguna' : 'Aktifkan Pengguna' }}
              </h3>
              <p class="text-xs text-slate-500">
                {{
                  statusTargetNext === 'INACTIVE'
                    ? 'Pengguna tidak dapat mengakses sistem hingga diaktifkan kembali.'
                    : 'Pengguna akan kembali memiliki akses masuk ke sistem.'
                }}
              </p>
            </div>
          </div>

          <div
            v-if="statusModalError"
            class="mb-3 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs"
          >
            {{ statusModalError }}
          </div>

          <p class="text-xs text-slate-600 leading-relaxed mb-4">
            <template v-if="statusTargetNext === 'INACTIVE'">
              Apakah Anda yakin ingin menonaktifkan akun <strong>{{ statusTargetUser?.name }}</strong>
              <span v-if="statusTargetUser?.email" class="text-slate-500">({{ statusTargetUser.email }})</span>?
              Sesi aktif pengguna ini akan langsung dihentikan.
            </template>
            <template v-else>
              Apakah Anda yakin ingin mengaktifkan kembali akun <strong>{{ statusTargetUser?.name }}</strong>
              <span v-if="statusTargetUser?.email" class="text-slate-500">({{ statusTargetUser.email }})</span>?
            </template>
          </p>

          <div class="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              :disabled="isUpdatingStatus"
              class="button button-secondary text-xs cursor-pointer"
              @click="closeStatusModal"
            >
              Batal
            </button>
            <button
              type="button"
              :disabled="isUpdatingStatus"
              :class="statusTargetNext === 'INACTIVE' ? 'button button-danger text-xs font-semibold cursor-pointer' : 'button button-primary text-xs font-semibold cursor-pointer'"
              @click="confirmToggleUserStatus"
            >
              <RefreshCw v-if="isUpdatingStatus" class="w-3.5 h-3.5 animate-spin" />
              <span>
                {{
                  isUpdatingStatus
                    ? 'Memproses...'
                    : statusTargetNext === 'INACTIVE'
                      ? 'Ya, Nonaktifkan'
                      : 'Ya, Aktifkan'
                }}
              </span>
            </button>
          </div>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

