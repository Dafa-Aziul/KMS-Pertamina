<script setup lang="ts">
import {
  RefreshCw,
  AlertCircle,
} from 'lucide-vue-next'
import StatusBadge from '~/components/ui/StatusBadge.vue'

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

let mindmapReqSeq = 0

const loadMindmap = async () => {
  if (!props.appId) return
  const seq = ++mindmapReqSeq
  isLoading.value = true
  errorMessage.value = ''

  try {
    const url = props.versionId
      ? `/applications/${props.appId}/versions/${props.versionId}/mindmap`
      : `/applications/${props.appId}/mindmap`
    const res = await fetchApi<any>(url)
    if (seq !== mindmapReqSeq) return
    if (res.success && res.data) {
      mindmapData.value = res.data
    } else {
      mindmapData.value = null
    }
  } catch (err: any) {
    if (seq !== mindmapReqSeq) return
    errorMessage.value = err.message || 'Gagal memuat visualisasi Virtual Mindmap aplikasi.'
    mindmapData.value = null
  } finally {
    if (seq === mindmapReqSeq) {
      isLoading.value = false
    }
  }
}

// Normalized technology groups to handle both array and object responses
const normalizedTechGroups = computed(() => {
  const tech = mindmapData.value?.branches?.technology
  if (!tech) return []
  if (Array.isArray(tech)) {
    return tech.map((g: any) => ({
      category: g.category || 'General',
      items: Array.isArray(g.items) ? g.items : [],
    }))
  }
  if (typeof tech === 'object') {
    return Object.entries(tech).map(([category, items]: [string, any]) => ({
      category,
      items: Array.isArray(items) ? items : [],
    }))
  }
  return []
})

// Flattened technology items for concise tree nodes
const technologyItems = computed(() => {
  return normalizedTechGroups.value.flatMap((g) => g.items || [])
})

interface TreeBranch {
  key: 'users' | 'features' | 'technology' | 'documents'
  label: string
  tabId: string
  headerClass: string
  items: { id: string; label: string }[]
  emptyLabel: string
}

const treeBranches = computed<TreeBranch[]>(() => {
  const branches = mindmapData.value?.branches || {}

  const users = (branches.users || []).map((u: any) => ({
    id: u.id,
    label: u.name || u.role_name,
  }))

  const features = (branches.features || []).map((f: any) => ({
    id: f.id,
    label: f.name || f.feature_name,
  }))

  const technology = technologyItems.value.map((t: any) => ({
    id: t.id,
    label: t.name || t.stack_name,
  }))

  const documents = (branches.documents || []).map((d: any) => ({
    id: d.id,
    label: d.name || d.document_name || d.file_name,
  }))

  return [
    {
      key: 'users',
      label: 'Users',
      tabId: 'roles',
      headerClass: 'bg-[#E8F1FC] text-[#0066B3] hover:bg-[#DCEAF9]',
      items: users,
      emptyLabel: 'Belum ada role',
    },
    {
      key: 'features',
      label: 'Features',
      tabId: 'features',
      headerClass: 'bg-[#F0E9FE] text-[#6D28D9] hover:bg-[#E7DDFD]',
      items: features,
      emptyLabel: 'Belum ada fitur',
    },
    {
      key: 'technology',
      label: 'Technology',
      tabId: 'tech_stacks',
      headerClass: 'bg-[#E6F7EE] text-[#047857] hover:bg-[#D7F2E4]',
      items: technology,
      emptyLabel: 'Belum ada teknologi',
    },
    {
      key: 'documents',
      label: 'Documents',
      tabId: 'documents',
      headerClass: 'bg-[#FEF0DC] text-[#B45309] hover:bg-[#FDE5C4]',
      items: documents,
      emptyLabel: 'Belum ada dokumen',
    },
  ]
})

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
  <div class="p-6 space-y-6">
    <!-- Minimal Top Bar: Version Info, Switcher & Icon-Only Refresh -->
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-2 text-xs text-slate-500">
        <span class="font-semibold text-slate-700">
          {{ mindmapData?.root?.application_name || appName || 'Aplikasi' }}
        </span>
        <span>•</span>
        <span class="font-mono font-semibold text-[#0066b3]">
          v{{ mindmapData?.root?.version?.version_number || '1.0.0' }}
        </span>
        <StatusBadge
          v-if="mindmapData?.root?.version?.status"
          :status="mindmapData.root.version.status"
        />
      </div>

      <div class="flex items-center gap-2">
        <select
          v-if="versions && versions.length > 1"
          :value="versionId || mindmapData?.root?.version?.id"
          @change="emit('selectVersion', ($event.target as HTMLSelectElement).value)"
          aria-label="Pilih versi mindmap"
          class="h-9 rounded-xl border border-slate-200 bg-white px-3 font-mono text-xs font-semibold text-slate-700 shadow-2xs outline-none focus:border-[#0066b3] cursor-pointer"
        >
          <option v-for="v in versions" :key="v.id" :value="v.id">
            v{{ v.version_number }} ({{ v.status }})
          </option>
        </select>

        <button
          type="button"
          @click="loadMindmap"
          :disabled="isLoading"
          class="button button-secondary h-9 w-9 !p-0 rounded-xl shadow-2xs cursor-pointer flex items-center justify-center"
          title="Muat ulang Mindmap"
          aria-label="Muat ulang Mindmap"
        >
          <RefreshCw class="h-4 w-4" :class="{ 'animate-spin': isLoading }" />
        </button>
      </div>
    </div>

    <!-- Error State -->
    <div
      v-if="errorMessage"
      class="rounded-2xl border border-red-200 bg-red-50 p-6 text-center text-xs text-red-700"
    >
      <AlertCircle class="mx-auto mb-2 h-6 w-6 text-red-500" />
      <p class="font-bold">{{ errorMessage }}</p>
      <button
        type="button"
        @click="loadMindmap"
        class="mt-3 rounded-xl bg-white border border-red-200 px-4 py-1.5 font-semibold text-red-600 hover:bg-red-100 transition cursor-pointer"
      >
        Coba Lagi
      </button>
    </div>

    <!-- Loading Skeleton -->
    <div v-else-if="isLoading" class="py-10 flex flex-col items-center gap-6">
      <div class="h-11 w-44 rounded-xl bg-slate-200 animate-pulse"></div>
      <div class="w-full grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div v-for="i in 4" :key="i" class="space-y-2.5">
          <div class="h-10 rounded-xl bg-slate-200 animate-pulse"></div>
          <div class="h-9 rounded-xl bg-slate-100 animate-pulse"></div>
          <div class="h-9 rounded-xl bg-slate-100 animate-pulse"></div>
          <div class="h-9 rounded-xl bg-slate-100 animate-pulse"></div>
        </div>
      </div>
    </div>

    <!-- Tree diagram 4 kolom -->
    <div v-else-if="mindmapData" class="py-2">
      <!-- Root Application Node -->
      <div class="flex flex-col items-center">
        <button
          type="button"
          @click="emit('navigateToTab', 'about')"
          class="min-w-[160px] max-w-xs px-7 py-3 rounded-xl bg-[#0066B3] hover:bg-[#072B5E] text-white font-bold text-sm tracking-wide shadow-sm transition cursor-pointer text-center"
          title="Buka tab About aplikasi"
        >
          {{ mindmapData.root?.application_name || appName }}
        </button>
        <!-- Vertical Stem from Root -->
        <div class="hidden lg:block w-px h-6 bg-[#CBD5E1]"></div>
      </div>

      <!-- 4-Branch Grid with Tree Connectors -->
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 lg:gap-4 mt-5 lg:mt-0">
        <div
          v-for="(branch, idx) in treeBranches"
          :key="branch.key"
          class="relative flex flex-col items-center"
        >
          <!-- Desktop Horizontal Crossbar + Vertical Drop Stem -->
          <div class="hidden lg:block relative w-full h-5">
            <!-- Horizontal crossbar segment -->
            <div
              class="absolute top-0 h-px bg-[#CBD5E1]"
              :class="[
                idx === 0 ? 'left-1/2 -right-2' : '',
                idx > 0 && idx < treeBranches.length - 1 ? '-left-2 -right-2' : '',
                idx === treeBranches.length - 1 ? '-left-2 right-1/2' : '',
              ]"
            ></div>
            <!-- Vertical drop stem to branch pill -->
            <div class="mx-auto w-px h-5 bg-[#CBD5E1]"></div>
          </div>

          <!-- Branch Category Header Pill -->
          <button
            type="button"
            @click="emit('navigateToTab', branch.tabId)"
            class="w-full py-2.5 px-4 rounded-xl text-xs font-bold tracking-wide transition cursor-pointer text-center"
            :class="branch.headerClass"
            :title="`Kelola ${branch.label}`"
          >
            {{ branch.label }}
          </button>

          <!-- Vertical Connector to Items -->
          <div class="w-px h-4 bg-[#CBD5E1]"></div>

          <!-- Branch Item Nodes -->
          <div v-if="branch.items.length" class="w-full space-y-2.5">
            <button
              v-for="item in branch.items"
              :key="item.id"
              type="button"
              @click="emit('navigateToTab', branch.tabId)"
              class="w-full py-2.5 px-4 rounded-xl bg-[#F8FAFC] hover:bg-blue-50/70 border border-slate-200/80 hover:border-[#0066B3]/40 text-xs font-medium text-slate-700 hover:text-[#0066B3] transition cursor-pointer text-center truncate"
              :title="item.label"
            >
              {{ item.label }}
            </button>
          </div>

          <!-- Empty Branch Node -->
          <button
            v-else
            type="button"
            @click="emit('navigateToTab', branch.tabId)"
            class="w-full py-2.5 px-4 rounded-xl bg-slate-50/60 border border-dashed border-slate-200 text-[11px] font-medium text-slate-400 hover:text-[#0066B3] hover:border-[#0066B3]/40 transition cursor-pointer text-center"
          >
            {{ branch.emptyLabel }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
