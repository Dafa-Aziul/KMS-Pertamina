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
} from 'lucide-vue-next'
import StatusBadge from '~/components/ui/StatusBadge.vue'
import EmptyState from '~/components/ui/EmptyState.vue'

const { fetchApi } = useApi()

import { useQuery, useQueryClient, keepPreviousData } from '@tanstack/vue-query'
import { queryKeys } from '~/constants/queryKeys'

const rolesOptions = ref<any[]>([])
const functionsOptions = ref<any[]>([])
const errorMessage = ref('')
const successMessage = ref('')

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

// Create User Modal
const showCreateModal = ref(false)
const isCreating = ref(false)
const newUser = ref({
  name: '',
  email: '',
  password: '',
  job_title: '',
  role_id: '',
  function_id: '',
})

// Edit User Modal
const showEditModal = ref(false)
const isUpdating = ref(false)
const editUser = ref({
  id: '',
  name: '',
  email: '',
  job_title: '',
  role_id: '',
  function_id: '',
})

const openEditUser = (u: any) => {
  editUser.value = {
    id: u.id,
    name: u.name || '',
    email: u.email || '',
    job_title: u.job_title || '',
    role_id: u.role_id || (rolesOptions.value.find(r => r.role_code === u.role)?.id || ''),
    function_id: u.function_id || (functionsOptions.value.find(f => f.name === u.division)?.id || ''),
  }
  showEditModal.value = true
}

const handleUpdateUser = async () => {
  if (!editUser.value.name || !editUser.value.email || !editUser.value.role_id) {
    alert('Mohon lengkapi field wajib.')
    return
  }

  isUpdating.value = true
  errorMessage.value = ''
  successMessage.value = ''

  try {
    const res = await fetchApi<any>(`/users/${editUser.value.id}`, {
      method: 'PUT',
      body: {
        name: editUser.value.name.trim(),
        email: editUser.value.email.trim(),
        job_title: editUser.value.job_title.trim() || undefined,
        role_id: editUser.value.role_id,
        function_id: editUser.value.function_id || null,
      },
    })
    successMessage.value = res.message || 'Data pengguna berhasil diperbarui.'
    showEditModal.value = false
    queryClient.invalidateQueries({ queryKey: queryKeys.admin.users({}) }); await loadUsers()
  } catch (err: any) {
    errorMessage.value = err.message || 'Gagal memperbarui pengguna.'
  } finally {
    isUpdating.value = false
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

const toggleUserStatus = async (user: any) => {
  const newStatus = user.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE'
  const actionText = newStatus === 'ACTIVE' ? 'mengaktifkan' : 'menonaktifkan'
  if (!confirm(`Apakah Anda yakin ingin ${actionText} akun ${user.name}?`)) return

  try {
    const res = await fetchApi<any>(`/users/${user.id}`, {
      method: 'PUT',
      body: { status: newStatus },
    })
    successMessage.value = res.message || `Status user ${user.name} berhasil diubah.`
    user.status = newStatus
    user.is_active = newStatus === 'ACTIVE'
  } catch (err: any) {
    alert(err.message || 'Gagal mengubah status pengguna.')
  }
}

const handleCreateUser = async () => {
  if (!newUser.value.name || !newUser.value.email || !newUser.value.password || !newUser.value.role_id) {
    alert('Mohon lengkapi seluruh field wajib.')
    return
  }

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
        function_id: newUser.value.function_id || undefined,
      },
    })
    successMessage.value = res.message || 'Pengguna baru berhasil ditambahkan.'
    showCreateModal.value = false
    newUser.value = { name: '', email: '', password: '', job_title: '', role_id: '', function_id: '' }
    await loadUsers()
  } catch (err: any) {
    errorMessage.value = err.message || 'Gagal membuat pengguna baru.'
  } finally {
    isCreating.value = false
  }
}

onMounted(() => {
  loadUsers()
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
          @click="showCreateModal = true"
          class="button button-primary text-xs shadow-sm"
        >
          <UserPlus class="h-3.5 w-3.5" />
          <span>Tambah Pengguna</span>
        </button>
      </div>
    </div>

    <!-- Alert Messages -->
    <div
      v-if="successMessage"
      class="mb-4 flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800"
    >
      <span>{{ successMessage }}</span>
      <button class="font-bold text-slate-400 hover:text-slate-600" @click="successMessage = ''">✕</button>
    </div>

    <div
      v-if="errorMessage"
      class="mb-4 flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800"
    >
      <span>{{ errorMessage }}</span>
      <button class="font-bold text-slate-400 hover:text-slate-600" @click="errorMessage = ''">✕</button>
    </div>

    <!-- Search & Filter Toolbar -->
    <div class="mb-5 flex flex-col sm:flex-row gap-3">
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
      class="overflow-hidden rounded-2xl border border-[#eaf1f6] bg-white shadow-[0_6px_22px_rgba(23,70,111,0.07)] transition-opacity duration-150"
      :class="{ 'opacity-60 pointer-events-none': isFetching }"
    >
      <div class="overflow-x-auto">
        <table class="w-full text-left text-sm text-slate-800">
          <thead>
            <tr class="border-b border-slate-200 bg-white text-sm font-semibold text-slate-900">
              <th class="px-5 py-3.5">Karyawan</th>
              <th class="px-5 py-3.5">Peran (Role)</th>
              <th class="px-5 py-3.5">Divisi / Function</th>
              <th class="px-5 py-3.5">Status Akun</th>
              <th class="px-5 py-3.5 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            <tr
              v-for="(u, idx) in usersList"
              :key="u.id"
              class="transition"
              :class="idx % 2 === 0 ? 'bg-slate-50/60 hover:bg-blue-50/40' : 'bg-white hover:bg-blue-50/40'"
            >
              <td class="px-5 py-3.5">
                <div class="flex items-center gap-3">
                  <div class="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-blue-50 font-bold text-sm text-[#0066b3] border border-blue-100 shadow-2xs">
                    {{ initials(u.name) }}
                  </div>
                  <div>
                    <p class="font-bold text-slate-900 text-sm leading-snug">{{ u.name }}</p>
                    <p class="text-xs text-slate-500 mt-0.5">{{ u.email }}</p>
                    <p v-if="u.job_title" class="text-xs text-slate-400 mt-0.5">{{ u.job_title }}</p>
                  </div>
                </div>
              </td>

              <td class="px-5 py-3.5">
                <span class="inline-flex items-center rounded-[30px] bg-blue-50 border border-blue-200/80 px-3 py-1 text-xs font-semibold text-[#0066b3]">
                  {{ u.role_name || u.role }}
                </span>
              </td>

              <td class="px-5 py-3.5 text-slate-700 text-sm font-medium">
                {{ u.division || '-' }}
              </td>

              <td class="px-5 py-3.5">
                <span
                  class="inline-flex items-center gap-1.5 rounded-[30px] border px-3 py-1 text-xs font-medium"
                  :class="u.status === 'ACTIVE' || u.is_active
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                    : 'border-red-300 bg-red-50 text-red-700'"
                >
                  <span class="h-1.5 w-1.5 rounded-full" :class="u.status === 'ACTIVE' || u.is_active ? 'bg-emerald-600' : 'bg-red-500'"></span>
                  <span>{{ u.status === 'ACTIVE' || u.is_active ? 'Aktif' : 'Dinonaktifkan' }}</span>
                </span>
              </td>

              <td class="px-5 py-3.5 text-right whitespace-nowrap">
                <div class="inline-flex items-center gap-2.5">
                  <button
                    @click="openEditUser(u)"
                    class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-[#0066b3] hover:text-[#0066b3] transition shadow-2xs"
                    title="Edit Profil & Scoping"
                  >
                    <Edit2 class="h-3.5 w-3.5" />
                    <span>Edit</span>
                  </button>
                  <button
                    @click="toggleUserStatus(u)"
                    class="text-xs font-semibold underline transition"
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
      <div
        v-if="showCreateModal"
        class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
        @click.self="showCreateModal = false"
      >
        <div class="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95">
          <h3 class="text-base font-bold text-slate-800">Tambah Pengguna Baru</h3>
          <p class="mt-1 text-xs text-slate-500">
            Pengguna baru akan otomatis berstatus AKTIF dan siap mengakses modul sesuai perannya.
          </p>

          <form @submit.prevent="handleCreateUser" class="mt-4 space-y-3">
            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Nama Lengkap</label>
              <input
                v-model="newUser.name"
                type="text"
                required
                placeholder="Nama Karyawan"
                class="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs outline-none focus:border-[#0066b3]"
              />
            </div>

            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Email Korporat</label>
              <input
                v-model="newUser.email"
                type="email"
                required
                placeholder="nama@kms.local"
                class="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs outline-none focus:border-[#0066b3]"
              />
            </div>

            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Kata Sandi Awal</label>
              <input
                v-model="newUser.password"
                type="password"
                required
                placeholder="Minimal 8 karakter"
                class="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs outline-none focus:border-[#0066b3]"
              />
            </div>

            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Jabatan / Job Title</label>
              <input
                v-model="newUser.job_title"
                type="text"
                placeholder="Contoh: Solution Architect"
                class="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs outline-none focus:border-[#0066b3]"
              />
            </div>

            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="block text-xs font-semibold text-slate-700 mb-1">Peran (Role)</label>
                <select
                  v-model="newUser.role_id"
                  required
                  class="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-[#0066b3]"
                >
                  <option value="" disabled>Pilih Role</option>
                  <option v-for="r in rolesOptions" :key="r.id" :value="r.id">{{ r.role_name }}</option>
                </select>
              </div>

              <div>
                <label class="block text-xs font-semibold text-slate-700 mb-1">Divisi (Function)</label>
                <select
                  v-model="newUser.function_id"
                  class="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-[#0066b3]"
                >
                  <option value="">Tanpa Divisi (Cross-Div)</option>
                  <option v-for="f in functionsOptions" :key="f.id" :value="f.id">{{ f.name }}</option>
                </select>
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
    </Teleport>

    <!-- Edit User Modal -->
    <Teleport to="body">
      <div
        v-if="showEditModal"
        class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
        @click.self="showEditModal = false"
      >
        <div class="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95">
          <h3 class="text-base font-bold text-slate-800">Edit Profil & Peran Pengguna</h3>
          <p class="mt-1 text-xs text-slate-500">
            Perbarui data identitas, jabatan, penugasan role, dan divisi scoping pengguna ini.
          </p>

          <form @submit.prevent="handleUpdateUser" class="mt-4 space-y-3">
            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Nama Lengkap</label>
              <input
                v-model="editUser.name"
                type="text"
                required
                placeholder="Nama Karyawan"
                class="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs outline-none focus:border-[#0066b3]"
              />
            </div>

            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Email Korporat</label>
              <input
                v-model="editUser.email"
                type="email"
                required
                placeholder="nama@kms.local"
                class="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs outline-none focus:border-[#0066b3]"
              />
            </div>

            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Jabatan / Job Title</label>
              <input
                v-model="editUser.job_title"
                type="text"
                placeholder="Contoh: Solution Architect"
                class="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs outline-none focus:border-[#0066b3]"
              />
            </div>

            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="block text-xs font-semibold text-slate-700 mb-1">Peran (Role)</label>
                <select
                  v-model="editUser.role_id"
                  required
                  class="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-[#0066b3]"
                >
                  <option value="" disabled>Pilih Role</option>
                  <option v-for="r in rolesOptions" :key="r.id" :value="r.id">{{ r.role_name }}</option>
                </select>
              </div>

              <div>
                <label class="block text-xs font-semibold text-slate-700 mb-1">Divisi (Function)</label>
                <select
                  v-model="editUser.function_id"
                  class="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-[#0066b3]"
                >
                  <option value="">Tanpa Divisi (Cross-Div)</option>
                  <option v-for="f in functionsOptions" :key="f.id" :value="f.id">{{ f.name }}</option>
                </select>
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
    </Teleport>
  </div>
</template>

