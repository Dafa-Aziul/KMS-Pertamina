<script setup lang="ts">
import {
  Layers,
  ArrowUpRight,
  ShieldAlert,
  Plus,
  X,
  Loader2,
  Pencil,
  Trash2,
} from 'lucide-vue-next'
import EmptyState from '~/components/ui/EmptyState.vue'
import StatusBadge from '~/components/ui/StatusBadge.vue'
import ImageUpload from '~/components/ui/ImageUpload.vue'
import ConfirmModal from '~/components/ui/ConfirmModal.vue'
import { assetUrl } from '~/composables/useApi'
import {
  useFormValidation,
  validateRequired,
  validateMinMax,
  validateFile,
  ALLOWED_IMAGE_MIMES,
  MAX_IMAGE_SIZE_MB,
} from '~/composables/useFormValidation'

const route = useRoute()
const { fetchApi } = useApi()
const { isSuperAdmin, hasPermission, user } = useAuth()
const { setProjectBreadcrumb } = useBreadcrumbs()
const toast = useToast()

const project = ref<any>(null)
const isLoading = ref(true)
const error = ref<{ status: number; message: string } | null>(null)

watch(
  () => project.value,
  (val) => {
    if (val?.project_name) {
      setProjectBreadcrumb(val.project_name, val.id)
    }
  },
  { immediate: true }
)

// Permissions
const canCreateApp = computed(() => isSuperAdmin.value || hasPermission('APPLICATION_CREATE'))
const canDeleteApp = computed(() => isSuperAdmin.value || hasPermission('APPLICATION_DELETE'))
const canEditProject = computed(() => isSuperAdmin.value || hasPermission('PROJECT_UPDATE'))
const canEditFunction = computed(() => isSuperAdmin.value || user.value?.role === 'ROLE_VP')
const canDeleteProject = computed(() => isSuperAdmin.value || hasPermission('PROJECT_DELETE'))

const { useAutoTourOnReady } = useProductTour()
useAutoTourOnReady('project-detail', () => !isLoading.value && Boolean(project.value))

const userOptions = ref<any[]>([])

// Create App Modal State
const isCreateAppOpen = ref(false)
const isSubmittingApp = ref(false)
const appFormError = ref('')
const appIconFile = ref<File | null>(null)
const appForm = reactive({
  application_name: '',
  application_type: 'WEB_APPLICATION',
  pic_id: '',
  approval_tier_target: 'PIC_PROJECT',
  development_status: 'DEVELOPMENT',
  description: '',
})

// Edit Project Modal State
const isEditProjectOpen = ref(false)

// Delete Project Modal State
const isDeleteProjectOpen = ref(false)
const isDeletingProject = ref(false)
const deleteProjectError = ref('')


const stakeholders = computed(() => {
  if (!project.value) return []
  return [
    { label: 'PIC Project', person: project.value.pic_project },
    { label: 'Manager', person: project.value.manager },
    { label: 'Vice President', person: project.value.vp },
  ]
})

const loadUserOptions = async () => {
  if (userOptions.value.length) return
  try {
    const res = await fetchApi<any>('/users/options')
    userOptions.value = res.data || []
  } catch {
    userOptions.value = []
  }
}

const loadProject = async () => {
  isLoading.value = true
  error.value = null
  try {
    const res = await fetchApi<any>(`/projects/${route.params.id}`)
    project.value = res.data
  } catch (err: any) {
    if (err?.status === 403 || err?.status === 404) {
      showError({
        statusCode: err.status,
        statusMessage: err.status === 403 ? 'Akses Ditolak' : 'Proyek Tidak Ditemukan',
        message: err.message,
      })
      return
    }
    error.value = { status: err.status, message: err.message }
  } finally {
    isLoading.value = false
  }
}

// -------------------------------------------------------------------
// CRUD: EDIT PROJECT
// -------------------------------------------------------------------
const createAppValidation = useFormValidation()

const openEditProjectModal = async () => {
  await loadUserOptions()
  isEditProjectOpen.value = true
}

const handleProjectSaved = async (payload: { mode: 'create' | 'edit'; projectName: string }) => {
  toast.success('Proyek Berhasil Diperbarui', `Informasi proyek "${payload.projectName}" telah disimpan.`)
  await loadProject()
}

// -------------------------------------------------------------------
// CRUD: DELETE PROJECT
// -------------------------------------------------------------------
const openDeleteProjectModal = () => {
  deleteProjectError.value = ''
  isDeleteProjectOpen.value = true
}

const handleDeleteProject = async () => {
  deleteProjectError.value = ''
  isDeletingProject.value = true
  try {
    const pName = project.value?.project_name || 'Proyek'
    await fetchApi<any>(`/projects/${route.params.id}`, {
      method: 'DELETE',
    })
    isDeleteProjectOpen.value = false
    toast.success('Proyek Berhasil Dihapus', `Proyek "${pName}" telah berhasil dihapus dari sistem.`)
    await navigateTo('/projects')
  } catch (err: any) {
    deleteProjectError.value = err.message || 'Gagal menghapus proyek. Pastikan tidak ada aplikasi yang aktif di dalamnya.'
    toast.error('Gagal Menghapus Proyek', deleteProjectError.value)
  } finally {
    isDeletingProject.value = false
  }
}

// -------------------------------------------------------------------
// CRUD: CREATE APP
// -------------------------------------------------------------------
const openCreateAppModal = async () => {
  await loadUserOptions()
  appIconFile.value = null
  appForm.application_name = ''
  appForm.application_type = 'WEB_APPLICATION'
  appForm.pic_id = user.value?.id || userOptions.value[0]?.id || ''
  appForm.approval_tier_target = 'PIC_PROJECT'
  appForm.development_status = 'DEVELOPMENT'
  appForm.description = ''
  appFormError.value = ''
  createAppValidation.clearErrors()
  isCreateAppOpen.value = true
}

const handleCreateApp = async () => {
  appFormError.value = ''
  createAppValidation.clearErrors()

  const nameErr = validateMinMax(appForm.application_name, 'Nama aplikasi', 3, 150, true)
  if (nameErr) createAppValidation.setFieldError('application_name', nameErr)

  const typeErr = validateRequired(appForm.application_type, 'Tipe aplikasi')
  if (typeErr) createAppValidation.setFieldError('application_type', typeErr)

  const picErr = validateRequired(appForm.pic_id, 'PIC Utama')
  if (picErr) createAppValidation.setFieldError('pic_id', picErr)

  const tierErr = validateRequired(appForm.approval_tier_target, 'Target Approval Tier')
  if (tierErr) createAppValidation.setFieldError('approval_tier_target', tierErr)

  const statusErr = validateRequired(appForm.development_status, 'Status Pengembangan')
  if (statusErr) createAppValidation.setFieldError('development_status', statusErr)

  const iconErr = validateFile(appIconFile.value, {
    required: false,
    allowedTypes: ALLOWED_IMAGE_MIMES,
    maxSizeMb: MAX_IMAGE_SIZE_MB,
    label: 'Ikon aplikasi',
  })
  if (iconErr) createAppValidation.setFieldError('icon', iconErr)

  if (createAppValidation.hasErrors.value) {
    return
  }

  isSubmittingApp.value = true
  try {
    const formData = new FormData()
    formData.append('project_id', route.params.id as string)
    formData.append('application_name', appForm.application_name.trim())
    formData.append('application_type', appForm.application_type)
    formData.append('pic_id', appForm.pic_id)
    formData.append('approval_tier_target', appForm.approval_tier_target)
    formData.append('development_status', appForm.development_status)
    if (appForm.description?.trim()) {
      formData.append('description', appForm.description.trim())
    }
    if (appIconFile.value) {
      formData.append('icon', appIconFile.value)
    }

    await fetchApi<any>('/applications', {
      method: 'POST',
      body: formData,
    })

    toast.success('Aplikasi Berhasil Dibuat', `Aplikasi "${appForm.application_name}" telah ditambahkan ke proyek ini.`)
    isCreateAppOpen.value = false
    await loadProject()
  } catch (err: any) {
    appFormError.value = createAppValidation.applyServerValidationErrors(err) || 'Gagal menambahkan aplikasi.'
    toast.error('Gagal Menambahkan Aplikasi', appFormError.value)
  } finally {
    isSubmittingApp.value = false
  }
}

// -------------------------------------------------------------------
// CRUD: DELETE APP
// -------------------------------------------------------------------
const appToDelete = ref<{ id: string; name: string } | null>(null)
const isDeletingApp = ref(false)
const deleteAppError = ref('')

const openDeleteAppModal = (appId: string, appName: string) => {
  appToDelete.value = { id: appId, name: appName }
  deleteAppError.value = ''
}

const confirmDeleteApp = async () => {
  if (!appToDelete.value || isDeletingApp.value) return
  isDeletingApp.value = true
  deleteAppError.value = ''
  const target = appToDelete.value
  try {
    await fetchApi<any>(`/applications/${target.id}`, {
      method: 'DELETE',
    })
    toast.success('Aplikasi Dihapus', `Aplikasi "${target.name}" berhasil dihapus.`)
    appToDelete.value = null
    await loadProject()
  } catch (err: any) {
    deleteAppError.value = err.message || 'Aplikasi tidak dapat dihapus.'
  } finally {
    isDeletingApp.value = false
  }
}

// -------------------------------------------------------------------
// CRUD: ADD & REMOVE MEMBERS
// -------------------------------------------------------------------


watch(
  () => route.params.id,
  (newId, oldId) => {
    if (newId && newId !== oldId) {
      loadProject()
    }
  }
)

onMounted(loadProject)
</script>

<template>
  <div class="page pb-12">
    <!-- Slim top loading indicator during background refresh -->
    <div v-if="isLoading" class="h-1 w-full bg-blue-100/70 overflow-hidden relative rounded-full mb-4">
      <div class="h-full bg-[#0066b3] rounded-full animate-indeterminate"></div>
    </div>

    <!-- Loading State (Initial Load Only) -->
    <div v-if="isLoading && !project" class="space-y-4">
      <div class="h-32 animate-pulse rounded-2xl bg-white"></div>
      <div class="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_300px]">
        <div class="h-72 animate-pulse rounded-2xl bg-white"></div>
        <div class="h-72 animate-pulse rounded-2xl bg-white"></div>
      </div>
    </div>

    <!-- Error State -->
    <div v-else-if="error" class="rounded-2xl border border-[#eaf1f6] bg-white shadow-[0_6px_22px_rgba(23,70,111,0.07)]">
      <EmptyState
        :icon="ShieldAlert"
        :title="error.status === 403 ? 'Anda tidak punya akses ke proyek ini' : error.status === 404 ? 'Proyek tidak ditemukan' : 'Gagal memuat proyek'"
        :description="error.message"
      >
        <button class="button button-secondary" @click="loadProject">Coba lagi</button>
      </EmptyState>
    </div>

    <template v-else-if="project">
      <!-- PROJECT HERO BANNER (16:5 / 21:6 Proportional Large Banner) -->
      <div
        class="relative w-full aspect-[16/5] max-h-[320px] rounded-2xl overflow-hidden border border-[#eaf1f6] bg-slate-900 shadow-[0_6px_22px_rgba(23,70,111,0.07)] mb-5 group"
        style="aspect-ratio: 16 / 5;"
      >
        <img
          v-if="project.image_url"
          :src="assetUrl(project.image_url)!"
          :alt="project.project_name"
          class="w-full h-full object-cover object-center transition duration-500 group-hover:scale-[1.01]"
          loading="eager"
        />
        <div
          v-else
          class="w-full h-full flex items-center justify-between px-6 sm:px-8 bg-[#072b5e] text-white"
        >
          <div class="flex items-center gap-4">
            <div class="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-white/15 backdrop-blur-xs border border-white/20 grid place-items-center font-bold text-base sm:text-lg text-white shrink-0">
              {{ initials(project.project_name) }}
            </div>
            <div class="min-w-0">
              <span class="text-[10px] sm:text-[11px] uppercase font-bold tracking-widest text-blue-200 block">KMS Project Repository</span>
              <h2 class="text-base sm:text-xl font-bold text-white tracking-tight truncate">{{ project.project_name }}</h2>
            </div>
          </div>
        </div>

        <div class="absolute top-3.5 right-3.5 sm:top-4 sm:right-4 flex items-center gap-2">
          <span class="px-3 py-1 rounded-full text-[11px] sm:text-xs font-bold bg-white/95 text-slate-800 shadow-md backdrop-blur-xs">
            {{ project.division || 'Pertamina' }}
          </span>
        </div>
      </div>

      <!-- Project Header Card with Info & Actions (PREMCO Scale) -->
      <div class="mb-5 flex flex-col gap-5 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs sm:flex-row sm:items-center">
        <div class="min-w-0 flex-1">
          <span class="kicker">{{ project.division || 'PROYEK' }}</span>
          <h1 class="text-2xl font-bold tracking-tight text-slate-900">{{ project.project_name }}</h1>
          <p class="mt-1.5 text-sm text-slate-500 leading-relaxed">{{ project.description || 'Belum ada deskripsi proyek.' }}</p>
        </div>

        <!-- Project Actions & Metrics -->
        <div class="flex flex-wrap sm:flex-nowrap items-center gap-3">
          <div class="flex gap-2 text-center">
            <div class="rounded-xl bg-slate-50 border border-slate-200/60 px-4 py-2">
              <p class="text-xl font-bold text-slate-900">{{ project.applications_count ?? project.applications?.length ?? 0 }}</p>
              <p class="text-xs text-slate-500 font-medium">Aplikasi</p>
            </div>
          </div>

          <!-- Edit & Delete Project Buttons -->
          <div class="flex items-center gap-2 border-l border-slate-200 pl-3">
            <button
              v-if="canEditProject"
              @click="openEditProjectModal"
              class="h-9 px-3.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 flex items-center gap-1.5 transition shadow-2xs"
              title="Edit Data Proyek"
            >
              <Pencil class="w-3.5 h-3.5 text-slate-500" />
              <span class="hidden md:inline">Edit</span>
            </button>
            <button
              v-if="canDeleteProject"
              @click="openDeleteProjectModal"
              class="h-9 px-3.5 rounded-xl border border-red-200 bg-red-50/50 hover:bg-red-50 text-xs font-semibold text-red-600 flex items-center gap-1.5 transition shadow-2xs"
              title="Hapus Proyek"
            >
              <Trash2 class="w-3.5 h-3.5" />
              <span class="hidden md:inline">Hapus</span>
            </button>
          </div>
        </div>
      </div>

      <!-- Main Layout: Applications & Sidebar -->
      <div class="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <!-- Applications Section -->
        <section data-tour="project-apps-grid" class="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xs">
          <div class="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div>
              <h2 class="text-base font-bold text-slate-900">Daftar Aplikasi</h2>
              <p class="mt-0.5 text-xs text-slate-500">Aplikasi di proyek ini yang berada dalam cakupan wewenang Anda.</p>
            </div>
            <button
              v-if="canCreateApp"
              data-tour="project-create-app-btn"
              @click="openCreateAppModal"
              class="button button-primary text-xs flex items-center gap-1.5 shadow-2xs"
            >
              <Plus class="h-3.5 w-3.5" />
              <span>Tambah Aplikasi</span>
            </button>
          </div>

          <EmptyState
            v-if="!project.applications?.length"
            :icon="Layers"
            title="Belum ada aplikasi"
            description="Aplikasi yang didaftarkan ke proyek ini akan muncul di sini."
          />

          <div v-else class="grid grid-cols-1 gap-3 p-4 md:grid-cols-2">
            <div
              v-for="app in project.applications"
              :key="app.id"
              class="group relative flex flex-col justify-between rounded-xl border border-[#eaf1f6] p-4 transition hover:border-[#b7d5ed] hover:bg-blue-50/20"
            >
              <div>
                <div class="flex items-start gap-3">
                  <img
                    v-if="app.image_url"
                    :src="assetUrl(app.image_url)!"
                    :alt="app.application_name"
                    class="h-10 w-10 shrink-0 rounded-xl object-cover border border-slate-100 aspect-square shadow-xs"
                  />
                  <div v-else class="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-xs font-bold text-[#0066b3] border border-blue-100 aspect-square shadow-xs">
                    {{ initials(app.application_name) }}
                  </div>
                  <div class="min-w-0 flex-1">
                    <NuxtLink :to="`/applications/${app.id}`" class="block">
                      <p class="truncate text-sm font-semibold text-slate-800 group-hover:text-[#0066b3]">{{ app.application_name }}</p>
                      <p class="text-xs text-slate-500">{{ APPLICATION_TYPE_LABELS[app.application_type] || app.application_type }}</p>
                    </NuxtLink>
                  </div>
                  <NuxtLink :to="`/applications/${app.id}`" class="p-1 text-slate-300 hover:text-[#0066b3] transition" title="Buka Aplikasi">
                    <ArrowUpRight class="h-4 w-4" />
                  </NuxtLink>
                </div>
              </div>

              <div class="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                <StatusBadge :status="app.development_status" />
                <div class="flex items-center gap-2">
                  <span class="text-[11px] text-slate-400">Dibuat {{ formatDate(app.created_at) }}</span>
                  <!-- Delete Application Button -->
                  <button
                    v-if="canDeleteApp"
                    @click.prevent="openDeleteAppModal(app.id, app.application_name)"
                    class="p-1 rounded text-slate-300 hover:text-red-600 transition cursor-pointer"
                    title="Hapus Aplikasi"
                  >
                    <Trash2 class="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        <!-- Sidebar: Stakeholders & Member Management -->
        <aside class="space-y-5">
          <!-- Stakeholders -->
          <section data-tour="project-stakeholders" class="overflow-hidden rounded-2xl border border-[#eaf1f6] bg-white shadow-[0_6px_22px_rgba(23,70,111,0.07)]">
            <div class="border-b border-[#eaf1f6] px-5 py-4">
              <h2 class="text-sm font-bold text-slate-800">Rantai Persetujuan</h2>
              <p class="mt-0.5 text-xs text-slate-500">Approver struktural untuk aplikasi di proyek ini.</p>
            </div>
            <div class="divide-y divide-[#eaf1f6]">
              <div v-for="item in stakeholders" :key="item.label" class="flex items-center gap-3 px-5 py-3">
                <div class="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-blue-50 text-[11px] font-bold text-[#0066b3]">
                  {{ item.person ? initials(item.person.name) : '–' }}
                </div>
                <div class="min-w-0">
                  <p class="truncate text-xs font-semibold text-slate-800">{{ item.person?.name || 'Belum ditentukan' }}</p>
                  <p class="text-[11px] text-slate-500">{{ item.label }}</p>
                </div>
              </div>
            </div>
          </section>


        </aside>
      </div>
    </template>

    <!-- ============================================================= -->
    <!-- MODAL: EDIT PROYEK (Lazy Unified ProjectFormModal) -->
    <!-- ============================================================= -->
    <LazyProjectsProjectFormModal
      v-if="isEditProjectOpen"
      :open="isEditProjectOpen"
      mode="edit"
      :project="project"
      :user-options="userOptions"
      :show-function-select="canEditFunction"
      @close="isEditProjectOpen = false"
      @saved="handleProjectSaved"
    />

    <!-- ============================================================= -->
    <!-- MODAL: HAPUS PROYEK (DELETE /projects/:id) -->
    <!-- ============================================================= -->
    <ConfirmModal
      :open="isDeleteProjectOpen"
      title="Hapus Proyek"
      subtitle="Aksi ini bersifat permanen."
      confirm-label="Ya, Hapus Proyek"
      loading-label="Menghapus..."
      :loading="isDeletingProject"
      :error="deleteProjectError"
      @close="isDeleteProjectOpen = false"
      @confirm="handleDeleteProject"
    >
      <p>
        Apakah Anda yakin ingin menghapus proyek <strong>{{ project?.project_name }}</strong>?
        Proyek tidak dapat dihapus jika masih terdapat aplikasi terdaftar di dalamnya.
      </p>
    </ConfirmModal>

    <!-- MODAL: KONFIRMASI HAPUS APLIKASI -->
    <ConfirmModal
      :open="Boolean(appToDelete)"
      title="Hapus Aplikasi"
      subtitle="Aksi ini akan menghapus seluruh data draf aplikasi."
      confirm-label="Ya, Hapus Aplikasi"
      loading-label="Menghapus..."
      :loading="isDeletingApp"
      :error="deleteAppError"
      @close="appToDelete = null"
      @confirm="confirmDeleteApp"
    >
      <p>
        Apakah Anda yakin ingin menghapus aplikasi <strong>{{ appToDelete?.name }}</strong>?
      </p>
    </ConfirmModal>



    <!-- ============================================================= -->
    <!-- MODAL: TAMBAH APLIKASI (POST /applications) -->
    <!-- ============================================================= -->
    <Teleport to="body">
      <Transition name="kms-modal">
        <div
          v-if="isCreateAppOpen"
          class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
          @click.self="isCreateAppOpen = false"
        >
          <div class="kms-modal-panel w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl border border-slate-100 max-h-[90vh] overflow-y-auto">
          <div class="flex items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <h3 class="text-base font-bold text-slate-900">Tambah Aplikasi Baru</h3>
              <p class="text-xs text-slate-500 mt-0.5">Daftarkan aplikasi di bawah proyek ini.</p>
            </div>
            <button @click="isCreateAppOpen = false" class="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition">
              <X class="w-4 h-4" />
            </button>
          </div>

          <div v-if="appFormError" class="mt-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
            {{ appFormError }}
          </div>

          <form novalidate @submit.prevent="handleCreateApp" class="mt-4 space-y-4">
            <!-- Application Icon Upload (1:1 Square) -->
            <div>
              <ImageUpload
                v-model="appIconFile"
                type="icon"
                label="Ikon / Logo Aplikasi"
                hint="Format PNG, JPG, WebP, SVG • Rasio 1:1 • Maks. 10MB"
                @update:model-value="createAppValidation.clearFieldError('icon')"
              />
              <p v-if="createAppValidation.errors.icon" class="mt-1 text-[11px] font-medium text-red-600">
                {{ createAppValidation.errors.icon }}
              </p>
            </div>

            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">
                Nama Aplikasi <span class="text-red-500">*</span>
              </label>
              <input
                v-model="appForm.application_name"
                type="text"
                placeholder="Contoh: MyPertamina Merchant API"
                @input="createAppValidation.clearFieldError('application_name')"
                class="w-full h-10 px-3 rounded-xl border text-xs font-medium text-slate-800 outline-none focus:ring-2"
                :class="createAppValidation.errors.application_name ? 'border-red-400 focus:border-red-500 focus:ring-red-500/10' : 'border-slate-200 focus:border-[#0066b3] focus:ring-blue-500/10'"
              />
              <p v-if="createAppValidation.errors.application_name" class="mt-1 text-[11px] font-medium text-red-600">
                {{ createAppValidation.errors.application_name }}
              </p>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">
                  Tipe Aplikasi <span class="text-red-500">*</span>
                </label>
                <select
                  v-model="appForm.application_type"
                  @change="createAppValidation.clearFieldError('application_type')"
                  class="w-full h-10 px-3 rounded-xl border text-xs font-medium text-slate-800 outline-none focus:ring-2 bg-white"
                  :class="createAppValidation.errors.application_type ? 'border-red-400 focus:border-red-500 focus:ring-red-500/10' : 'border-slate-200 focus:border-[#0066b3] focus:ring-blue-500/10'"
                >
                  <option value="WEB_APPLICATION">Web Application</option>
                  <option value="MOBILE_APPLICATION">Mobile Application</option>
                  <option value="BACKEND_SERVICE">Backend Service / API</option>
                  <option value="INTEGRATION_SYSTEM">Integration System</option>
                </select>
                <p v-if="createAppValidation.errors.application_type" class="mt-1 text-[11px] font-medium text-red-600">
                  {{ createAppValidation.errors.application_type }}
                </p>
              </div>

              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">
                  PIC Utama <span class="text-red-500">*</span>
                </label>
                <select
                  v-model="appForm.pic_id"
                  @change="createAppValidation.clearFieldError('pic_id')"
                  class="w-full h-10 px-3 rounded-xl border text-xs font-medium text-slate-800 outline-none focus:ring-2 bg-white"
                  :class="createAppValidation.errors.pic_id ? 'border-red-400 focus:border-red-500 focus:ring-red-500/10' : 'border-slate-200 focus:border-[#0066b3] focus:ring-blue-500/10'"
                >
                  <option value="" disabled>Pilih PIC Utama</option>
                  <option v-for="u in userOptions" :key="u.id" :value="u.id">
                    {{ u.name }} ({{ u.email }})
                  </option>
                </select>
                <p v-if="createAppValidation.errors.pic_id" class="mt-1 text-[11px] font-medium text-red-600">
                  {{ createAppValidation.errors.pic_id }}
                </p>
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">
                  Target Approval Tier <span class="text-red-500">*</span>
                </label>
                <select
                  v-model="appForm.approval_tier_target"
                  @change="createAppValidation.clearFieldError('approval_tier_target')"
                  class="w-full h-10 px-3 rounded-xl border text-xs font-medium text-slate-800 outline-none focus:ring-2 bg-white"
                  :class="createAppValidation.errors.approval_tier_target ? 'border-red-400 focus:border-red-500 focus:ring-red-500/10' : 'border-slate-200 focus:border-[#0066b3] focus:ring-blue-500/10'"
                >
                  <option value="PIC">PIC</option>
                  <option value="PIC_PROJECT">PIC Project</option>
                  <option value="MANAGER">Manager</option>
                  <option value="VP">Vice President (VP)</option>
                </select>
                <p v-if="createAppValidation.errors.approval_tier_target" class="mt-1 text-[11px] font-medium text-red-600">
                  {{ createAppValidation.errors.approval_tier_target }}
                </p>
              </div>

              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">
                  Status Pengembangan <span class="text-red-500">*</span>
                </label>
                <select
                  v-model="appForm.development_status"
                  @change="createAppValidation.clearFieldError('development_status')"
                  class="w-full h-10 px-3 rounded-xl border text-xs font-medium text-slate-800 outline-none focus:ring-2 bg-white"
                  :class="createAppValidation.errors.development_status ? 'border-red-400 focus:border-red-500 focus:ring-red-500/10' : 'border-slate-200 focus:border-[#0066b3] focus:ring-blue-500/10'"
                >
                  <option value="DEVELOPMENT">DEVELOPMENT</option>
                  <option value="PRODUCTION">PRODUCTION</option>
                  <option value="MAINTENANCE">MAINTENANCE</option>
                  <option value="DEPRECATED">DEPRECATED</option>
                </select>
                <p v-if="createAppValidation.errors.development_status" class="mt-1 text-[11px] font-medium text-red-600">
                  {{ createAppValidation.errors.development_status }}
                </p>
              </div>
            </div>

            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Deskripsi Singkat</label>
              <textarea
                v-model="appForm.description"
                rows="3"
                placeholder="Jelaskan fungsionalitas utama aplikasi..."
                class="w-full p-3 rounded-xl border border-slate-200 text-xs font-medium text-slate-800 outline-none focus:border-[#0066b3]"
              ></textarea>
            </div>

            <div class="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
              <button type="button" @click="isCreateAppOpen = false" class="button button-secondary text-xs">Batal</button>
              <button type="submit" :disabled="isSubmittingApp" class="button button-primary text-xs flex items-center gap-2">
                <Loader2 v-if="isSubmittingApp" class="w-3.5 h-3.5 animate-spin" />
                <span>{{ isSubmittingApp ? 'Menyimpan...' : 'Simpan Aplikasi' }}</span>
              </button>
            </div>
          </form>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>
