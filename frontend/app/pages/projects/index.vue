<script setup lang="ts">
import {
  Search,
  FolderKanban,
  Layers,
  ChevronDown,
  ArrowUpRight,
  Plus,
  Pencil,
} from 'lucide-vue-next'
import EmptyState from '~/components/ui/EmptyState.vue'
import CardGridSkeleton from '~/components/skeletons/CardGridSkeleton.vue'
import AppPagination from '~/components/ui/AppPagination.vue'
import { assetUrl } from '~/composables/useApi'
import { useProjectQueries } from '~/composables/useProjectQueries'
import type { FunctionOption, ProjectFormInitialData } from '~/components/projects/ProjectFormModal.vue'

const { fetchApi } = useApi()
const { isSuperAdmin, hasPermission, user } = useAuth()

const functions = useState<FunctionOption[]>('cached_functions_list', () => [])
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
const debouncedSearch = ref('')
const functionId = ref('')
const page = ref(1)
const LIMIT = 12

const { useProjectsList, invalidateProjects } = useProjectQueries()
const {
  data: projectsQueryData,
  isLoading,
  isFetching,
  refetch: loadProjects,
} = useProjectsList({ page, search: debouncedSearch, functionId, limit: LIMIT })

const projects = computed(() => projectsQueryData.value?.items || [])
const meta = computed(() => projectsQueryData.value?.meta || null)

const canCreateProject = computed(() => isSuperAdmin.value || hasPermission('PROJECT_CREATE'))
const canEditProject = computed(() => isSuperAdmin.value || hasPermission('PROJECT_UPDATE'))
const canEditFunction = computed(() => isSuperAdmin.value || user.value?.role === 'ROLE_VP')

const { useAutoTourOnReady } = useProductTour()
useAutoTourOnReady('projects', () => !isLoading.value)

// Unified Create / Edit Project Modal State
const isProjectModalOpen = ref(false)
const projectModalMode = ref<'create' | 'edit'>('create')
const editingProject = ref<ProjectFormInitialData | null>(null)

// GET /functions needs FUNCTION_VIEW, which PIC / PIC Project don't have by default.
const canFilterByFunction = computed(() => isSuperAdmin.value || hasPermission('FUNCTION_VIEW'))

const loadFunctions = async () => {
  try {
    const res = await fetchApi<FunctionOption[]>('/functions', { query: { limit: 100 } })
    functions.value = res.data || []
  } catch {
    functions.value = []
  }
}

const openCreateModal = () => {
  projectModalMode.value = 'create'
  editingProject.value = null
  isProjectModalOpen.value = true
}

const openEditModal = (project: ProjectFormInitialData) => {
  projectModalMode.value = 'edit'
  editingProject.value = project
  isProjectModalOpen.value = true
}

const handleProjectSaved = async (payload: { mode: 'create' | 'edit'; projectName: string }) => {
  formSuccess.value =
    payload.mode === 'edit'
      ? 'Data proyek berhasil diperbarui.'
      : 'Proyek baru berhasil ditambahkan.'
  invalidateProjects()
  await loadProjects()
}

let searchTimer: ReturnType<typeof setTimeout> | undefined
watch(search, (val) => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => {
    debouncedSearch.value = val
    page.value = 1
  }, 300)
})

watch(functionId, () => {
  page.value = 1
})

onUnmounted(() => {
  clearTimeout(searchTimer)
})

const goToPage = (target: number) => {
  page.value = target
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
      <button class="font-semibold underline" @click="() => loadProjects()">Coba lagi</button>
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

    <!-- Unified Lazy Create / Edit Project Modal -->
    <LazyProjectsProjectFormModal
      v-if="isProjectModalOpen"
      :open="isProjectModalOpen"
      :mode="projectModalMode"
      :project="editingProject"
      :functions="functions"
      :show-function-select="projectModalMode === 'create' || canEditFunction"
      @close="isProjectModalOpen = false"
      @saved="handleProjectSaved"
    />
  </div>
</template>

