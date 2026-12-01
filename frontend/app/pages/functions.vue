<script setup lang="ts">
import {
  Building2,
  Plus,
  Search,
  CheckCircle2,
  XCircle,
  FolderKanban,
  Users,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Edit2,
  Trash2,
  Eye,
  X,
  ExternalLink,
  AlertTriangle,
  Calendar,
} from 'lucide-vue-next'
import { useQuery, useQueryClient, keepPreviousData } from '@tanstack/vue-query'
import { queryKeys } from '~/constants/queryKeys'
import { formatDate } from '~/utils/format'
import EmptyState from '~/components/ui/EmptyState.vue'
import { useFormValidation, validateMinMax } from '~/composables/useFormValidation'

const { fetchApi } = useApi()
const { isSuperAdmin, hasPermission } = useAuth()
const queryClient = useQueryClient()

// Search & Pagination State
const search = ref('')
const page = ref(1)
const limit = ref(10)
const toast = useToast()
const successMessage = ref('')
const errorMessage = ref('')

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

// Query Functions List
const {
  data: functionsQueryData,
  isLoading,
  isFetching,
  refetch: loadFunctions,
} = useQuery({
  queryKey: computed(() => queryKeys.admin.functions({
    page: page.value,
    limit: limit.value,
    search: search.value.trim() || undefined,
  })),
  queryFn: async () => {
    const res = await fetchApi<any[]>('/functions', {
      query: {
        page: page.value,
        limit: limit.value,
        search: search.value.trim() || undefined,
      },
    })
    return {
      items: res.data || [],
      meta: res.meta || null,
    }
  },
  placeholderData: keepPreviousData,
  staleTime: 1000 * 30,
})

const functions = computed(() => functionsQueryData.value?.items || [])
const meta = computed(() => functionsQueryData.value?.meta || null)

const { triggerAutoTour } = useProductTour()
let hasTriggeredAutoTour = false
watch(
  isLoading,
  (loading) => {
    if (!hasTriggeredAutoTour && !loading) {
      hasTriggeredAutoTour = true
      triggerAutoTour('functions')
    }
  },
  { immediate: true }
)

// Modal State: Create Function
const showCreateModal = ref(false)
const createForm = reactive({
  name: '',
  description: '',
})
const isCreating = ref(false)
const createError = ref('')

// Modal State: Edit Function
const showEditModal = ref(false)
const editingFunction = ref<any>(null)
const editForm = reactive({
  name: '',
  description: '',
})
const isUpdating = ref(false)
const editError = ref('')

// Modal State: Delete Confirmation
const showDeleteModal = ref(false)
const deletingFunction = ref<any>(null)
const isDeleting = ref(false)
const deleteError = ref('')

// Modal State: Detail & Projects Inspection
const showDetailModal = ref(false)
const inspectingFunction = ref<any>(null)
const isLoadingDetail = ref(false)

const {
  errors: createFieldErrors,
  setFieldError: setCreateFieldError,
  clearFieldError: clearCreateFieldError,
  clearErrors: clearCreateErrors,
  hasErrors: hasCreateErrors,
  applyServerValidationErrors: applyCreateServerErrors,
} = useFormValidation()

const {
  errors: editFieldErrors,
  setFieldError: setEditFieldError,
  clearFieldError: clearEditFieldError,
  clearErrors: clearEditErrors,
  hasErrors: hasEditErrors,
  applyServerValidationErrors: applyEditServerErrors,
} = useFormValidation()

// Open Create Modal
const openCreateModal = () => {
  createForm.name = ''
  createForm.description = ''
  createError.value = ''
  clearCreateErrors()
  showCreateModal.value = true
}

// Submit Create Function
const submitCreateFunction = async () => {
  clearCreateErrors()
  createError.value = ''

  const nameErr = validateMinMax(createForm.name, 'Nama divisi', 3, 100, true)
  if (nameErr) setCreateFieldError('name', nameErr)

  const descErr = validateMinMax(createForm.description, 'Deskripsi divisi', 0, 500, false)
  if (descErr) setCreateFieldError('description', descErr)

  if (hasCreateErrors.value) return

  isCreating.value = true
  try {
    const res = await fetchApi<any>('/functions', {
      method: 'POST',
      body: {
        name: createForm.name.trim(),
        description: createForm.description.trim() || null,
      },
    })
    successMessage.value = res.message || 'Divisi baru berhasil dibuat.'
    showCreateModal.value = false
    await queryClient.invalidateQueries({ queryKey: queryKeys.admin.functions() })
  } catch (err: any) {
    createError.value = applyCreateServerErrors(err)
  } finally {
    isCreating.value = false
  }
}

// Open Edit Modal
const openEditModal = (fn: any) => {
  editingFunction.value = fn
  editForm.name = fn.name
  editForm.description = fn.description || ''
  editError.value = ''
  clearEditErrors()
  showEditModal.value = true
}

// Submit Edit Function
const submitEditFunction = async () => {
  if (!editingFunction.value) return
  clearEditErrors()
  editError.value = ''

  const nameErr = validateMinMax(editForm.name, 'Nama divisi', 3, 100, true)
  if (nameErr) setEditFieldError('name', nameErr)

  const descErr = validateMinMax(editForm.description, 'Deskripsi divisi', 0, 500, false)
  if (descErr) setEditFieldError('description', descErr)

  if (hasEditErrors.value) return

  isUpdating.value = true
  try {
    const res = await fetchApi<any>(`/functions/${encodeURIComponent(editingFunction.value.id)}`, {
      method: 'PUT',
      body: {
        name: editForm.name.trim(),
        description: editForm.description.trim() || null,
      },
    })
    successMessage.value = res.message || 'Data divisi berhasil diperbarui.'
    showEditModal.value = false
    await queryClient.invalidateQueries({ queryKey: queryKeys.admin.functions() })
  } catch (err: any) {
    editError.value = applyEditServerErrors(err)
  } finally {
    isUpdating.value = false
  }
}

// Open Delete Confirmation Modal
const openDeleteModal = (fn: any) => {
  if (fn.projects_count > 0 || fn.users_count > 0) return
  deletingFunction.value = fn
  deleteError.value = ''
  showDeleteModal.value = true
}

// Confirm Delete Function
const confirmDeleteFunction = async () => {
  if (!deletingFunction.value) return
  deleteError.value = ''
  isDeleting.value = true
  try {
    const res = await fetchApi<any>(`/functions/${encodeURIComponent(deletingFunction.value.id)}`, {
      method: 'DELETE',
    })
    successMessage.value = res.message || 'Divisi berhasil dihapus.'
    showDeleteModal.value = false
    await queryClient.invalidateQueries({ queryKey: queryKeys.admin.functions() })
  } catch (err: any) {
    deleteError.value = err.message || 'Gagal menghapus divisi.'
  } finally {
    isDeleting.value = false
  }
}

// Open Detail & Inspect Projects
const openDetailModal = async (fn: any) => {
  showDetailModal.value = true
  isLoadingDetail.value = true
  inspectingFunction.value = {
    ...fn,
    projects: [],
  }
  try {
    const res = await fetchApi<any>(`/functions/${encodeURIComponent(fn.id)}`)
    if (res.success && res.data) {
      inspectingFunction.value = res.data
    }
  } catch (err: any) {
    errorMessage.value = err.message || 'Gagal memuat rincian divisi.'
  } finally {
    isLoadingDetail.value = false
  }
}

// Pagination Controls
const handlePageChange = (newPage: number) => {
  page.value = newPage
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

watch(search, () => {
  page.value = 1
})
</script>

<template>
  <div class="page pb-12">
    <!-- Page Heading -->
    <div class="page-heading">
      <div>
        <span class="kicker">ADMINISTRASI & ORGANISASI</span>
        <h1 class="page-title">Divisi & Fungsi</h1>
        <p>Manajemen struktur fungsi dan divisi kerja pengelompokan proyek pada KMS Pertamina.</p>
      </div>

      <div class="flex items-center gap-2">
        <button
          v-if="isSuperAdmin || hasPermission('FUNCTION_CREATE')"
          data-tour="functions-create-btn"
          @click="openCreateModal"
          class="button button-primary shadow-xs text-xs font-semibold"
        >
          <Plus class="h-3.5 w-3.5" />
          <span>Tambah Divisi</span>
        </button>

        <button
          type="button"
          @click="loadFunctions"
          :disabled="isLoading"
          class="button button-secondary h-9 w-9 !p-0 rounded-xl shadow-xs flex items-center justify-center cursor-pointer"
          title="Muat ulang data"
          aria-label="Muat ulang data"
        >
          <RefreshCw class="h-4 w-4" :class="{ 'animate-spin': isFetching }" />
        </button>
      </div>
    </div>

    <!-- Filters & Search Toolbar -->
    <div class="mb-5 flex flex-col sm:flex-row items-center justify-between gap-3">
      <div class="relative w-full sm:w-80">
        <Search class="absolute left-3.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
        <input
          v-model="search"
          type="text"
          placeholder="Cari nama atau deskripsi divisi..."
          class="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3.5 py-2 text-xs outline-none transition focus:border-[#0066b3] focus:ring-1 focus:ring-[#0066b3]"
        />
      </div>

      <div class="text-xs font-semibold text-slate-500 self-end sm:self-center">
        Total: <strong class="text-slate-800">{{ meta?.total_items ?? functions.length }}</strong> Divisi
      </div>
    </div>

    <!-- Functions Table Card -->
    <div data-tour="functions-table" class="rounded-2xl border border-[#eaf1f6] bg-white shadow-[0_6px_22px_rgba(23,70,111,0.07)] overflow-hidden">
      <!-- Loading Skeleton -->
      <div v-if="isLoading && !functions.length" class="p-6 space-y-4">
        <div v-for="i in 4" :key="i" class="h-12 bg-slate-100 animate-pulse rounded-xl"></div>
      </div>

      <!-- Empty State -->
      <div v-else-if="!functions.length" class="p-8">
        <EmptyState
          :icon="Building2"
          title="Tidak ada divisi ditemukan"
          :description="search ? 'Tidak ada divisi yang cocok dengan kata kunci pencarian Anda.' : 'Belum ada divisi yang terdaftar pada sistem KMS.'"
        />
      </div>

      <!-- Table Content -->
      <div v-else>
        <!-- Desktop & Tablet Table -->
        <div class="hidden md:block overflow-x-auto">
        <table class="w-full text-left border-collapse text-xs">
          <thead>
            <tr class="border-b border-slate-100 bg-slate-50/70 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              <th class="py-3 px-4">Nama Divisi / Fungsi</th>
              <th class="py-3 px-3 text-center whitespace-nowrap">Proyek Dinaungi</th>
              <th class="py-3 px-3 text-center whitespace-nowrap">Pengguna Terdaftar</th>
              <th class="py-3 px-3 hidden lg:table-cell whitespace-nowrap">Tanggal Dibuat</th>
              <th class="py-3 px-4 text-right sticky right-0 z-10 bg-slate-50 border-l border-slate-100">Aksi</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            <tr
              v-for="fn in functions"
              :key="fn.id"
              class="hover:bg-slate-50/80 transition bg-white"
            >
              <!-- Name & Description -->
              <td class="py-3 px-4">
                <div class="flex items-center gap-3 min-w-0">
                  <div class="w-8 h-8 rounded-lg bg-blue-50 text-[#0066b3] flex items-center justify-center font-bold text-xs shrink-0">
                    <Building2 class="w-4 h-4" />
                  </div>
                  <div class="min-w-0">
                    <p class="font-bold text-slate-800 text-xs truncate">{{ fn.name }}</p>
                    <p class="text-[11px] text-slate-400 truncate max-w-[220px] xl:max-w-xs mt-0.5">
                      {{ fn.description || 'Tidak ada deskripsi.' }}
                    </p>
                  </div>
                </div>
              </td>

              <!-- Projects Count Badge -->
              <td class="py-3 px-3 text-center whitespace-nowrap">
                <span
                  class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold"
                  :class="fn.projects_count > 0 ? 'bg-blue-50 text-[#0066b3] border border-blue-100' : 'bg-slate-100 text-slate-400'"
                >
                  <FolderKanban class="w-3 h-3" />
                  <span>{{ fn.projects_count ?? 0 }} Proyek</span>
                </span>
              </td>

              <!-- Users Count Badge -->
              <td class="py-3 px-3 text-center whitespace-nowrap">
                <span
                  class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold"
                  :class="fn.users_count > 0 ? 'bg-emerald-50 text-emerald-700 border border-emerald-100' : 'bg-slate-100 text-slate-400'"
                >
                  <Users class="w-3 h-3" />
                  <span>{{ fn.users_count ?? 0 }} Pengguna</span>
                </span>
              </td>

              <!-- Created At -->
              <td class="py-3 px-3 text-slate-500 whitespace-nowrap font-mono text-[11px] hidden lg:table-cell">
                {{ formatDate(fn.created_at) }}
              </td>

              <!-- Actions (Sticky Right) -->
              <td class="py-3 px-4 text-right whitespace-nowrap sticky right-0 z-10 bg-white border-l border-slate-100 shadow-[-4px_0_8px_-4px_rgba(0,0,0,0.05)]">
                <div class="flex items-center justify-end gap-1.5">
                  <!-- Detail Button -->
                  <button
                    @click="openDetailModal(fn)"
                    class="p-1.5 rounded-lg text-slate-500 hover:text-[#0066b3] hover:bg-blue-50 transition cursor-pointer"
                    title="Periksa Rincian & Daftar Proyek"
                    aria-label="Periksa Rincian Divisi"
                  >
                    <Eye class="w-3.5 h-3.5" />
                  </button>

                  <!-- Edit Button -->
                  <button
                    v-if="isSuperAdmin || hasPermission('FUNCTION_UPDATE')"
                    @click="openEditModal(fn)"
                    class="p-1.5 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-amber-50 transition cursor-pointer"
                    title="Ubah Data Divisi"
                    aria-label="Ubah Data Divisi"
                  >
                    <Edit2 class="w-3.5 h-3.5" />
                  </button>

                  <!-- Delete Button (Guarded & Disabled if has dependencies) -->
                  <button
                    v-if="isSuperAdmin || hasPermission('FUNCTION_DELETE')"
                    @click="openDeleteModal(fn)"
                    :disabled="fn.projects_count > 0 || fn.users_count > 0"
                    class="p-1.5 rounded-lg transition"
                    :class="fn.projects_count > 0 || fn.users_count > 0
                      ? 'text-slate-300 cursor-not-allowed opacity-50'
                      : 'text-slate-500 hover:text-red-600 hover:bg-red-50'"
                    :title="fn.projects_count > 0 || fn.users_count > 0
                      ? `Divisi '${fn.name}' tidak dapat dihapus karena masih menaungi ${fn.projects_count} proyek dan ${fn.users_count} pengguna.`
                      : 'Hapus Divisi'"
                  >
                    <Trash2 class="w-3.5 h-3.5" />
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
        </div>

        <!-- Mobile Card Layout (< 768px) -->
        <div class="md:hidden divide-y divide-slate-100">
          <div v-for="fn in functions" :key="`mob-${fn.id}`" class="p-4 space-y-2.5">
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0">
                <p class="font-bold text-slate-800 text-sm truncate">{{ fn.name }}</p>
                <p class="text-xs text-slate-400 line-clamp-2 mt-0.5">{{ fn.description || 'Tidak ada deskripsi.' }}</p>
              </div>
            </div>
            <div class="flex items-center justify-between pt-1">
              <div class="flex items-center gap-2 text-[11px] font-semibold">
                <span class="px-2 py-0.5 rounded-full bg-blue-50 text-[#0066b3]">{{ fn.projects_count ?? 0 }} Proyek</span>
                <span class="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">{{ fn.users_count ?? 0 }} Pengguna</span>
              </div>
              <div class="flex items-center gap-1">
                <button @click="openDetailModal(fn)" class="p-2 rounded-lg text-slate-500 hover:bg-blue-50 cursor-pointer" title="Detail">
                  <Eye class="w-4 h-4" />
                </button>
                <button v-if="isSuperAdmin || hasPermission('FUNCTION_UPDATE')" @click="openEditModal(fn)" class="p-2 rounded-lg text-slate-500 hover:bg-amber-50 cursor-pointer" title="Ubah">
                  <Edit2 class="w-4 h-4" />
                </button>
                <button v-if="isSuperAdmin || hasPermission('FUNCTION_DELETE')" @click="openDeleteModal(fn)" :disabled="fn.projects_count > 0 || fn.users_count > 0" class="p-2 rounded-lg text-slate-500 disabled:opacity-40 cursor-pointer" title="Hapus">
                  <Trash2 class="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Pagination Footer -->
      <div
        v-if="meta && meta.total_pages > 1"
        class="p-4 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500"
      >
        <span>
          Menampilkan halaman <strong>{{ meta.page }}</strong> dari <strong>{{ meta.total_pages }}</strong> (Total {{ meta.total_items }} divisi)
        </span>

        <div class="flex items-center gap-2">
          <button
            @click="handlePageChange(page - 1)"
            :disabled="!meta.has_prev"
            class="button button-secondary text-xs px-3 py-1.5"
            :class="{ 'opacity-50 cursor-not-allowed': !meta.has_prev }"
          >
            <ChevronLeft class="w-3.5 h-3.5" />
            <span>Sebelumnya</span>
          </button>

          <button
            @click="handlePageChange(page + 1)"
            :disabled="!meta.has_next"
            class="button button-secondary text-xs px-3 py-1.5"
            :class="{ 'opacity-50 cursor-not-allowed': !meta.has_next }"
          >
            <span>Selanjutnya</span>
            <ChevronRight class="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>

    <!-- ============================================================= -->
    <!-- MODAL: TAMBAH DIVISI BARU                                    -->
    <!-- ============================================================= -->
    <Transition name="kms-modal">
      <div
        v-if="showCreateModal"
        class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
        @click.self="showCreateModal = false"
      >
        <div class="kms-modal-panel w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-100">
        <div class="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
          <div class="flex items-center gap-2">
            <div class="w-7 h-7 rounded-lg bg-blue-50 text-[#0066b3] flex items-center justify-center">
              <Building2 class="w-4 h-4" />
            </div>
            <h3 class="font-bold text-slate-800 text-sm">Tambah Divisi Baru</h3>
          </div>
          <button
            @click="showCreateModal = false"
            class="text-slate-400 hover:text-slate-600 transition"
          >
            <X class="w-4 h-4" />
          </button>
        </div>

        <div
          v-if="createError"
          class="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs"
        >
          {{ createError }}
        </div>

        <form novalidate @submit.prevent="submitCreateFunction" class="space-y-4">
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">
              Nama Divisi / Fungsi <span class="text-red-500">*</span>
            </label>
            <input
              v-model="createForm.name"
              type="text"
              placeholder="Contoh: IT Digital Development"
              @input="clearCreateFieldError('name')"
              class="w-full rounded-xl border px-3.5 py-2 text-xs outline-none focus:ring-1"
              :class="createFieldErrors.name ? 'border-red-400 focus:border-red-500 focus:ring-red-500' : 'border-slate-200 focus:border-[#0066b3] focus:ring-[#0066b3]'"
            />
            <p v-if="createFieldErrors.name" class="mt-1 text-[11px] font-medium text-red-600">
              {{ createFieldErrors.name }}
            </p>
          </div>

          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">
              Deskripsi Divisi
            </label>
            <textarea
              v-model="createForm.description"
              rows="3"
              placeholder="Jelaskan peran atau ruang lingkup kerja divisi ini..."
              @input="clearCreateFieldError('description')"
              class="w-full rounded-xl border px-3.5 py-2 text-xs outline-none focus:ring-1"
              :class="createFieldErrors.description ? 'border-red-400 focus:border-red-500 focus:ring-red-500' : 'border-slate-200 focus:border-[#0066b3] focus:ring-[#0066b3]'"
            ></textarea>
            <p v-if="createFieldErrors.description" class="mt-1 text-[11px] font-medium text-red-600">
              {{ createFieldErrors.description }}
            </p>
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
              class="button button-primary text-xs font-semibold"
            >
              <RefreshCw v-if="isCreating" class="w-3.5 h-3.5 animate-spin" />
              <span>{{ isCreating ? 'Menyimpan...' : 'Simpan Divisi' }}</span>
            </button>
          </div>
        </form>
        </div>
      </div>
    </Transition>

    <!-- ============================================================= -->
    <!-- MODAL: EDIT DIVISI                                           -->
    <!-- ============================================================= -->
    <Transition name="kms-modal">
      <div
        v-if="showEditModal"
        class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
        @click.self="showEditModal = false"
      >
        <div class="kms-modal-panel w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-100">
        <div class="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
          <div class="flex items-center gap-2">
            <div class="w-7 h-7 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
              <Edit2 class="w-4 h-4" />
            </div>
            <h3 class="font-bold text-slate-800 text-sm">Ubah Data Divisi</h3>
          </div>
          <button
            @click="showEditModal = false"
            class="text-slate-400 hover:text-slate-600 transition"
          >
            <X class="w-4 h-4" />
          </button>
        </div>

        <div
          v-if="editError"
          class="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs"
        >
          {{ editError }}
        </div>

        <form novalidate @submit.prevent="submitEditFunction" class="space-y-4">
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">
              Nama Divisi / Fungsi <span class="text-red-500">*</span>
            </label>
            <input
              v-model="editForm.name"
              type="text"
              @input="clearEditFieldError('name')"
              class="w-full rounded-xl border px-3.5 py-2 text-xs outline-none focus:ring-1"
              :class="editFieldErrors.name ? 'border-red-400 focus:border-red-500 focus:ring-red-500' : 'border-slate-200 focus:border-[#0066b3] focus:ring-[#0066b3]'"
            />
            <p v-if="editFieldErrors.name" class="mt-1 text-[11px] font-medium text-red-600">
              {{ editFieldErrors.name }}
            </p>
          </div>

          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">
              Deskripsi Divisi
            </label>
            <textarea
              v-model="editForm.description"
              rows="3"
              @input="clearEditFieldError('description')"
              class="w-full rounded-xl border px-3.5 py-2 text-xs outline-none focus:ring-1"
              :class="editFieldErrors.description ? 'border-red-400 focus:border-red-500 focus:ring-red-500' : 'border-slate-200 focus:border-[#0066b3] focus:ring-[#0066b3]'"
            ></textarea>
            <p v-if="editFieldErrors.description" class="mt-1 text-[11px] font-medium text-red-600">
              {{ editFieldErrors.description }}
            </p>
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
              class="button button-primary text-xs font-semibold"
            >
              <RefreshCw v-if="isUpdating" class="w-3.5 h-3.5 animate-spin" />
              <span>{{ isUpdating ? 'Memperbarui...' : 'Simpan Perubahan' }}</span>
            </button>
          </div>
        </form>
        </div>
      </div>
    </Transition>

    <!-- ============================================================= -->
    <!-- MODAL: KONFIRMASI HAPUS DIVISI                               -->
    <!-- ============================================================= -->
    <Transition name="kms-modal">
      <div
        v-if="showDeleteModal"
        class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
        @click.self="showDeleteModal = false"
      >
        <div class="kms-modal-panel w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-100">
        <div class="flex items-center gap-3 mb-3">
          <div class="w-10 h-10 rounded-xl bg-red-50 text-red-600 flex items-center justify-center shrink-0">
            <AlertTriangle class="w-5 h-5" />
          </div>
          <div>
            <h3 class="font-bold text-slate-800 text-sm">Hapus Divisi</h3>
            <p class="text-xs text-slate-500">Tindakan ini bersifat permanen.</p>
          </div>
        </div>

        <div
          v-if="deleteError"
          class="mb-3 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs"
        >
          {{ deleteError }}
        </div>

        <p class="text-xs text-slate-600 leading-relaxed mb-4">
          Apakah Anda yakin ingin menghapus divisi <strong>{{ deletingFunction?.name }}</strong>? Pastikan divisi ini tidak lagi memiliki relasi aktif pada sistem.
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
            :disabled="isDeleting"
            @click="confirmDeleteFunction"
            class="button button-danger text-xs font-semibold"
          >
            <RefreshCw v-if="isDeleting" class="w-3.5 h-3.5 animate-spin" />
            <span>{{ isDeleting ? 'Menghapus...' : 'Ya, Hapus Divisi' }}</span>
          </button>
        </div>
        </div>
      </div>
    </Transition>

    <!-- ============================================================= -->
    <!-- MODAL: DETAIL & DAFTAR PROYEK                                -->
    <!-- ============================================================= -->
    <Transition name="kms-modal">
      <div
        v-if="showDetailModal"
        class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
        @click.self="showDetailModal = false"
      >
        <div class="kms-modal-panel w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl border border-slate-100 max-h-[85vh] flex flex-col">
        <!-- Detail Header -->
        <div class="flex items-start justify-between pb-4 border-b border-slate-100 shrink-0">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-xl bg-blue-50 text-[#0066b3] flex items-center justify-center font-bold text-sm shrink-0">
              <Building2 class="w-5 h-5" />
            </div>
            <div>
              <h3 class="font-bold text-slate-900 text-base leading-tight">{{ inspectingFunction?.name }}</h3>
              <p class="text-xs text-slate-500 mt-0.5">
                {{ inspectingFunction?.description || 'Tidak ada keterangan tambahan.' }}
              </p>
            </div>
          </div>
          <button
            @click="showDetailModal = false"
            class="text-slate-400 hover:text-slate-600 transition"
          >
            <X class="w-5 h-5" />
          </button>
        </div>

        <!-- Metric Badges -->
        <div class="grid grid-cols-2 gap-3 py-4 border-b border-slate-100 shrink-0">
          <div class="p-3 rounded-xl bg-blue-50/50 border border-blue-100 flex items-center gap-3">
            <FolderKanban class="w-5 h-5 text-[#0066b3]" />
            <div>
              <p class="text-[10px] font-bold uppercase text-slate-500 tracking-wider">Proyek Dinaungi</p>
              <p class="text-base font-bold text-slate-800">
                {{ inspectingFunction?.projects?.length ?? inspectingFunction?.projects_count ?? 0 }}
              </p>
            </div>
          </div>

          <div class="p-3 rounded-xl bg-emerald-50/50 border border-emerald-100 flex items-center gap-3">
            <Users class="w-5 h-5 text-emerald-600" />
            <div>
              <p class="text-[10px] font-bold uppercase text-slate-500 tracking-wider">Pengguna Terdaftar</p>
              <p class="text-base font-bold text-slate-800">{{ inspectingFunction?.users_count ?? 0 }}</p>
            </div>
          </div>
        </div>

        <!-- Projects List (Scrollable Area) -->
        <div class="flex-1 overflow-y-auto py-4 space-y-3">
          <h4 class="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
            Daftar Proyek di Bawah Divisi Ini
          </h4>

          <div v-if="isLoadingDetail" class="space-y-2 py-4">
            <div v-for="i in 3" :key="i" class="h-14 bg-slate-100 animate-pulse rounded-xl"></div>
          </div>

          <div
            v-else-if="!inspectingFunction?.projects || inspectingFunction.projects.length === 0"
            class="py-8 text-center text-slate-400"
          >
            <FolderKanban class="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p class="text-xs font-semibold text-slate-600">Belum ada proyek yang dinaungi</p>
            <p class="text-[11px] text-slate-400 mt-0.5">Seluruh proyek baru dapat diasosiasikan dengan divisi ini.</p>
          </div>

          <div
            v-else
            v-for="proj in inspectingFunction.projects"
            :key="proj.id"
            class="p-3.5 rounded-xl border border-slate-200/80 hover:border-blue-200 hover:bg-slate-50/60 transition flex items-center justify-between gap-3 group"
          >
            <div class="min-w-0">
              <h5 class="text-xs font-bold text-slate-800 group-hover:text-[#0066b3] transition truncate">
                {{ proj.project_name }}
              </h5>
              <p class="text-[11px] text-slate-500 line-clamp-1 mt-0.5">
                {{ proj.description || 'Tidak ada deskripsi proyek.' }}
              </p>
              <span class="text-[10px] font-mono text-slate-400 block mt-1">
                Dibuat: {{ formatDate(proj.created_at) }}
              </span>
            </div>

            <NuxtLink
              :to="`/projects/${encodeURIComponent(proj.id)}`"
              class="button button-secondary text-xs shrink-0 flex items-center gap-1.5"
              title="Buka Halaman Proyek"
            >
              <span>Buka Proyek</span>
              <ExternalLink class="w-3 h-3 text-[#0066b3]" />
            </NuxtLink>
          </div>
        </div>

        <!-- Detail Footer -->
        <div class="pt-3 border-t border-slate-100 flex justify-end shrink-0">
          <button
            type="button"
            class="button button-secondary text-xs"
            @click="showDetailModal = false"
          >
            Tutup
          </button>
        </div>
        </div>
      </div>
    </Transition>
  </div>
</template>
