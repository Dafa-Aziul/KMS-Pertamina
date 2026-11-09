<script setup lang="ts">
import {
  GitBranch,
  Layers,
  Users,
  Zap,
  Cpu,
  FileText,
  ShieldCheck,
  ChevronRight,
  ExternalLink,
  RefreshCw,
} from 'lucide-vue-next'
import StatusBadge from '~/components/ui/StatusBadge.vue'
import EmptyState from '~/components/ui/EmptyState.vue'

const route = useRoute()
import { assetUrl } from '~/composables/useApi'
const { fetchApi } = useApi()

const appsList = ref<any[]>([])
const selectedAppId = ref<string>((route.query.appId as string) || '')
const mindmapData = ref<any>(null)
const isLoadingApps = ref(true)
const isLoadingMindmap = ref(false)
const errorMessage = ref('')

// Active branch filter for focused view
const activeBranch = ref<'ALL' | 'users' | 'features' | 'technology' | 'documents'>('ALL')

const loadApps = async () => {
  isLoadingApps.value = true
  try {
    const res = await fetchApi<any[]>('/applications?limit=100')
    appsList.value = res.data || []
    if (!selectedAppId.value && appsList.value.length) {
      selectedAppId.value = appsList.value[0].id
    }
    if (selectedAppId.value) {
      await loadMindmap()
    }
  } catch (err: any) {
    errorMessage.value = err.message || 'Gagal memuat daftar aplikasi.'
  } finally {
    isLoadingApps.value = false
  }
}

const loadMindmap = async () => {
  if (!selectedAppId.value) return
  isLoadingMindmap.value = true
  errorMessage.value = ''
  try {
    const res = await fetchApi<any>(`/applications/${selectedAppId.value}/mindmap`)
    mindmapData.value = res.data
  } catch (err: any) {
    errorMessage.value = err.message || 'Gagal memuat mindmap aplikasi.'
    mindmapData.value = null
  } finally {
    isLoadingMindmap.value = false
  }
}

watch(selectedAppId, () => {
  loadMindmap()
})

onMounted(loadApps)
</script>

<template>
  <div class="page pb-12">
    <!-- Heading -->
    <div class="page-heading">
      <div>
        <span class="kicker">VISUALISASI SISTEM</span>
        <h1 class="page-title">Virtual Mindmap Arsitektur</h1>
        <p>Pohon keterkaitan dinamis yang diagregasi secara real-time melintasi 4 cabang dokumentasi.</p>
      </div>

      <!-- App Switcher Dropdown -->
      <div class="flex items-center gap-2">
        <select
          v-model="selectedAppId"
          class="h-10 rounded-xl border border-slate-200 bg-white px-3 font-semibold text-xs text-slate-800 shadow-xs outline-none focus:border-[#0066b3] sm:w-72"
        >
          <option v-for="app in appsList" :key="app.id" :value="app.id">
            {{ app.application_name }} ({{ app.project_name }})
          </option>
        </select>

        <button
          @click="loadMindmap"
          :disabled="isLoadingMindmap"
          class="button button-secondary shadow-xs"
        >
          <RefreshCw class="h-3.5 w-3.5" :class="{ 'animate-spin': isLoadingMindmap }" />
          <span>Refresh</span>
        </button>
      </div>
    </div>

    <!-- Error Banner -->
    <div
      v-if="errorMessage"
      class="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700"
    >
      {{ errorMessage }}
    </div>

    <!-- Loading Skeleton -->
    <div v-if="isLoadingMindmap" class="h-96 animate-pulse rounded-2xl bg-white p-8 border border-slate-100 flex items-center justify-center">
      <div class="text-center text-xs text-slate-400">
        <GitBranch class="h-8 w-8 text-[#0066b3] animate-spin mx-auto mb-2" />
        <p>Mengagregasi node relasi 4 cabang mindmap...</p>
      </div>
    </div>

    <!-- Mindmap View -->
    <template v-else-if="mindmapData">
      <!-- Root Application Card -->
      <div class="mb-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 rounded-2xl border border-blue-200 bg-[#004B87] p-6 text-white shadow-xl">
        <div class="flex items-center gap-4">
          <img
            v-if="mindmapData.root.image_url"
            :src="assetUrl(mindmapData.root.image_url)!"
            :alt="mindmapData.root.application_name"
            class="h-14 w-14 aspect-square rounded-2xl object-cover bg-white shadow-md shrink-0"
          />
          <div
            v-else
            class="grid h-14 w-14 aspect-square place-items-center rounded-2xl bg-white text-base font-black text-[#0066b3] shadow-md shrink-0"
          >
            {{ initials(mindmapData.root.application_name) }}
          </div>
          <div>
            <div class="flex items-center gap-2 mb-1">
              <span class="rounded bg-white/20 px-2 py-0.5 text-[10px] font-bold text-white uppercase tracking-wider">
                Root System
              </span>
              <span class="text-blue-200 text-xs">•</span>
              <span class="text-xs font-semibold text-blue-100">
                Versi {{ mindmapData.root.version?.version_number || '1.0.0' }}
              </span>
            </div>
            <h2 class="text-xl font-bold tracking-tight text-white">{{ mindmapData.root.application_name }}</h2>
            <p class="text-xs text-blue-200 mt-0.5">
              Proyek: {{ mindmapData.root.project_name }} • Divisi: {{ mindmapData.root.division }}
            </p>
          </div>
        </div>

        <NuxtLink
          :to="`/applications/${selectedAppId}`"
          class="flex items-center gap-1.5 rounded-xl bg-white/15 px-4 py-2 text-xs font-bold text-white backdrop-blur-xs hover:bg-white/25 transition"
        >
          <span>Detail Dokumentasi</span>
          <ExternalLink class="h-3.5 w-3.5" />
        </NuxtLink>
      </div>

      <!-- Branch Filter Tabs -->
      <div class="mb-6 flex gap-2 overflow-x-auto pb-1">
        <button
          @click="activeBranch = 'ALL'"
          class="rounded-xl px-4 py-2 text-xs font-bold transition"
          :class="activeBranch === 'ALL' ? 'bg-[#0066b3] text-white shadow-sm' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'"
        >
          Semua Cabang (4)
        </button>

        <button
          @click="activeBranch = 'users'"
          class="flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition"
          :class="activeBranch === 'users' ? 'bg-[#0066b3] text-white shadow-sm' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'"
        >
          <Users class="h-3.5 w-3.5" />
          <span>Users & Roles ({{ mindmapData.branches?.users?.length || 0 }})</span>
        </button>

        <button
          @click="activeBranch = 'features'"
          class="flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition"
          :class="activeBranch === 'features' ? 'bg-[#0066b3] text-white shadow-sm' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'"
        >
          <Zap class="h-3.5 w-3.5" />
          <span>Features & Flows ({{ mindmapData.branches?.features?.length || 0 }})</span>
        </button>

        <button
          @click="activeBranch = 'technology'"
          class="flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition"
          :class="activeBranch === 'technology' ? 'bg-[#0066b3] text-white shadow-sm' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'"
        >
          <Cpu class="h-3.5 w-3.5" />
          <span>Technology Stacks</span>
        </button>

        <button
          @click="activeBranch = 'documents'"
          class="flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition"
          :class="activeBranch === 'documents' ? 'bg-[#0066b3] text-white shadow-sm' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'"
        >
          <FileText class="h-3.5 w-3.5" />
          <span>Documents & SHA-256 ({{ mindmapData.branches?.documents?.length || 0 }})</span>
        </button>
      </div>

      <!-- 4 BRANCHES GRID -->
      <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
        <!-- Branch 1: Users & Roles -->
        <div
          v-if="activeBranch === 'ALL' || activeBranch === 'users'"
          class="rounded-2xl border border-[#eaf1f6] bg-white p-5 shadow-[0_6px_22px_rgba(23,70,111,0.07)]"
        >
          <div class="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
            <h3 class="flex items-center gap-2 font-bold text-slate-800 text-sm">
              <Users class="h-4 w-4 text-[#0066b3]" />
              <span>Cabang 1: Peran Pengguna (Roles)</span>
            </h3>
            <span class="rounded bg-blue-50 px-2 py-0.5 text-xs font-bold text-[#0066b3]">
              {{ mindmapData.branches?.users?.length || 0 }} Role
            </span>
          </div>

          <div v-if="!mindmapData.branches?.users?.length" class="py-8 text-center text-xs text-slate-400">
            Belum ada role aplikasi yang didefinisikan.
          </div>

          <div v-else class="space-y-2.5">
            <div
              v-for="role in mindmapData.branches.users"
              :key="role.id"
              class="rounded-xl border border-slate-100 bg-slate-50/60 p-3.5"
            >
              <div class="flex items-center justify-between">
                <span class="text-xs font-bold text-slate-800">{{ role.name }}</span>
                <span v-if="role.access_level" class="rounded bg-blue-100/60 px-2 py-0.5 font-mono text-[9px] font-bold text-[#0066b3]">
                  {{ role.access_level }}
                </span>
              </div>
              <p v-if="role.description" class="mt-1 text-[11px] text-slate-500">
                {{ role.description }}
              </p>
            </div>
          </div>
        </div>

        <!-- Branch 2: Features & Flows -->
        <div
          v-if="activeBranch === 'ALL' || activeBranch === 'features'"
          class="rounded-2xl border border-[#eaf1f6] bg-white p-5 shadow-[0_6px_22px_rgba(23,70,111,0.07)]"
        >
          <div class="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
            <h3 class="flex items-center gap-2 font-bold text-slate-800 text-sm">
              <Zap class="h-4 w-4 text-amber-500" />
              <span>Cabang 2: Fitur & Modul Fungsional</span>
            </h3>
            <span class="rounded bg-amber-50 px-2 py-0.5 text-xs font-bold text-amber-700">
              {{ mindmapData.branches?.features?.length || 0 }} Fitur
            </span>
          </div>

          <div v-if="!mindmapData.branches?.features?.length" class="py-8 text-center text-xs text-slate-400">
            Belum ada fitur sistem yang didokumentasikan.
          </div>

          <div v-else class="space-y-3">
            <div
              v-for="feat in mindmapData.branches.features"
              :key="feat.id"
              class="rounded-xl border border-slate-100 bg-slate-50/60 p-3.5"
            >
              <h4 class="text-xs font-bold text-slate-800">{{ feat.name }}</h4>
              <p class="mt-1 text-[11px] text-slate-500">{{ feat.description }}</p>

              <!-- Relasi Roles yang berhak -->
              <div v-if="feat.allowed_roles?.length" class="mt-2.5 flex flex-wrap items-center gap-1.5">
                <span class="text-[10px] text-slate-400">Akses:</span>
                <span
                  v-for="r in feat.allowed_roles"
                  :key="r.id"
                  class="rounded bg-white border border-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700"
                >
                  {{ r.name }}
                </span>
              </div>
            </div>
          </div>
        </div>

        <!-- Branch 3: Technology Stacks -->
        <div
          v-if="activeBranch === 'ALL' || activeBranch === 'technology'"
          class="rounded-2xl border border-[#eaf1f6] bg-white p-5 shadow-[0_6px_22px_rgba(23,70,111,0.07)]"
        >
          <div class="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
            <h3 class="flex items-center gap-2 font-bold text-slate-800 text-sm">
              <Cpu class="h-4 w-4 text-purple-600" />
              <span>Cabang 3: Komponen Teknologi</span>
            </h3>
            <span class="rounded bg-purple-50 px-2 py-0.5 text-xs font-bold text-purple-700">
              Stack Arsitektur
            </span>
          </div>

          <div v-if="!mindmapData.branches?.technology" class="py-8 text-center text-xs text-slate-400">
            Belum ada stack teknologi yang dicatat.
          </div>

          <div v-else class="space-y-3">
            <div
              v-for="(techs, cat) in mindmapData.branches.technology"
              :key="cat"
              class="rounded-xl border border-purple-100 bg-purple-50/30 p-3.5"
            >
              <h5 class="font-bold text-xs uppercase tracking-wider text-purple-900 mb-2">
                {{ cat }}
              </h5>
              <div class="flex flex-wrap gap-1.5">
                <span
                  v-for="t in techs"
                  :key="t.id"
                  class="rounded-lg bg-white border border-purple-200 px-2.5 py-1 text-xs font-semibold text-slate-700 shadow-xs"
                >
                  {{ t.name }} <span v-if="t.value" class="text-purple-600 font-mono text-[10px]">({{ t.value }})</span>
                </span>
              </div>
            </div>
          </div>
        </div>

        <!-- Branch 4: Documents & SHA-256 -->
        <div
          v-if="activeBranch === 'ALL' || activeBranch === 'documents'"
          class="rounded-2xl border border-[#eaf1f6] bg-white p-5 shadow-[0_6px_22px_rgba(23,70,111,0.07)]"
        >
          <div class="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
            <h3 class="flex items-center gap-2 font-bold text-slate-800 text-sm">
              <FileText class="h-4 w-4 text-emerald-600" />
              <span>Cabang 4: Dokumen & Sidik Jari Kriptografi</span>
            </h3>
            <span class="rounded bg-emerald-50 px-2 py-0.5 text-xs font-bold text-emerald-700">
              {{ mindmapData.branches?.documents?.length || 0 }} Berkas
            </span>
          </div>

          <div v-if="!mindmapData.branches?.documents?.length" class="py-8 text-center text-xs text-slate-400">
            Belum ada dokumen yang terdaftar.
          </div>

          <div v-else class="space-y-3">
            <div
              v-for="doc in mindmapData.branches.documents"
              :key="doc.id"
              class="rounded-xl border border-slate-100 bg-slate-50/60 p-3.5"
            >
              <div class="flex items-center justify-between">
                <h4 class="text-xs font-bold text-slate-800">{{ doc.document_name }}</h4>
                <span class="rounded bg-emerald-100/60 px-2 py-0.5 font-mono text-[9px] font-bold text-emerald-700">
                  {{ doc.category }}
                </span>
              </div>

              <!-- Cryptographic SHA-256 Hash Display -->
              <div v-if="doc.file_hash" class="mt-2 flex items-center gap-1.5 font-mono text-[9px] text-slate-500">
                <ShieldCheck class="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                <span class="truncate rounded bg-white border border-slate-200 px-2 py-0.5 max-w-xs" :title="doc.file_hash">
                  {{ doc.file_hash.slice(0, 24) }}...
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>

