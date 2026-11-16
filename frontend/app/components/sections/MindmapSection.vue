<script setup lang="ts">
import {
  GitBranch,
  Users,
  Zap,
  Cpu,
  FileText,
  ShieldCheck,
  ExternalLink,
  RefreshCw,
  AlertCircle,
  ArrowRight,
  Workflow,
  Sparkles,
} from 'lucide-vue-next'
import StatusBadge from '~/components/ui/StatusBadge.vue'
import { assetUrl } from '~/composables/useApi'

interface Props {
  appId: string
  versionId?: string
  versions?: any[]
  appName?: string
  projectName?: string
  divisionName?: string
  imageUrl?: string
}

const props = defineProps<Props>()

const emit = defineEmits<{
  (e: 'selectVersion', versionId: string): void
  (e: 'navigateToTab', tabId: string): void
}>()

const { fetchApi } = useApi()

const mindmapData = ref<any>(null)
const isLoading = ref(true)
const errorMessage = ref('')
const activeBranch = ref<'ALL' | 'users' | 'features' | 'technology' | 'documents'>('ALL')

const initials = (name?: string) => {
  if (!name) return 'AP'
  return name
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('')
}

const loadMindmap = async () => {
  if (!props.appId) return
  isLoading.value = true
  errorMessage.value = ''

  try {
    const url = props.versionId
      ? `/applications/${props.appId}/versions/${props.versionId}/mindmap`
      : `/applications/${props.appId}/mindmap`
    const res = await fetchApi<any>(url)
    if (res.success && res.data) {
      mindmapData.value = res.data
    } else {
      mindmapData.value = null
    }
  } catch (err: any) {
    errorMessage.value = err.message || 'Gagal memuat visualisasi Virtual Mindmap aplikasi.'
    mindmapData.value = null
  } finally {
    isLoading.value = false
  }
}

// Normalized technology groups to handle both array and object responses
const normalizedTechGroups = computed(() => {
  const tech = mindmapData.value?.branches?.technology
  if (!tech) return []
  if (Array.isArray(tech)) {
    return tech.map((g: any) => ({
      category: g.category || 'General',
      items: Array.isArray(g.items) ? g.items : []
    }))
  }
  if (typeof tech === 'object') {
    return Object.entries(tech).map(([category, items]: [string, any]) => ({
      category,
      items: Array.isArray(items) ? items : []
    }))
  }
  return []
})

const totalTechCount = computed(() => {
  return normalizedTechGroups.value.reduce((acc, g) => acc + (g.items?.length || 0), 0)
})

const formatFileSize = (bytes?: number) => {
  if (!bytes || isNaN(bytes)) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`
}

watch(
  () => props.versionId,
  () => {
    loadMindmap()
  }
)

onMounted(() => {
  loadMindmap()
})

defineExpose({
  loadMindmap,
})
</script>

<template>
  <div class="space-y-6 p-6">
    <!-- Toolbar: Filter Cabang & Refresh (PREMCO Character) -->
    <div class="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 pb-1">
      <!-- Filter Branch Tabs -->
      <div class="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-1">
        <button
          type="button"
          @click="activeBranch = 'ALL'"
          class="h-9 rounded-xl px-3.5 text-xs font-bold transition whitespace-nowrap cursor-pointer shadow-2xs flex items-center justify-center"
          :class="activeBranch === 'ALL'
            ? 'bg-[#0066b3] text-white'
            : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'"
        >
          Semua Cabang (4)
        </button>

        <button
          type="button"
          @click="activeBranch = 'users'"
          class="flex items-center gap-1.5 h-9 rounded-xl px-3.5 text-xs font-bold transition whitespace-nowrap cursor-pointer shadow-2xs"
          :class="activeBranch === 'users'
            ? 'bg-[#0066b3] text-white'
            : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'"
        >
          <Users class="h-3.5 w-3.5" />
          <span>Users & Roles ({{ mindmapData?.branches?.users?.length || 0 }})</span>
        </button>

        <button
          type="button"
          @click="activeBranch = 'features'"
          class="flex items-center gap-1.5 h-9 rounded-xl px-3.5 text-xs font-bold transition whitespace-nowrap cursor-pointer shadow-2xs"
          :class="activeBranch === 'features'
            ? 'bg-[#0066b3] text-white'
            : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'"
        >
          <Zap class="h-3.5 w-3.5" />
          <span>Features & Flows ({{ mindmapData?.branches?.features?.length || 0 }})</span>
        </button>

        <button
          type="button"
          @click="activeBranch = 'technology'"
          class="flex items-center gap-1.5 h-9 rounded-xl px-3.5 text-xs font-bold transition whitespace-nowrap cursor-pointer shadow-2xs"
          :class="activeBranch === 'technology'
            ? 'bg-[#0066b3] text-white'
            : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'"
        >
          <Cpu class="h-3.5 w-3.5" />
          <span>Technology Stacks ({{ totalTechCount }})</span>
        </button>

        <button
          type="button"
          @click="activeBranch = 'documents'"
          class="flex items-center gap-1.5 h-9 rounded-xl px-3.5 text-xs font-bold transition whitespace-nowrap cursor-pointer shadow-2xs"
          :class="activeBranch === 'documents'
            ? 'bg-[#0066b3] text-white'
            : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'"
        >
          <FileText class="h-3.5 w-3.5" />
          <span>Documents & SHA-256 ({{ mindmapData?.branches?.documents?.length || 0 }})</span>
        </button>
      </div>

      <!-- Quick Action: Refresh -->
      <div class="flex items-center gap-2 shrink-0">
        <button
          type="button"
          @click="loadMindmap"
          :disabled="isLoading"
          class="button button-secondary text-xs h-9 px-3.5 rounded-xl shadow-2xs cursor-pointer flex items-center gap-1.5"
          title="Segarkan data Mindmap versi ini"
        >
          <RefreshCw class="h-3.5 w-3.5" :class="{ 'animate-spin': isLoading }" />
          <span>Refresh Mindmap</span>
        </button>
      </div>
    </div>

    <!-- Error State -->
    <div
      v-if="errorMessage"
      class="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700 flex items-center justify-between gap-4"
    >
      <div class="flex items-center gap-2.5">
        <AlertCircle class="h-4 w-4 shrink-0 text-red-600" />
        <span>{{ errorMessage }}</span>
      </div>
      <button
        type="button"
        @click="loadMindmap"
        class="font-bold underline hover:text-red-900 cursor-pointer shrink-0"
      >
        Coba Lagi
      </button>
    </div>

    <!-- Loading Skeleton (Initial Load Only) -->
    <div
      v-if="isLoading && !mindmapData"
      class="h-80 animate-pulse rounded-2xl bg-slate-50 border border-slate-100 flex flex-col items-center justify-center text-slate-400 gap-3"
    >
      <GitBranch class="h-8 w-8 text-[#0066b3] animate-spin" />
      <div class="text-center">
        <p class="text-xs font-bold text-slate-700">Mengagregasi 4 Cabang Virtual Mindmap...</p>
        <p class="text-[11px] text-slate-400 mt-0.5">Memetakan relasi Roles, Features, Stacks, dan Dokumen SHA-256.</p>
      </div>
    </div>

    <!-- Mindmap View Content -->
    <template v-else-if="mindmapData">
      <!-- Slim top loading indicator during background refresh -->
      <div v-if="isLoading" class="h-1 w-full bg-blue-100/70 overflow-hidden relative rounded-full mb-3">
        <div class="h-full bg-[#0066b3] rounded-full animate-indeterminate"></div>
      </div>

      <!-- ROOT SYSTEM CARD (PREMCO Character) -->
      <div class="rounded-2xl border border-blue-900/20 bg-[#004B87] p-5 sm:p-6 text-white shadow-md">
        <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <!-- Left: Identity -->
          <div class="flex items-start sm:items-center gap-4 min-w-0">
            <img
              v-if="mindmapData.root.image_url"
              :src="assetUrl(mindmapData.root.image_url)!"
              :alt="mindmapData.root.application_name"
              class="h-16 w-16 aspect-square rounded-2xl object-cover bg-white shadow-2xs shrink-0 border border-white/20"
            />
            <div
              v-else
              class="grid h-16 w-16 aspect-square place-items-center rounded-2xl bg-white text-xl font-black text-[#0066b3] shadow-2xs shrink-0"
            >
              {{ initials(mindmapData.root.application_name) }}
            </div>

            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-2 mb-1.5">
                <span class="rounded-[30px] bg-white/20 px-2.5 py-0.5 text-xs font-bold text-white uppercase tracking-wider">
                  Root System
                </span>
                <span class="text-blue-200 text-xs">•</span>
                <span class="rounded-[30px] bg-white/10 px-2.5 py-0.5 font-mono text-xs font-bold text-blue-100">
                  v{{ mindmapData.root.version?.version_number || '1.0.0' }}
                </span>
                <StatusBadge
                  v-if="mindmapData.root.version?.status"
                  :status="mindmapData.root.version.status"
                />
              </div>

              <h2 class="text-xl sm:text-2xl font-bold tracking-tight text-white truncate">
                {{ mindmapData.root.application_name }}
              </h2>
              <p class="text-xs text-blue-100 mt-1">
                Proyek: <strong class="text-white">{{ mindmapData.root.project_name }}</strong>
                <span class="mx-1.5 opacity-60">•</span>
                Divisi: <strong class="text-white">{{ mindmapData.root.division }}</strong>
              </p>
            </div>
          </div>

          <!-- Right: Quick Version Switcher & Detail Link -->
          <div class="flex flex-wrap items-center gap-2.5 shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-white/10">
            <!-- Inline Version Selector if versions provided -->
            <div v-if="versions && versions.length > 1" class="flex items-center gap-1.5">
              <span class="text-xs text-blue-200 font-semibold uppercase tracking-wider hidden sm:inline">Versi:</span>
              <select
                :value="versionId || mindmapData.root.version?.id"
                @change="emit('selectVersion', ($event.target as HTMLSelectElement).value)"
                class="h-9 rounded-xl border border-white/20 bg-white/10 px-3 font-mono text-xs font-semibold text-white shadow-2xs outline-none focus:bg-[#003B6F] focus:border-white transition cursor-pointer"
              >
                <option
                  v-for="v in versions"
                  :key="v.id"
                  :value="v.id"
                  class="bg-slate-900 text-white"
                >
                  v{{ v.version_number }} ({{ v.status }})
                </option>
              </select>
            </div>

            <!-- Jump to About Section -->
            <button
              type="button"
              @click="emit('navigateToTab', 'about')"
              class="flex items-center gap-1.5 h-9 rounded-xl bg-white/15 px-3.5 text-xs font-bold text-white backdrop-blur-xs hover:bg-white/25 transition cursor-pointer shadow-2xs"
            >
              <span>Detail About</span>
              <ExternalLink class="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      <!-- 4 BRANCHES GRID (PREMCO Character) -->
      <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
        <!-- CABANG 1: USERS & ROLES -->
        <div
          v-if="activeBranch === 'ALL' || activeBranch === 'users'"
          class="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs flex flex-col"
        >
          <div class="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
            <h3 class="flex items-center gap-2 font-bold text-slate-900 text-sm">
              <Users class="h-4 w-4 text-[#0066b3]" />
              <span>Cabang 1: Peran Pengguna (Roles)</span>
            </h3>
            <div class="flex items-center gap-2">
              <span class="rounded-[30px] border border-blue-200/80 bg-blue-50 px-3 py-0.5 text-xs font-bold text-[#0066b3]">
                {{ mindmapData.branches?.users?.length || 0 }} Role
              </span>
              <button
                type="button"
                @click="emit('navigateToTab', 'roles')"
                class="text-xs font-bold text-[#0066b3] hover:underline flex items-center gap-0.5 cursor-pointer"
                title="Buka tab Roles"
              >
                <span>Kelola</span>
                <ChevronRight class="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <!-- Branch 1 Content -->
          <div v-if="!mindmapData.branches?.users?.length" class="py-10 text-center text-xs text-slate-400 my-auto">
            Belum ada role aplikasi yang didefinisikan pada versi ini.
          </div>

          <div v-else class="space-y-3">
            <div
              v-for="role in mindmapData.branches.users"
              :key="role.id"
              class="rounded-xl border border-slate-200/60 bg-slate-50/60 p-3.5 transition hover:border-blue-200"
            >
              <div class="flex items-center justify-between gap-2">
                <span class="text-sm font-bold text-slate-900">{{ role.name }}</span>
                <span
                  v-if="role.access_level"
                  class="rounded-[30px] border border-blue-200/80 bg-blue-100/70 px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#0066b3] uppercase tracking-wider"
                >
                  {{ role.access_level }}
                </span>
              </div>
              <p v-if="role.description" class="mt-1 text-xs text-slate-500 leading-relaxed">
                {{ role.description }}
              </p>
            </div>
          </div>
        </div>

        <!-- CABANG 2: FEATURES & FLOWS -->
        <div
          v-if="activeBranch === 'ALL' || activeBranch === 'features'"
          class="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs flex flex-col"
        >
          <div class="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
            <h3 class="flex items-center gap-2 font-bold text-slate-900 text-sm">
              <Zap class="h-4 w-4 text-amber-500" />
              <span>Cabang 2: Fitur & Modul Fungsional</span>
            </h3>
            <div class="flex items-center gap-2">
              <span class="rounded-[30px] border border-amber-200 bg-amber-50 px-3 py-0.5 text-xs font-bold text-amber-700">
                {{ mindmapData.branches?.features?.length || 0 }} Fitur
              </span>
              <button
                type="button"
                @click="emit('navigateToTab', 'features')"
                class="text-xs font-bold text-amber-700 hover:underline flex items-center gap-0.5 cursor-pointer"
                title="Buka tab Features"
              >
                <span>Kelola</span>
                <ChevronRight class="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <!-- Branch 2 Content -->
          <div v-if="!mindmapData.branches?.features?.length" class="py-10 text-center text-xs text-slate-400 my-auto">
            Belum ada fitur sistem yang didokumentasikan pada versi ini.
          </div>

          <div v-else class="space-y-3">
            <div
              v-for="feat in mindmapData.branches.features"
              :key="feat.id"
              class="rounded-xl border border-slate-200/60 bg-slate-50/60 p-3.5 transition hover:border-amber-200"
            >
              <div class="flex items-start justify-between gap-2">
                <h4 class="text-sm font-bold text-slate-900">{{ feat.name }}</h4>
                <span
                  v-if="feat.flows?.length"
                  class="rounded-[30px] bg-amber-100/60 text-amber-800 px-2 py-0.5 text-[10px] font-bold flex items-center gap-1 shrink-0"
                >
                  <Workflow class="h-3 w-3" />
                  {{ feat.flows.length }} Alur
                </span>
              </div>
              <p v-if="feat.description" class="mt-1 text-xs text-slate-500 leading-relaxed">
                {{ feat.description }}
              </p>

              <!-- Relasi Roles yang berhak -->
              <div v-if="feat.allowed_roles?.length" class="mt-2.5 flex flex-wrap items-center gap-1.5">
                <span class="text-xs text-slate-400 font-medium">Akses:</span>
                <span
                  v-for="r in feat.allowed_roles"
                  :key="r.id"
                  class="rounded-[30px] bg-white border border-slate-200 px-2 py-0.5 text-xs font-semibold text-slate-700"
                >
                  {{ r.name }}
                </span>
              </div>
            </div>
          </div>
        </div>

        <!-- CABANG 3: TECHNOLOGY STACKS -->
        <div
          v-if="activeBranch === 'ALL' || activeBranch === 'technology'"
          class="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs flex flex-col"
        >
          <div class="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
            <h3 class="flex items-center gap-2 font-bold text-slate-900 text-sm">
              <Cpu class="h-4 w-4 text-purple-600" />
              <span>Cabang 3: Komponen Teknologi</span>
            </h3>
            <div class="flex items-center gap-2">
              <span class="rounded-[30px] border border-purple-200 bg-purple-50 px-3 py-0.5 text-xs font-bold text-purple-700">
                {{ totalTechCount }} Komponen
              </span>
              <button
                type="button"
                @click="emit('navigateToTab', 'tech_stacks')"
                class="text-xs font-bold text-purple-700 hover:underline flex items-center gap-0.5 cursor-pointer"
                title="Buka tab Tech Stacks"
              >
                <span>Kelola</span>
                <ChevronRight class="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <!-- Branch 3 Content -->
          <div v-if="!normalizedTechGroups.length" class="py-10 text-center text-xs text-slate-400 my-auto">
            Belum ada stack teknologi yang dicatat pada versi ini.
          </div>

          <div v-else class="space-y-3">
            <div
              v-for="group in normalizedTechGroups"
              :key="group.category"
              class="rounded-xl border border-purple-100/80 bg-purple-50/25 p-3.5"
            >
              <h5 class="font-bold text-xs uppercase tracking-wider text-purple-900 mb-2">
                {{ group.category }} ({{ group.items?.length || 0 }})
              </h5>
              <div class="flex flex-wrap gap-1.5">
                <span
                  v-for="t in group.items"
                  :key="t.id"
                  class="rounded-lg bg-white border border-purple-200/80 px-2.5 py-1 text-xs font-semibold text-slate-700 shadow-2xs"
                >
                  {{ t.name }}
                  <span v-if="t.value" class="text-purple-600 font-mono text-[10px] font-normal ml-0.5">
                    ({{ t.value }})
                  </span>
                </span>
              </div>
            </div>
          </div>
        </div>

        <!-- CABANG 4: DOCUMENTS & SHA-256 -->
        <div
          v-if="activeBranch === 'ALL' || activeBranch === 'documents'"
          class="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs flex flex-col"
        >
          <div class="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
            <h3 class="flex items-center gap-2 font-bold text-slate-900 text-sm">
              <FileText class="h-4 w-4 text-emerald-600" />
              <span>Cabang 4: Dokumen & Sidik Jari Kriptografi</span>
            </h3>
            <div class="flex items-center gap-2">
              <span class="rounded-[30px] border border-emerald-200 bg-emerald-50 px-3 py-0.5 text-xs font-bold text-emerald-700">
                {{ mindmapData.branches?.documents?.length || 0 }} Berkas
              </span>
              <button
                type="button"
                @click="emit('navigateToTab', 'documents')"
                class="text-xs font-bold text-emerald-700 hover:underline flex items-center gap-0.5 cursor-pointer"
                title="Buka tab Documents"
              >
                <span>Kelola</span>
                <ChevronRight class="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <!-- Branch 4 Content -->
          <div v-if="!mindmapData.branches?.documents?.length" class="py-10 text-center text-xs text-slate-400 my-auto">
            Belum ada dokumen yang terdaftar pada versi ini.
          </div>

          <div v-else class="space-y-3">
            <div
              v-for="doc in mindmapData.branches.documents"
              :key="doc.id"
              class="rounded-xl border border-slate-200/60 bg-slate-50/60 p-3.5 transition hover:border-emerald-200"
            >
              <div class="flex items-start justify-between gap-2">
                <div class="min-w-0">
                  <h4 class="text-sm font-bold text-slate-900 truncate">
                    {{ doc.name || doc.document_name }}
                  </h4>
                  <p class="text-xs text-slate-500 mt-0.5">
                    {{ doc.file_name || doc.name }}
                    <span v-if="doc.file_size">• {{ formatFileSize(doc.file_size) }}</span>
                  </p>
                </div>
                <span
                  v-if="doc.category"
                  class="rounded-[30px] border border-emerald-200 bg-emerald-100/60 px-2.5 py-0.5 font-mono text-[10px] font-bold text-emerald-800 uppercase tracking-wider shrink-0"
                >
                  {{ doc.category }}
                </span>
              </div>

              <!-- Cryptographic SHA-256 Hash Display -->
              <div v-if="doc.file_hash" class="mt-2.5 flex items-center gap-2 font-mono text-xs text-slate-600">
                <ShieldCheck class="h-4 w-4 text-emerald-600 shrink-0" />
                <span
                  class="truncate rounded-lg bg-white border border-slate-200/80 px-2 py-0.5 max-w-full font-mono text-xs text-slate-700"
                  :title="`SHA-256: ${doc.file_hash}`"
                >
                  {{ doc.file_hash }}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>
