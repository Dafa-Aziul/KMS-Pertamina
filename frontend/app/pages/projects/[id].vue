<script setup lang="ts">
import {
  ChevronLeft,
  Layers,
  Users,
  ArrowUpRight,
  ShieldAlert,
  Plus,
  X,
  Loader2,
  CheckCircle2,
  Pencil,
  Trash2,
  UserPlus,
  AlertTriangle,
} from 'lucide-vue-next'
import EmptyState from '~/components/ui/EmptyState.vue'
import StatusBadge from '~/components/ui/StatusBadge.vue'
import ImageUpload from '~/components/ui/ImageUpload.vue'
import { assetUrl } from '~/composables/useApi'

const route = useRoute()
const { fetchApi } = useApi()
const { isSuperAdmin, hasPermission, user } = useAuth()

const project = ref<any>(null)
const isLoading = ref(true)
const error = ref<{ status: number; message: string } | null>(null)
const actionFeedback = ref<{ type: 'success' | 'error'; message: string } | null>(null)

// Permissions
const canCreateApp = computed(() => isSuperAdmin.value || hasPermission('APPLICATION_CREATE'))
const canDeleteApp = computed(() => isSuperAdmin.value || hasPermission('APPLICATION_DELETE'))
const canEditProject = computed(() => isSuperAdmin.value || hasPermission('PROJECT_UPDATE'))
const canDeleteProject = computed(() => isSuperAdmin.value || hasPermission('PROJECT_DELETE'))
const canAssignMember = computed(() => isSuperAdmin.value || hasPermission('PROJECT_ASSIGN_USER'))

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
  approval_tier_target: 'TEAM_LEADER',
  development_status: 'DEVELOPMENT',
  description: '',
})

// Edit Project Modal State
const isEditProjectOpen = ref(false)
const isSubmittingProject = ref(false)
const editProjectError = ref('')
const editProjectBannerFile = ref<File | null>(null)
const editProjectForm = reactive({
  project_name: '',
  description: '',
  team_leader_id: '',
  manager_id: '',
  vp_id: '',
})

// Delete Project Modal State
const isDeleteProjectOpen = ref(false)
const isDeletingProject = ref(false)
const deleteProjectError = ref('')

// Add Member Modal State
const isAddMemberOpen = ref(false)
const isSubmittingMember = ref(false)
const addMemberError = ref('')
const selectedMemberId = ref('')

const stakeholders = computed(() => {
  if (!project.value) return []
  return [
    { label: 'Team Leader', person: project.value.team_leader },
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
    error.value = { status: err.status, message: err.message }
  } finally {
    isLoading.value = false
  }
}

// -------------------------------------------------------------------
// CRUD: EDIT PROJECT
// -------------------------------------------------------------------
const openEditProjectModal = async () => {
  await loadUserOptions()
  editProjectBannerFile.value = null
  editProjectForm.project_name = project.value?.project_name || ''
  editProjectForm.description = project.value?.description || ''
  editProjectForm.team_leader_id = project.value?.team_leader?.id || ''
  editProjectForm.manager_id = project.value?.manager?.id || ''
  editProjectForm.vp_id = project.value?.vp?.id || ''
  editProjectError.value = ''
  isEditProjectOpen.value = true
}

const handleUpdateProject = async () => {
  editProjectError.value = ''
  if (!editProjectForm.project_name.trim()) {
    editProjectError.value = 'Nama proyek tidak boleh kosong.'
    return
  }

  isSubmittingProject.value = true
  try {
    const formData = new FormData()
    formData.append('project_name', editProjectForm.project_name.trim())
    if (editProjectForm.description !== undefined) {
      formData.append('description', editProjectForm.description.trim())
    }
    if (editProjectForm.team_leader_id) {
      formData.append('team_leader_id', editProjectForm.team_leader_id)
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

    await fetchApi<any>(`/projects/${route.params.id}`, {
      method: 'PUT',
      body: formData,
    })

    actionFeedback.value = { type: 'success', message: 'Data proyek berhasil diperbarui.' }
    isEditProjectOpen.value = false
    await loadProject()
  } catch (err: any) {
    editProjectError.value = err.message || 'Gagal memperbarui proyek.'
  } finally {
    isSubmittingProject.value = false
  }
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
    await fetchApi<any>(`/projects/${route.params.id}`, {
      method: 'DELETE',
    })
    isDeleteProjectOpen.value = false
    await navigateTo('/projects')
  } catch (err: any) {
    deleteProjectError.value = err.message || 'Gagal menghapus proyek. Pastikan tidak ada aplikasi yang aktif di dalamnya.'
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
  appForm.approval_tier_target = 'TEAM_LEADER'
  appForm.development_status = 'DEVELOPMENT'
  appForm.description = ''
  appFormError.value = ''
  isCreateAppOpen.value = true
}

const handleCreateApp = async () => {
  appFormError.value = ''
  if (!appForm.application_name.trim()) {
    appFormError.value = 'Nama aplikasi wajib diisi.'
    return
  }
  if (!appForm.pic_id) {
    appFormError.value = 'PIC Utama wajib dipilih.'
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

    actionFeedback.value = { type: 'success', message: 'Aplikasi baru berhasil ditambahkan.' }
    isCreateAppOpen.value = false
    await loadProject()
  } catch (err: any) {
    appFormError.value = err.message || 'Gagal menambahkan aplikasi.'
  } finally {
    isSubmittingApp.value = false
  }
}

// -------------------------------------------------------------------
// CRUD: DELETE APP
// -------------------------------------------------------------------
const handleDeleteApp = async (appId: string, appName: string) => {
  if (!confirm(`Hapus aplikasi "${appName}"? Aksi ini akan menghapus seluruh data draf aplikasi.`)) {
    return
  }
  try {
    await fetchApi<any>(`/applications/${appId}`, {
      method: 'DELETE',
    })
    actionFeedback.value = { type: 'success', message: `Aplikasi "${appName}" berhasil dihapus.` }
    await loadProject()
  } catch (err: any) {
    actionFeedback.value = { type: 'error', message: err.message || 'Gagal menghapus aplikasi.' }
  }
}

// -------------------------------------------------------------------
// CRUD: ADD & REMOVE MEMBERS
// -------------------------------------------------------------------
const openAddMemberModal = async () => {
  await loadUserOptions()
  selectedMemberId.value = userOptions.value[0]?.id || ''
  addMemberError.value = ''
  isAddMemberOpen.value = true
}

const handleAddMember = async () => {
  addMemberError.value = ''
  if (!selectedMemberId.value) {
    addMemberError.value = 'Silakan pilih personil yang akan ditambahkan.'
    return
  }
  isSubmittingMember.value = true
  try {
    await fetchApi<any>(`/projects/${route.params.id}/users`, {
      method: 'POST',
      body: { user_id: selectedMemberId.value },
    })
    actionFeedback.value = { type: 'success', message: 'Anggota berhasil ditambahkan ke proyek.' }
    isAddMemberOpen.value = false
    await loadProject()
  } catch (err: any) {
    addMemberError.value = err.message || 'Gagal menambahkan anggota.'
  } finally {
    isSubmittingMember.value = false
  }
}

const handleRemoveMember = async (userId: string, memberName: string) => {
  if (!confirm(`Hapus ${memberName} dari anggota proyek ini?`)) return
  try {
    await fetchApi<any>(`/projects/${route.params.id}/users/${userId}`, {
      method: 'DELETE',
    })
    actionFeedback.value = { type: 'success', message: `${memberName} berhasil dihapus dari proyek.` }
    await loadProject()
  } catch (err: any) {
    actionFeedback.value = { type: 'error', message: err.message || 'Gagal menghapus anggota.' }
  }
}

onMounted(loadProject)
</script>

<template>
  <div class="page pb-12">
    <NuxtLink to="/projects" class="mb-4 inline-flex items-center gap-1 text-xs font-semibold text-[#0066b3] hover:underline">
      <ChevronLeft class="h-3.5 w-3.5" /> Semua proyek
    </NuxtLink>

    <!-- Loading State -->
    <div v-if="isLoading" class="space-y-4">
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
      <!-- Action Feedback Banner -->
      <div
        v-if="actionFeedback"
        class="mb-4 flex items-center justify-between rounded-xl border px-4 py-3 text-xs"
        :class="actionFeedback.type === 'success' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-red-200 bg-red-50 text-red-800'"
      >
        <div class="flex items-center gap-2">
          <CheckCircle2 v-if="actionFeedback.type === 'success'" class="h-4 w-4 text-emerald-600 shrink-0" />
          <AlertTriangle v-else class="h-4 w-4 text-red-600 shrink-0" />
          <span>{{ actionFeedback.message }}</span>
        </div>
        <button class="font-bold text-slate-400 hover:text-slate-600" @click="actionFeedback = null">✕</button>
      </div>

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
          class="w-full h-full flex items-center justify-between px-6 sm:px-8 bg-gradient-to-r from-[#003B6E] via-[#0066B3] to-[#0080DB] text-white"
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

        <div class="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent pointer-events-none" />

        <div class="absolute top-3.5 right-3.5 sm:top-4 sm:right-4 flex items-center gap-2">
          <span class="px-3 py-1 rounded-full text-[11px] sm:text-xs font-bold bg-white/95 text-slate-800 shadow-md backdrop-blur-xs">
            {{ project.division || 'Pertamina' }}
          </span>
        </div>
      </div>

      <!-- Project Header Card with Info & Actions -->
      <div class="mb-5 flex flex-col gap-5 rounded-2xl border border-[#eaf1f6] bg-white p-6 shadow-[0_6px_22px_rgba(23,70,111,0.07)] sm:flex-row sm:items-center">
        <div class="min-w-0 flex-1">
          <span class="kicker">{{ project.division || 'PROYEK' }}</span>
          <h1 class="text-xl font-bold tracking-tight text-slate-800">{{ project.project_name }}</h1>
          <p class="mt-1 text-sm text-slate-500 leading-relaxed">{{ project.description || 'Belum ada deskripsi proyek.' }}</p>
        </div>

        <!-- Project Actions & Metrics -->
        <div class="flex flex-wrap sm:flex-nowrap items-center gap-3">
          <div class="flex gap-2 text-center">
            <div class="rounded-xl bg-slate-50 px-3 py-2">
              <p class="text-base font-bold text-slate-800">{{ project.applications_count ?? project.applications?.length ?? 0 }}</p>
              <p class="text-[10px] text-slate-500">Aplikasi</p>
            </div>
            <div class="rounded-xl bg-slate-50 px-3 py-2">
              <p class="text-base font-bold text-slate-800">{{ project.members_count ?? project.members?.length ?? 0 }}</p>
              <p class="text-[10px] text-slate-500">Anggota</p>
            </div>
          </div>

          <!-- Edit & Delete Project Buttons -->
          <div class="flex items-center gap-1.5 border-l border-slate-100 pl-3">
            <button
              v-if="canEditProject"
              @click="openEditProjectModal"
              class="h-9 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 flex items-center gap-1.5 transition"
              title="Edit Data Proyek"
            >
              <Pencil class="w-3.5 h-3.5 text-slate-500" />
              <span class="hidden md:inline">Edit</span>
            </button>
            <button
              v-if="canDeleteProject"
              @click="openDeleteProjectModal"
              class="h-9 px-3 rounded-xl border border-red-200 bg-red-50/50 hover:bg-red-50 text-xs font-semibold text-red-600 flex items-center gap-1.5 transition"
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
        <section class="overflow-hidden rounded-2xl border border-[#eaf1f6] bg-white shadow-[0_6px_22px_rgba(23,70,111,0.07)]">
          <div class="flex items-center justify-between border-b border-[#eaf1f6] px-5 py-4">
            <div>
              <h2 class="text-sm font-bold text-slate-800">Aplikasi</h2>
              <p class="mt-0.5 text-xs text-slate-500">Aplikasi di proyek ini yang bisa Anda akses.</p>
            </div>
            <button
              v-if="canCreateApp"
              @click="openCreateAppModal"
              class="button button-primary text-xs flex items-center gap-1.5"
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
                  <NuxtLink :to="`/applications/${app.id}`" class="p-1 text-slate-300 hover:text-[#0066b3] transition">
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
                    @click.prevent="handleDeleteApp(app.id, app.application_name)"
                    class="p-1 rounded text-slate-300 hover:text-red-600 transition"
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
          <section class="overflow-hidden rounded-2xl border border-[#eaf1f6] bg-white shadow-[0_6px_22px_rgba(23,70,111,0.07)]">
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

          <!-- Member Management -->
          <section class="overflow-hidden rounded-2xl border border-[#eaf1f6] bg-white shadow-[0_6px_22px_rgba(23,70,111,0.07)]">
            <div class="flex items-center justify-between border-b border-[#eaf1f6] px-5 py-4">
              <div>
                <h2 class="text-sm font-bold text-slate-800">Anggota Proyek</h2>
                <p class="text-[11px] text-slate-500">{{ project.members?.length || 0 }} Personil terdaftar</p>
              </div>
              <button
                v-if="canAssignMember"
                @click="openAddMemberModal"
                class="button button-secondary text-xs flex items-center gap-1.5 py-1 px-2.5"
                title="Tambah Anggota"
              >
                <UserPlus class="w-3.5 h-3.5" />
                <span>Tambah</span>
              </button>
            </div>

            <p v-if="!project.members?.length" class="px-5 py-6 text-center text-xs text-slate-500">Belum ada anggota.</p>
            <div v-else class="max-h-80 divide-y divide-[#eaf1f6] overflow-y-auto">
              <div v-for="member in project.members" :key="member.user_id" class="flex items-center justify-between px-5 py-3 group">
                <div class="flex items-center gap-3 min-w-0">
                  <div class="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-slate-100 text-[11px] font-bold text-slate-600">
                    {{ initials(member.name) }}
                  </div>
                  <div class="min-w-0">
                    <p class="truncate text-xs font-semibold text-slate-800">{{ member.name }}</p>
                    <p class="truncate text-[11px] text-slate-500">{{ member.role_name || member.job_title }}</p>
                  </div>
                </div>

                <!-- Remove Member Button -->
                <button
                  v-if="canAssignMember && member.user_id !== project.team_leader?.id"
                  @click="handleRemoveMember(member.user_id, member.name)"
                  class="p-1 rounded text-slate-300 hover:text-red-600 hover:bg-red-50 opacity-0 group-hover:opacity-100 transition"
                  title="Keluarkan dari proyek"
                >
                  <Trash2 class="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </section>
        </aside>
      </div>
    </template>

    <!-- ============================================================= -->
    <!-- MODAL: EDIT PROYEK (PUT /projects/:id) -->
    <!-- ============================================================= -->
    <Teleport to="body">
      <div
        v-if="isEditProjectOpen"
        class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
        @click.self="isEditProjectOpen = false"
      >
        <div class="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95 max-h-[90vh] overflow-y-auto">
          <div class="flex items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <h3 class="text-base font-bold text-slate-900">Edit Data Proyek</h3>
              <p class="text-xs text-slate-500 mt-0.5">Perbarui nama, deskripsi, dan pemangku kepentingan.</p>
            </div>
            <button @click="isEditProjectOpen = false" class="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition">
              <X class="w-4 h-4" />
            </button>
          </div>

          <div v-if="editProjectError" class="mt-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
            {{ editProjectError }}
          </div>

          <form @submit.prevent="handleUpdateProject" class="mt-4 space-y-4">
            <!-- Project Banner Upload -->
            <ImageUpload
              v-model="editProjectBannerFile"
              :current-image-url="project?.image_url"
              type="banner"
              label="Banner Sampul Proyek"
              hint="Rekomendasi 1920 × 600 px (Rasio 16:5) • Maks. 10MB"
            />

            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">
                Nama Proyek <span class="text-red-500">*</span>
              </label>
              <input
                v-model="editProjectForm.project_name"
                type="text"
                required
                class="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs font-medium text-slate-800 outline-none focus:border-[#0066b3]"
              />
            </div>

            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Deskripsi Proyek</label>
              <textarea
                v-model="editProjectForm.description"
                rows="3"
                class="w-full p-3 rounded-xl border border-slate-200 text-xs font-medium text-slate-800 outline-none focus:border-[#0066b3]"
              ></textarea>
            </div>

            <!-- Stakeholders Assignment -->
            <div class="space-y-3 pt-2 border-t border-slate-100">
              <p class="text-xs font-bold text-slate-800">Penetapan Pemangku Kepentingan</p>

              <div>
                <label class="block text-[11px] font-semibold text-slate-600 mb-1">Team Leader</label>
                <select
                  v-model="editProjectForm.team_leader_id"
                  class="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs text-slate-800 bg-white outline-none focus:border-[#0066b3]"
                >
                  <option value="">Belum ditentukan</option>
                  <option v-for="u in userOptions" :key="u.id" :value="u.id">{{ u.name }} ({{ u.email }})</option>
                </select>
              </div>

              <div>
                <label class="block text-[11px] font-semibold text-slate-600 mb-1">Manager</label>
                <select
                  v-model="editProjectForm.manager_id"
                  class="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs text-slate-800 bg-white outline-none focus:border-[#0066b3]"
                >
                  <option value="">Belum ditentukan</option>
                  <option v-for="u in userOptions" :key="u.id" :value="u.id">{{ u.name }} ({{ u.email }})</option>
                </select>
              </div>

              <div>
                <label class="block text-[11px] font-semibold text-slate-600 mb-1">Vice President (VP)</label>
                <select
                  v-model="editProjectForm.vp_id"
                  class="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs text-slate-800 bg-white outline-none focus:border-[#0066b3]"
                >
                  <option value="">Belum ditentukan</option>
                  <option v-for="u in userOptions" :key="u.id" :value="u.id">{{ u.name }} ({{ u.email }})</option>
                </select>
              </div>
            </div>

            <div class="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
              <button type="button" @click="isEditProjectOpen = false" class="button button-secondary text-xs">Batal</button>
              <button type="submit" :disabled="isSubmittingProject" class="button button-primary text-xs flex items-center gap-2">
                <Loader2 v-if="isSubmittingProject" class="w-3.5 h-3.5 animate-spin" />
                <span>{{ isSubmittingProject ? 'Menyimpan...' : 'Simpan Perubahan' }}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </Teleport>

    <!-- ============================================================= -->
    <!-- MODAL: HAPUS PROYEK (DELETE /projects/:id) -->
    <!-- ============================================================= -->
    <Teleport to="body">
      <div
        v-if="isDeleteProjectOpen"
        class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
        @click.self="isDeleteProjectOpen = false"
      >
        <div class="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95">
          <div class="flex items-center gap-3 text-red-600 mb-3">
            <div class="p-2 rounded-xl bg-red-100">
              <AlertTriangle class="w-6 h-6" />
            </div>
            <div>
              <h3 class="text-base font-bold text-slate-900">Hapus Proyek</h3>
              <p class="text-xs text-slate-500">Aksi ini bersifat permanen.</p>
            </div>
          </div>

          <p class="text-xs text-slate-600 leading-relaxed">
            Apakah Anda yakin ingin menghapus proyek <strong>{{ project?.project_name }}</strong>?
            Proyek tidak dapat dihapus jika masih terdapat aplikasi terdaftar di dalamnya.
          </p>

          <div v-if="deleteProjectError" class="mt-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
            {{ deleteProjectError }}
          </div>

          <div class="flex items-center justify-end gap-3 pt-5 mt-4 border-t border-slate-100">
            <button type="button" @click="isDeleteProjectOpen = false" class="button button-secondary text-xs">Batal</button>
            <button
              type="button"
              :disabled="isDeletingProject"
              @click="handleDeleteProject"
              class="button button-danger text-xs flex items-center gap-2"
            >
              <Loader2 v-if="isDeletingProject" class="w-3.5 h-3.5 animate-spin" />
              <span>{{ isDeletingProject ? 'Menghapus...' : 'Ya, Hapus Proyek' }}</span>
            </button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- ============================================================= -->
    <!-- MODAL: TAMBAH ANGGOTA PROYEK (POST /projects/:id/users) -->
    <!-- ============================================================= -->
    <Teleport to="body">
      <div
        v-if="isAddMemberOpen"
        class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
        @click.self="isAddMemberOpen = false"
      >
        <div class="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95">
          <div class="flex items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <h3 class="text-base font-bold text-slate-900">Tambah Anggota Proyek</h3>
              <p class="text-xs text-slate-500 mt-0.5">Berikan akses keterlibatan personil ke proyek ini.</p>
            </div>
            <button @click="isAddMemberOpen = false" class="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition">
              <X class="w-4 h-4" />
            </button>
          </div>

          <div v-if="addMemberError" class="mt-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
            {{ addMemberError }}
          </div>

          <form @submit.prevent="handleAddMember" class="mt-4 space-y-4">
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">
                Pilih Pengguna <span class="text-red-500">*</span>
              </label>
              <select
                v-model="selectedMemberId"
                required
                class="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs text-slate-800 bg-white outline-none focus:border-[#0066b3]"
              >
                <option value="" disabled>Pilih personil</option>
                <option v-for="u in userOptions" :key="u.id" :value="u.id">
                  {{ u.name }} ({{ u.email }}) — {{ u.job_title || 'Staf' }}
                </option>
              </select>
            </div>

            <div class="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
              <button type="button" @click="isAddMemberOpen = false" class="button button-secondary text-xs">Batal</button>
              <button type="submit" :disabled="isSubmittingMember" class="button button-primary text-xs flex items-center gap-2">
                <Loader2 v-if="isSubmittingMember" class="w-3.5 h-3.5 animate-spin" />
                <span>{{ isSubmittingMember ? 'Menambahkan...' : 'Tambahkan Anggota' }}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </Teleport>

    <!-- ============================================================= -->
    <!-- MODAL: TAMBAH APLIKASI (POST /applications) -->
    <!-- ============================================================= -->
    <Teleport to="body">
      <div
        v-if="isCreateAppOpen"
        class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
        @click.self="isCreateAppOpen = false"
      >
        <div class="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95 max-h-[90vh] overflow-y-auto">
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

          <form @submit.prevent="handleCreateApp" class="mt-4 space-y-4">
            <!-- Application Icon Upload (1:1 Square) -->
            <ImageUpload
              v-model="appIconFile"
              type="icon"
              label="Ikon / Logo Aplikasi"
              hint="Format PNG, JPG, WebP, SVG • Rasio 1:1 • Maks. 10MB"
            />

            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">
                Nama Aplikasi <span class="text-red-500">*</span>
              </label>
              <input
                v-model="appForm.application_name"
                type="text"
                required
                placeholder="Contoh: MyPertamina Merchant API"
                class="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs font-medium text-slate-800 outline-none focus:border-[#0066b3]"
              />
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">
                  Tipe Aplikasi <span class="text-red-500">*</span>
                </label>
                <select
                  v-model="appForm.application_type"
                  required
                  class="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs font-medium text-slate-800 outline-none focus:border-[#0066b3] bg-white"
                >
                  <option value="WEB_APPLICATION">Web Application</option>
                  <option value="MOBILE_APPLICATION">Mobile Application</option>
                  <option value="BACKEND_SERVICE">Backend Service / API</option>
                  <option value="INTEGRATION_SYSTEM">Integration System</option>
                </select>
              </div>

              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">
                  PIC Utama <span class="text-red-500">*</span>
                </label>
                <select
                  v-model="appForm.pic_id"
                  required
                  class="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs font-medium text-slate-800 outline-none focus:border-[#0066b3] bg-white"
                >
                  <option value="" disabled>Pilih PIC Utama</option>
                  <option v-for="u in userOptions" :key="u.id" :value="u.id">
                    {{ u.name }} ({{ u.email }})
                  </option>
                </select>
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">
                  Target Approval Tier <span class="text-red-500">*</span>
                </label>
                <select
                  v-model="appForm.approval_tier_target"
                  required
                  class="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs font-medium text-slate-800 outline-none focus:border-[#0066b3] bg-white"
                >
                  <option value="PIC">PIC</option>
                  <option value="TEAM_LEADER">Team Leader</option>
                  <option value="MANAGER">Manager</option>
                  <option value="VP">Vice President (VP)</option>
                </select>
              </div>

              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">
                  Status Pengembangan <span class="text-red-500">*</span>
                </label>
                <select
                  v-model="appForm.development_status"
                  required
                  class="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs font-medium text-slate-800 outline-none focus:border-[#0066b3] bg-white"
                >
                  <option value="DEVELOPMENT">DEVELOPMENT</option>
                  <option value="PRODUCTION">PRODUCTION</option>
                  <option value="MAINTENANCE">MAINTENANCE</option>
                  <option value="DEPRECATED">DEPRECATED</option>
                </select>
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
    </Teleport>
  </div>
</template>
