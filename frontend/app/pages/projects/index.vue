<script setup lang="ts">
import {
  Search,
  FolderKanban,
  Layers,
  Users,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ArrowUpRight,
  Plus,
  Pencil,
  X,
  Loader2,
  CheckCircle2,
} from 'lucide-vue-next'
import EmptyState from '~/components/ui/EmptyState.vue'
import ImageUpload from '~/components/ui/ImageUpload.vue'
import CardGridSkeleton from '~/components/skeletons/CardGridSkeleton.vue'
import AppPagination from '~/components/ui/AppPagination.vue'
import BookmarkButton from '~/components/ui/BookmarkButton.vue'
import { assetUrl } from '~/composables/useApi'
import {
  useFormValidation,
  validateRequired,
  validateMinMax,
  validateFile,
  validateDistinctValues,
  ALLOWED_PROJECT_IMAGE_MIMES,
  MAX_IMAGE_SIZE_MB,
} from '~/composables/useFormValidation'

const { fetchApi } = useApi()
const { isSuperAdmin, hasPermission } = useAuth()

import { useProjectQueries } from '~/composables/useProjectQueries'

const functions = useState<any[]>('cached_functions_list', () => [])
const userOptions = ref<any[]>([])
const toast = useToast()
const errorMessage = ref('')
const formSuccess = ref('')

watch(formSuccess, (msg) => {
  if (msg) {
    toast.success('Berhasil', msg)
    formSuccess.value = ''
  }
})

const search = ref('')
const functionId = ref('')
const page = ref(1)
const LIMIT = 12

const { useProjectsList, invalidateProjects } = useProjectQueries()
const {
  data: projectsQueryData,
  isLoading,
  isFetching,
  refetch: loadProjects,
} = useProjectsList({ page, search, functionId, limit: LIMIT })

const projects = computed(() => projectsQueryData.value?.items || [])
const meta = computed(() => projectsQueryData.value?.meta || null)

// Creation modal state
const canCreateProject = computed(() => isSuperAdmin.value || hasPermission('PROJECT_CREATE'))

const { triggerAutoTour } = useProductTour()
let hasTriggeredAutoTour = false
watch(
  isLoading,
  (loading) => {
    if (!hasTriggeredAutoTour && !loading) {
      hasTriggeredAutoTour = true
      triggerAutoTour('projects')
    }
  },
  { immediate: true }
)
const isCreateOpen = ref(false)
const isSubmitting = ref(false)
const formError = ref('')
const projectBannerFile = ref<File | null>(null)

const canEditProject = computed(() => isSuperAdmin.value || hasPermission('PROJECT_UPDATE'))
const isEditOpen = ref(false)
const editingProjectId = ref<string>('')
const editingProjectImageUrl = ref<string | null>(null)
const editProjectBannerFile = ref<File | null>(null)
const isSubmittingEdit = ref(false)
const editFormError = ref('')

const editProjectForm = reactive({
  project_name: '',
  function_id: '',
  description: '',
  pic_project_id: '',
  manager_id: '',
  vp_id: '',
})

const projectForm = reactive({
  project_name: '',
  function_id: '',
  description: '',
  pic_project_id: '',
  manager_id: '',
  vp_id: '',
})

// GET /functions needs FUNCTION_VIEW, which PIC / PIC Project don't have by default.
const canFilterByFunction = computed(() => isSuperAdmin.value || hasPermission('FUNCTION_VIEW'))

// Data loading handled by TanStack Query useProjectsList

const loadFunctions = async () => {
  try {
    const res = await fetchApi<any[]>('/functions', { query: { limit: 100 } })
    functions.value = res.data || []
  } catch {
    functions.value = []
  }
}

const loadUserOptions = async () => {
  try {
    const res = await fetchApi<any>('/users/options')
    userOptions.value = res.data || []
  } catch {
    userOptions.value = []
  }
}

const createValidation = useFormValidation()
const editValidation = useFormValidation()

const clearCreateLeadershipErrors = () => {
  createValidation.clearFieldError('pic_project_id')
  createValidation.clearFieldError('manager_id')
  createValidation.clearFieldError('vp_id')
}

const clearEditLeadershipErrors = () => {
  editValidation.clearFieldError('pic_project_id')
  editValidation.clearFieldError('manager_id')
  editValidation.clearFieldError('vp_id')
}

const getPicProjectOptions = (functionId: string, currentId?: string) => {
  return userOptions.value.filter(
    (u) =>
      (currentId && u.id === currentId) ||
      ((!functionId || u.function_id === functionId) &&
        (u.role_code === 'ROLE_PIC_PROJECT' || u.role_code === 'ROLE_SUPER_ADMIN'))
  )
}

const getManagerOptions = (functionId: string, currentId?: string) => {
  return userOptions.value.filter(
    (u) =>
      (currentId && u.id === currentId) ||
      ((!functionId || u.function_id === functionId) &&
        (u.role_code === 'ROLE_MANAGER' || u.role_code === 'ROLE_SUPER_ADMIN'))
  )
}

const getVpOptions = (currentId?: string) => {
  return userOptions.value.filter(
    (u) =>
      (currentId && u.id === currentId) ||
      u.role_code === 'ROLE_VP' ||
      u.role_code === 'ROLE_SUPER_ADMIN'
  )
}

const onCreateFunctionChange = () => {
  createValidation.clearFieldError('function_id')
  const validPicProject = getPicProjectOptions(projectForm.function_id)
  if (projectForm.pic_project_id && !validPicProject.some((u) => u.id === projectForm.pic_project_id)) {
    projectForm.pic_project_id = ''
  }
  const validMgr = getManagerOptions(projectForm.function_id)
  if (projectForm.manager_id && !validMgr.some((u) => u.id === projectForm.manager_id)) {
    projectForm.manager_id = ''
  }
}

const onEditFunctionChange = () => {
  editValidation.clearFieldError('function_id')
  const validPicProject = getPicProjectOptions(editProjectForm.function_id)
  if (editProjectForm.pic_project_id && !validPicProject.some((u) => u.id === editProjectForm.pic_project_id)) {
    editProjectForm.pic_project_id = ''
  }
  const validMgr = getManagerOptions(editProjectForm.function_id)
  if (editProjectForm.manager_id && !validMgr.some((u) => u.id === editProjectForm.manager_id)) {
    editProjectForm.manager_id = ''
  }
}

const resetForm = () => {
  projectForm.project_name = ''
  projectForm.function_id = functions.value[0]?.id || ''
  projectForm.description = ''
  projectForm.pic_project_id = ''
  projectForm.manager_id = ''
  projectForm.vp_id = ''
  projectBannerFile.value = null
  formError.value = ''
  createValidation.clearErrors()
}

const openCreateModal = async () => {
  if (!functions.value.length) {
    await loadFunctions()
  }
  if (!userOptions.value.length) {
    await loadUserOptions()
  }
  resetForm()
  isCreateOpen.value = true
}

const handleCreateProject = async () => {
  formError.value = ''
  createValidation.clearErrors()

  const nameErr = validateMinMax(projectForm.project_name, 'Nama proyek', 3, 150, true)
  if (nameErr) createValidation.setFieldError('project_name', nameErr)

  const fnErr = validateRequired(projectForm.function_id, 'Divisi / Fungsi')
  if (fnErr) createValidation.setFieldError('function_id', fnErr)

  const distinctErrs = validateDistinctValues([
    { field: 'pic_project_id', label: 'PIC Project', value: projectForm.pic_project_id },
    { field: 'manager_id', label: 'Manager', value: projectForm.manager_id },
    { field: 'vp_id', label: 'Vice President (VP)', value: projectForm.vp_id },
  ])
  Object.entries(distinctErrs).forEach(([field, msg]) => createValidation.setFieldError(field, msg))

  const imgErr = validateFile(projectBannerFile.value, {
    required: false,
    allowedTypes: ALLOWED_PROJECT_IMAGE_MIMES,
    maxSizeMb: MAX_IMAGE_SIZE_MB,
    label: 'Banner proyek',
  })
  if (imgErr) createValidation.setFieldError('image', imgErr)

  if (createValidation.hasErrors.value) {
    return
  }

  isSubmitting.value = true
  try {
    const formData = new FormData()
    formData.append('project_name', projectForm.project_name.trim())
    formData.append('function_id', projectForm.function_id)
    if (projectForm.description?.trim()) {
      formData.append('description', projectForm.description.trim())
    }
    if (projectForm.pic_project_id) {
      formData.append('pic_project_id', projectForm.pic_project_id)
    }
    if (projectForm.manager_id) {
      formData.append('manager_id', projectForm.manager_id)
    }
    if (projectForm.vp_id) {
      formData.append('vp_id', projectForm.vp_id)
    }
    if (projectBannerFile.value) {
      formData.append('image', projectBannerFile.value)
    }

    await fetchApi<any>('/projects', {
      method: 'POST',
      body: formData,
    })

    formSuccess.value = 'Proyek baru berhasil ditambahkan.'
    isCreateOpen.value = false
    invalidateProjects(); await loadProjects()
  } catch (err: any) {
    formError.value = createValidation.applyServerValidationErrors(err) || 'Gagal menambahkan proyek.'
  } finally {
    isSubmitting.value = false
  }
}

const openEditModal = async (project: any) => {
  if (!functions.value.length) {
    await loadFunctions()
  }
  if (!userOptions.value.length) {
    await loadUserOptions()
  }

  editingProjectId.value = project.id
  editingProjectImageUrl.value = project.image_url || null
  editProjectBannerFile.value = null

  editProjectForm.project_name = project.project_name || ''
  editProjectForm.function_id = project.function_id || project.function?.id || ''
  editProjectForm.description = project.description || ''
  editProjectForm.pic_project_id = project.pic_project?.id || project.pic_project_id || ''
  editProjectForm.manager_id = project.manager?.id || project.manager_id || ''
  editProjectForm.vp_id = project.vp?.id || project.vp_id || ''
  editFormError.value = ''
  editValidation.clearErrors()
  isEditOpen.value = true
}

const handleUpdateProject = async () => {
  editFormError.value = ''
  editValidation.clearErrors()

  const nameErr = validateMinMax(editProjectForm.project_name, 'Nama proyek', 3, 150, true)
  if (nameErr) editValidation.setFieldError('project_name', nameErr)

  const fnErr = validateRequired(editProjectForm.function_id, 'Divisi / Fungsi')
  if (fnErr) editValidation.setFieldError('function_id', fnErr)

  const distinctErrs = validateDistinctValues([
    { field: 'pic_project_id', label: 'PIC Project', value: editProjectForm.pic_project_id },
    { field: 'manager_id', label: 'Manager', value: editProjectForm.manager_id },
    { field: 'vp_id', label: 'Vice President (VP)', value: editProjectForm.vp_id },
  ])
  Object.entries(distinctErrs).forEach(([field, msg]) => editValidation.setFieldError(field, msg))

  const imgErr = validateFile(editProjectBannerFile.value, {
    required: false,
    allowedTypes: ALLOWED_PROJECT_IMAGE_MIMES,
    maxSizeMb: MAX_IMAGE_SIZE_MB,
    label: 'Banner proyek',
  })
  if (imgErr) editValidation.setFieldError('image', imgErr)

  if (editValidation.hasErrors.value) {
    return
  }

  isSubmittingEdit.value = true
  try {
    const formData = new FormData()
    formData.append('project_name', editProjectForm.project_name.trim())
    if (editProjectForm.function_id) {
      formData.append('function_id', editProjectForm.function_id)
    }
    if (editProjectForm.description !== undefined) {
      formData.append('description', editProjectForm.description.trim())
    }
    if (editProjectForm.pic_project_id) {
      formData.append('pic_project_id', editProjectForm.pic_project_id)
    }
    if (editProjectForm.manager_id) {
      formData.append('manager_id', editProjectForm.manager_id)
    }
    if (editProjectForm.vp_id) {
      formData.append('vp_id', editProjectForm.vp_id)
    }
    if (editProjectBannerFile.value) {
      formData.append('image', editProjectBannerFile.value)
    }

    await fetchApi<any>(`/projects/${editingProjectId.value}`, {
      method: 'PUT',
      body: formData,
    })

    formSuccess.value = 'Data proyek berhasil diperbarui.'
    isEditOpen.value = false
    await loadProjects()
  } catch (err: any) {
    editFormError.value = editValidation.applyServerValidationErrors(err) || 'Gagal memperbarui proyek.'
  } finally {
    isSubmittingEdit.value = false
  }
}

let searchTimer: ReturnType<typeof setTimeout> | undefined
watch(search, () => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => {
    page.value = 1
    loadProjects()
  }, 300)
})

watch(functionId, () => {
  page.value = 1
  loadProjects()
})

const goToPage = (target: number) => {
  page.value = target
  loadProjects()
}

const ACCENTS = ['bg-blue-50 text-[#0066b3]', 'bg-emerald-50 text-emerald-700', 'bg-violet-50 text-violet-700', 'bg-amber-50 text-amber-700']
const accentFor = (index: number) => ACCENTS[index % ACCENTS.length]

onMounted(() => {
  if (canFilterByFunction.value) {
    loadFunctions()
  }
})
</script>

<template>
  <div class="page pb-12">
    <div class="page-heading flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
      <div>
        <span class="kicker">DIREKTORI</span>
        <h1 class="page-title">Projects & Applications</h1>
        <p>Proyek yang masuk dalam cakupan akses Anda, beserta aplikasi di dalamnya.</p>
      </div>

      <button
        v-if="canCreateProject"
        data-tour="projects-create-btn"
        @click="openCreateModal"
        class="button button-primary shrink-0 flex items-center gap-2"
      >
        <Plus class="h-4 w-4" />
        <span>Tambah Proyek Baru</span>
      </button>
    </div>

    <!-- Toolbar (Compact & Inline ala PREMCO) -->
    <div data-tour="projects-filter" class="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center">
      <div class="relative flex-1">
        <div class="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400">
          <Search class="h-4 w-4 text-[#0066b3]" />
        </div>
        <input
          v-model="search"
          type="search"
          placeholder="Cari nama atau deskripsi proyek..."
          class="h-10 w-full rounded-xl border border-slate-200/80 bg-white pl-10 pr-4 text-sm text-slate-800 shadow-2xs outline-none transition placeholder:text-slate-400 focus:border-[#0066b3] focus:ring-4 focus:ring-blue-500/10"
        />
      </div>

      <div v-if="canFilterByFunction" class="relative shrink-0 sm:w-64">
        <select
          v-model="functionId"
          class="h-10 w-full appearance-none rounded-xl border border-slate-200/80 bg-white pl-3.5 pr-8 text-sm text-slate-700 shadow-2xs outline-none transition focus:border-[#0066b3] focus:ring-4 focus:ring-blue-500/10"
        >
          <option value="">Semua Divisi / Fungsi</option>
          <option v-for="fn in functions" :key="fn.id" :value="fn.id">{{ fn.name }}</option>
        </select>
        <div class="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">
          <ChevronDown class="h-4 w-4" />
        </div>
      </div>
    </div>

    <!-- Error -->
    <div v-if="errorMessage" class="mb-5 flex items-center justify-between gap-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
      <span>{{ errorMessage }}</span>
      <button class="font-semibold underline" @click="loadProjects">Coba lagi</button>
    </div>

    <!-- Slim top loading indicator during search / pagination / filter -->
    <div v-if="isLoading" class="h-1 w-full bg-blue-100/70 overflow-hidden relative rounded-full mb-4">
      <div class="h-full bg-[#0066b3] rounded-full animate-indeterminate"></div>
    </div>

    <!-- Loading skeleton (Only when there are no projects loaded yet) -->
    <CardGridSkeleton v-if="isLoading && !projects.length" :count="6" />

    <!-- Empty -->
    <div v-else-if="!projects.length && !errorMessage && !isLoading" data-tour="projects-grid" class="rounded-2xl border border-[#eaf1f6] bg-white shadow-[0_6px_22px_rgba(23,70,111,0.07)]">
      <EmptyState
        :icon="FolderKanban"
        :title="search || functionId ? 'Tidak ada proyek yang cocok' : 'Belum ada proyek'"
        :description="search || functionId
          ? 'Coba ubah kata kunci atau filter divisi.'
          : 'Proyek yang Anda kelola atau ditugaskan kepada Anda akan muncul di sini.'"
      />
    </div>

    <!-- Project grid (Preserves DOM smoothly during background search/pagination/filter) -->
    <div
      v-else-if="projects.length"
      data-tour="projects-grid"
      class="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3 transition-opacity duration-150"
      :class="{ 'opacity-60 pointer-events-none': isFetching }"
    >
      <NuxtLink
        v-for="(project, index) in projects"
        :key="project.id"
        :to="`/projects/${project.id}`"
        class="group flex flex-col rounded-2xl border border-[#eaf1f6] bg-white overflow-hidden shadow-[0_6px_22px_rgba(23,70,111,0.07)] transition duration-200 hover:-translate-y-1 hover:border-[#b7d5ed] hover:shadow-[0_14px_32px_rgba(23,70,111,0.13)]"
      >
        <!-- Horizontal Banner (16:5 ratio) at top of card -->
        <div
          class="relative w-full aspect-[16/5] bg-slate-100 overflow-hidden shrink-0 border-b border-slate-100"
          style="aspect-ratio: 16 / 5;"
        >
          <img
            v-if="project.image_url"
            :src="assetUrl(project.image_url)!"
            :alt="project.project_name"
            class="w-full h-full object-cover object-center transition duration-300 group-hover:scale-105"
            loading="lazy"
          />
          <div
            v-else
            class="w-full h-full flex items-center justify-between px-5 bg-[#072b5e] text-white"
          >
            <div class="flex items-center gap-3">
              <div class="w-9 h-9 rounded-xl bg-white/15 backdrop-blur-xs border border-white/20 grid place-items-center font-bold text-xs">
                {{ initials(project.project_name) }}
              </div>
              <div>
                <span class="text-[10px] uppercase font-bold tracking-wider text-blue-200 block">KMS Project</span>
                <span class="text-xs font-semibold truncate max-w-[200px] block opacity-95">{{ project.division || 'IT Digital' }}</span>
              </div>
            </div>
          </div>

          <!-- Bookmark toggle at top-left -->
          <div class="absolute top-2.5 left-2.5 z-10">
            <BookmarkButton
              variant="overlay"
              :item-id="project.id"
              item-type="PROJECT"
              :meta="{
                title: project.project_name,
                description: project.description,
                division: project.division,
                image_url: project.image_url,
                applications_count: project.applications_count ?? 0,
                route: `/projects/${project.id}`,
              }"
            />
          </div>
          <!-- Division Tag overlay at top-right -->
          <div class="absolute top-2.5 right-2.5">
            <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/95 text-slate-700 shadow-xs backdrop-blur-xs">
              {{ project.division || 'Pertamina' }}
            </span>
          </div>
        </div>

        <!-- Card Content Body -->
        <div class="p-5 flex-1 flex flex-col justify-between">
          <div>
            <div class="flex items-start justify-between gap-2">
              <h3 class="text-base font-bold text-slate-800 group-hover:text-[#0066b3] transition line-clamp-1">
                {{ project.project_name }}
              </h3>
              <ArrowUpRight class="h-4 w-4 shrink-0 text-slate-300 transition group-hover:text-[#0066b3]" />
            </div>

            <p class="mt-2 line-clamp-2 min-h-[36px] text-xs leading-relaxed text-slate-500">
              {{ project.description || 'Belum ada deskripsi proyek.' }}
            </p>
          </div>

          <div class="mt-4 flex items-center gap-4 border-t border-[#eaf1f6] pt-3 text-xs text-slate-500">
            <span class="flex items-center gap-1.5">
              <Layers class="h-3.5 w-3.5 text-[#0066b3]" />
              {{ project.applications_count ?? 0 }} aplikasi
            </span>
            <span v-if="project.pic_project" class="ml-auto truncate text-[11px]" :title="`PIC Project: ${project.pic_project.name}`">
              PIC Project: {{ project.pic_project.name }}
            </span>
            <button
              v-if="canEditProject"
              @click.prevent="openEditModal(project)"
              class="p-1 rounded-md text-slate-400 hover:text-[#0066b3] hover:bg-slate-100 transition shrink-0 ml-1 cursor-pointer"
              title="Ubah Penugasan & Data Proyek"
            >
              <Pencil class="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </NuxtLink>
    </div>

    <!-- Pagination (PREMCO Smart Jump-to-Page Style) -->
    <AppPagination
      v-if="meta"
      :current-page="meta.page"
      :total-pages="meta.total_pages"
      :total-items="meta.total_items"
      :disabled="isLoading"
      @change-page="goToPage"
    />

    <!-- Modal Tambah Proyek Baru -->
    <Teleport to="body">
      <Transition name="kms-modal">
        <div
          v-if="isCreateOpen"
          class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
          @click.self="isCreateOpen = false"
        >
          <div class="kms-modal-panel w-full max-w-lg rounded-2xl bg-white shadow-2xl border border-slate-100 max-h-[90vh] flex flex-col overflow-hidden">
          <!-- Sticky Header -->
          <div class="flex items-center justify-between px-6 py-4 border-b border-slate-100 shrink-0 bg-white">
            <div>
              <h3 class="text-base font-bold text-slate-900">Tambah Proyek Baru</h3>
              <p class="text-xs text-slate-500 mt-0.5">Daftarkan inisiatif atau repositori proyek ke direktori KMS.</p>
            </div>
            <button
              type="button"
              @click="isCreateOpen = false"
              class="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer"
              aria-label="Tutup modal"
            >
              <X class="w-4 h-4" />
            </button>
          </div>

          <!-- Scrollable Form Body -->
          <div class="flex-1 overflow-y-auto px-6 py-4">
            <div
              v-if="formError"
              class="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium"
            >
              {{ formError }}
            </div>

            <form id="create-project-form" novalidate @submit.prevent="handleCreateProject" class="space-y-4">
              <!-- Image Banner Upload -->
              <div>
                <ImageUpload
                  v-model="projectBannerFile"
                  type="banner"
                  label="Banner Sampul Proyek"
                  hint="Rekomendasi 1920 × 600 px (Rasio 16:5) • Format JPG, PNG, WebP • Maks. 10MB"
                  @update:model-value="createValidation.clearFieldError('image')"
                />
                <p v-if="createValidation.errors.image" class="mt-1 text-[11px] font-medium text-red-600">
                  {{ createValidation.errors.image }}
                </p>
              </div>

              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">
                  Nama Proyek <span class="text-red-500">*</span>
                </label>
                <input
                  v-model="projectForm.project_name"
                  type="text"
                  placeholder="Contoh: Digital Refinery Dashboard"
                  @input="createValidation.clearFieldError('project_name')"
                  class="w-full h-10 px-3.5 rounded-xl border text-xs font-medium text-slate-800 outline-none focus:ring-2"
                  :class="createValidation.errors.project_name ? 'border-red-400 focus:border-red-500 focus:ring-red-500/10' : 'border-slate-200 focus:border-[#0066b3] focus:ring-blue-500/10'"
                />
                <p v-if="createValidation.errors.project_name" class="mt-1 text-[11px] font-medium text-red-600">
                  {{ createValidation.errors.project_name }}
                </p>
              </div>

              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">
                  Divisi / Fungsi <span class="text-red-500">*</span>
                </label>
                <select
                  v-model="projectForm.function_id"
                  @change="onCreateFunctionChange"
                  class="w-full h-10 px-3 rounded-xl border text-xs font-medium text-slate-800 outline-none focus:ring-2 bg-white"
                  :class="createValidation.errors.function_id ? 'border-red-400 focus:border-red-500 focus:ring-red-500/10' : 'border-slate-200 focus:border-[#0066b3] focus:ring-blue-500/10'"
                >
                  <option value="" disabled>Pilih divisi pengampu</option>
                  <option v-for="fn in functions" :key="fn.id" :value="fn.id">
                    {{ fn.name }}
                  </option>
                </select>
                <p v-if="createValidation.errors.function_id" class="mt-1 text-[11px] font-medium text-red-600">
                  {{ createValidation.errors.function_id }}
                </p>
              </div>

              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">
                  Deskripsi Singkat
                </label>
                <textarea
                  v-model="projectForm.description"
                  rows="3"
                  placeholder="Jelaskan tujuan dan ruang lingkup proyek..."
                  class="w-full p-3 rounded-xl border border-slate-200 text-xs font-medium text-slate-800 outline-none focus:border-[#0066b3] focus:ring-2 focus:ring-blue-500/10"
                ></textarea>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label class="block text-xs font-bold text-slate-700 mb-1">
                    PIC Project
                  </label>
                  <select
                    v-model="projectForm.pic_project_id"
                    @change="clearCreateLeadershipErrors"
                    class="w-full h-10 px-3 rounded-xl border text-xs font-medium text-slate-800 outline-none focus:ring-2 bg-white"
                    :class="createValidation.errors.pic_project_id ? 'border-red-400 focus:border-red-500 focus:ring-red-500/10' : 'border-slate-200 focus:border-[#0066b3] focus:ring-blue-500/10'"
                  >
                    <option value="">Pilih PIC Project (Opsional)</option>
                    <option v-for="u in getPicProjectOptions(projectForm.function_id, projectForm.pic_project_id)" :key="u.id" :value="u.id">
                      {{ u.name }} ({{ u.role_name || u.role_code }})
                    </option>
                  </select>
                  <p v-if="createValidation.errors.pic_project_id" class="mt-1 text-[11px] font-medium text-red-600">
                    {{ createValidation.errors.pic_project_id }}
                  </p>
                </div>

                <div>
                  <label class="block text-xs font-bold text-slate-700 mb-1">
                    Manager
                  </label>
                  <select
                    v-model="projectForm.manager_id"
                    @change="clearCreateLeadershipErrors"
                    class="w-full h-10 px-3 rounded-xl border text-xs font-medium text-slate-800 outline-none focus:ring-2 bg-white"
                    :class="createValidation.errors.manager_id ? 'border-red-400 focus:border-red-500 focus:ring-red-500/10' : 'border-slate-200 focus:border-[#0066b3] focus:ring-blue-500/10'"
                  >
                    <option value="">Pilih Manager (Opsional)</option>
                    <option v-for="u in getManagerOptions(projectForm.function_id, projectForm.manager_id)" :key="u.id" :value="u.id">
                      {{ u.name }} ({{ u.role_name || u.role_code }})
                    </option>
                  </select>
                  <p v-if="createValidation.errors.manager_id" class="mt-1 text-[11px] font-medium text-red-600">
                    {{ createValidation.errors.manager_id }}
                  </p>
                </div>
              </div>

              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">
                  Vice President (VP)
                </label>
                <select
                  v-model="projectForm.vp_id"
                  @change="clearCreateLeadershipErrors"
                  class="w-full h-10 px-3 rounded-xl border text-xs font-medium text-slate-800 outline-none focus:ring-2 bg-white"
                  :class="createValidation.errors.vp_id ? 'border-red-400 focus:border-red-500 focus:ring-red-500/10' : 'border-slate-200 focus:border-[#0066b3] focus:ring-blue-500/10'"
                >
                  <option value="">Pilih VP (Opsional)</option>
                  <option v-for="u in getVpOptions(projectForm.vp_id)" :key="u.id" :value="u.id">
                    {{ u.name }} ({{ u.role_name || u.role_code }})
                  </option>
                </select>
                <p v-if="createValidation.errors.vp_id" class="mt-1 text-[11px] font-medium text-red-600">
                  {{ createValidation.errors.vp_id }}
                </p>
              </div>
            </form>
          </div>

          <!-- Sticky Footer -->
          <div class="flex items-center justify-end gap-3 px-6 py-3.5 border-t border-slate-100 bg-white shrink-0">
            <button
              type="button"
              @click="isCreateOpen = false"
              class="button button-secondary text-xs"
            >
              Batal
            </button>
            <button
              type="submit"
              form="create-project-form"
              :disabled="isSubmitting"
              class="button button-primary text-xs flex items-center gap-2"
            >
              <Loader2 v-if="isSubmitting" class="w-3.5 h-3.5 animate-spin" />
              <span>{{ isSubmitting ? 'Menyimpan...' : 'Simpan Proyek' }}</span>
            </button>
          </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- Modal Edit Proyek & Penugasan -->
    <Teleport to="body">
      <Transition name="kms-modal">
        <div
          v-if="isEditOpen"
          class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
          @click.self="isEditOpen = false"
        >
          <div class="kms-modal-panel w-full max-w-lg rounded-2xl bg-white shadow-2xl border border-slate-100 max-h-[90vh] flex flex-col overflow-hidden">
          <!-- Sticky Header -->
          <div class="flex items-center justify-between px-6 py-4 border-b border-slate-100 shrink-0 bg-white">
            <div>
              <h3 class="text-base font-bold text-slate-900">Ubah Proyek & Penugasan</h3>
              <p class="text-xs text-slate-500 mt-0.5">Perbarui informasi dan pejabat berwenang (PIC Project, Manager, VP).</p>
            </div>
            <button
              type="button"
              @click="isEditOpen = false"
              class="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer"
              aria-label="Tutup modal"
            >
              <X class="w-4 h-4" />
            </button>
          </div>

          <!-- Scrollable Form Body -->
          <div class="flex-1 overflow-y-auto px-6 py-4">
          <div
            v-if="editFormError"
            class="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium"
          >
            {{ editFormError }}
          </div>

          <form id="edit-project-form" novalidate @submit.prevent="handleUpdateProject" class="space-y-4">
            <!-- Image Banner Upload -->
            <div>
              <ImageUpload
                v-model="editProjectBannerFile"
                :current-image-url="editingProjectImageUrl"
                type="banner"
                label="Banner Sampul Proyek"
                hint="Rekomendasi 1920 × 600 px (Rasio 16:5) • Format JPG, PNG, WebP • Maks. 10MB"
                @update:model-value="editValidation.clearFieldError('image')"
              />
              <p v-if="editValidation.errors.image" class="mt-1 text-[11px] font-medium text-red-600">
                {{ editValidation.errors.image }}
              </p>
            </div>

            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">
                Nama Proyek <span class="text-red-500">*</span>
              </label>
              <input
                v-model="editProjectForm.project_name"
                type="text"
                @input="editValidation.clearFieldError('project_name')"
                class="w-full h-10 px-3.5 rounded-xl border text-xs font-medium text-slate-800 outline-none focus:ring-2"
                :class="editValidation.errors.project_name ? 'border-red-400 focus:border-red-500 focus:ring-red-500/10' : 'border-slate-200 focus:border-[#0066b3] focus:ring-blue-500/10'"
              />
              <p v-if="editValidation.errors.project_name" class="mt-1 text-[11px] font-medium text-red-600">
                {{ editValidation.errors.project_name }}
              </p>
            </div>

            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">
                Divisi / Fungsi <span class="text-red-500">*</span>
              </label>
              <select
                v-model="editProjectForm.function_id"
                @change="onEditFunctionChange"
                class="w-full h-10 px-3 rounded-xl border text-xs font-medium text-slate-800 outline-none focus:ring-2 bg-white"
                :class="editValidation.errors.function_id ? 'border-red-400 focus:border-red-500 focus:ring-red-500/10' : 'border-slate-200 focus:border-[#0066b3] focus:ring-blue-500/10'"
              >
                <option value="" disabled>Pilih divisi pengampu</option>
                <option v-for="f in functions" :key="f.id" :value="f.id">
                  {{ f.name }}
                </option>
              </select>
              <p v-if="editValidation.errors.function_id" class="mt-1 text-[11px] font-medium text-red-600">
                {{ editValidation.errors.function_id }}
              </p>
            </div>

            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">
                Deskripsi Singkat
              </label>
              <textarea
                v-model="editProjectForm.description"
                rows="3"
                class="w-full p-3 rounded-xl border border-slate-200 text-xs font-medium text-slate-800 outline-none focus:border-[#0066b3]"
              ></textarea>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">
                  PIC Project (Tier 2 Approval)
                </label>
                <select
                  v-model="editProjectForm.pic_project_id"
                  @change="clearEditLeadershipErrors"
                  class="w-full h-10 px-3 rounded-xl border text-xs font-medium text-slate-800 outline-none focus:ring-2 bg-white"
                  :class="editValidation.errors.pic_project_id ? 'border-red-400 focus:border-red-500 focus:ring-red-500/10' : 'border-slate-200 focus:border-[#0066b3] focus:ring-blue-500/10'"
                >
                  <option value="">Tidak Ditugaskan</option>
                  <option v-for="u in getPicProjectOptions(editProjectForm.function_id, editProjectForm.pic_project_id)" :key="u.id" :value="u.id">
                    {{ u.name }} ({{ u.role_name || u.role_code }})
                  </option>
                </select>
                <p v-if="editValidation.errors.pic_project_id" class="mt-1 text-[11px] font-medium text-red-600">
                  {{ editValidation.errors.pic_project_id }}
                </p>
              </div>

              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">
                  Manager (Tier 3 Approval)
                </label>
                <select
                  v-model="editProjectForm.manager_id"
                  @change="clearEditLeadershipErrors"
                  class="w-full h-10 px-3 rounded-xl border text-xs font-medium text-slate-800 outline-none focus:ring-2 bg-white"
                  :class="editValidation.errors.manager_id ? 'border-red-400 focus:border-red-500 focus:ring-red-500/10' : 'border-slate-200 focus:border-[#0066b3] focus:ring-blue-500/10'"
                >
                  <option value="">Tidak Ditugaskan</option>
                  <option v-for="u in getManagerOptions(editProjectForm.function_id, editProjectForm.manager_id)" :key="u.id" :value="u.id">
                    {{ u.name }} ({{ u.role_name || u.role_code }})
                  </option>
                </select>
                <p v-if="editValidation.errors.manager_id" class="mt-1 text-[11px] font-medium text-red-600">
                  {{ editValidation.errors.manager_id }}
                </p>
              </div>
            </div>

            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">
                Vice President (Tier 4 Approval)
              </label>
              <select
                v-model="editProjectForm.vp_id"
                @change="clearEditLeadershipErrors"
                class="w-full h-10 px-3 rounded-xl border text-xs font-medium text-slate-800 outline-none focus:ring-2 bg-white"
                :class="editValidation.errors.vp_id ? 'border-red-400 focus:border-red-500 focus:ring-red-500/10' : 'border-slate-200 focus:border-[#0066b3] focus:ring-blue-500/10'"
              >
                <option value="">Tidak Ditugaskan</option>
                <option v-for="u in getVpOptions(editProjectForm.vp_id)" :key="u.id" :value="u.id">
                  {{ u.name }} ({{ u.role_name || u.role_code }})
                </option>
              </select>
              <p v-if="editValidation.errors.vp_id" class="mt-1 text-[11px] font-medium text-red-600">
                {{ editValidation.errors.vp_id }}
              </p>
            </div>
          </form>
          </div>

          <!-- Sticky Footer -->
          <div class="flex items-center justify-end gap-3 px-6 py-3.5 border-t border-slate-100 bg-white shrink-0">
            <button
              type="button"
              @click="isEditOpen = false"
              class="button button-secondary text-xs"
            >
              Batal
            </button>
            <button
              type="submit"
              form="edit-project-form"
              :disabled="isSubmittingEdit"
              class="button button-primary text-xs flex items-center gap-2"
            >
              <Loader2 v-if="isSubmittingEdit" class="w-3.5 h-3.5 animate-spin" />
              <span>{{ isSubmittingEdit ? 'Menyimpan...' : 'Perbarui Proyek' }}</span>
            </button>
          </div>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

