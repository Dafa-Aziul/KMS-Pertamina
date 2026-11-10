<script setup lang="ts">
import {
  FolderKanban,
  Layers,
  Building2,
  ClipboardCheck,
  ArrowRight,
  RefreshCw,
  GitBranch,
  FileCheck2,
  Clock,
} from 'lucide-vue-next'

const { user } = useAuth()
const { fetchApi } = useApi()
import { assetUrl } from '~/composables/useApi'

interface DashboardSummary {
  counts: {
    total_functions: number
    total_projects: number
    total_applications: number
    published_applications: number
    total_documents: number
    my_pending_approvals_count: number
    unread_notifications_count: number
  }
  distributions: {
    applications_by_development_status: Record<string, number>
    applications_by_approval_tier_target: Record<string, number>
    applications_by_type: Record<string, number>
    versions_by_status: Record<string, number>
  }
  recent_activities: {
    recent_applications: any[]
    recent_approval_logs: any[]
  }
}

const summary = useState<DashboardSummary | null>('cached_dashboard_summary', () => null)
const isLoading = ref(summary.value === null)

const loadDashboard = async () => {
  isLoading.value = true
  try {
    const res = await fetchApi<DashboardSummary>('/dashboard/summary')
    if (res.success && res.data) {
      summary.value = res.data
    }
  } catch (err) {
    console.error('Gagal mengambil data summary dashboard:', err)
  } finally {
    isLoading.value = false
  }
}

onMounted(async () => {
  await loadDashboard()
})
</script>

<template>
  <div class="page pb-12">
    <!-- Page Heading -->
    <div class="page-heading">
      <div>
        <span class="kicker">DASHBOARD EKSEKUTIF</span>
        <h1 class="page-title">Ringkasan Arsitektur & Pengetahuan Sistem</h1>
        <p>Pantau seluruh siklus hidup aplikasi enterprise, hierarki divisi, dan antrean persetujuan dokumen.</p>
      </div>

      <button
        @click="loadDashboard"
        :disabled="isLoading"
        class="button button-secondary shadow-sm"
      >
        <RefreshCw class="w-3.5 h-3.5" :class="{ 'animate-spin': isLoading }" />
        <span>Segarkan Data</span>
      </button>
    </div>

    <!-- Slim top loading indicator during refresh -->
    <div v-if="isLoading" class="h-1 w-full bg-blue-100/70 overflow-hidden relative rounded-full mb-4">
      <div class="h-full bg-[#0066b3] rounded-full animate-indeterminate"></div>
    </div>

    <!-- HERO BANNER FIGMA STYLE (Solid #0066B3, Zero Gradient) -->
    <div class="hero">
      <span class="uppercase tracking-widest font-bold text-[10px] opacity-90">
        Enterprise Knowledge Architecture • Pertamina KMS v2.0
      </span>
      <div role="heading" class="text-2xl font-bold mt-2">
        Selamat datang kembali, {{ user?.name || 'Rekan Pengembang' }}
      </div>
      <p class="max-w-2xl text-blue-100 text-xs mt-1">
        Anda terdaftar pada Divisi <strong>{{ user?.division || 'IT Digital' }}</strong> dengan peran sebagai <strong>{{ user?.role_name || user?.role }}</strong>. Semua aksi dokumentasi terlindungi oleh tanda tangan audit HMAC-SHA256.
      </p>

      <div class="hero-stats">
        <span>Divisi: {{ user?.division || 'IT Digital' }}</span>
        <span>Status: Sesi Aktif PBAC</span>
        <span>Sinkronisasi: Database Real-Time</span>
      </div>
    </div>

    <!-- METRIC KPI CARDS -->
    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
      <!-- 1. Total Functions / Divisi -->
      <div class="bg-white rounded-2xl p-5 border border-[#eaf1f6] shadow-[0_6px_22px_rgba(23,70,111,0.07)] transition hover:shadow-[0_12px_28px_rgba(23,70,111,0.13)]">
        <div class="flex items-center justify-between">
          <span class="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Total Divisi</span>
          <div class="w-9 h-9 rounded-xl bg-blue-50 text-[#0066b3] flex items-center justify-center">
            <Building2 class="w-4 h-4" />
          </div>
        </div>
        <div class="mt-3">
          <div v-if="isLoading && !summary" class="h-8 w-16 bg-slate-100 animate-pulse rounded-lg mb-1"></div>
          <p v-else class="text-2xl font-black text-slate-800 tracking-tight">
            {{ summary?.counts?.total_functions ?? 0 }}
          </p>
          <p class="text-[11px] text-slate-400 mt-0.5">Struktur fungsi organisasi</p>
        </div>
      </div>

      <!-- 2. Total Projects -->
      <div class="bg-white rounded-2xl p-5 border border-[#eaf1f6] shadow-[0_6px_22px_rgba(23,70,111,0.07)] transition hover:shadow-[0_12px_28px_rgba(23,70,111,0.13)]">
        <div class="flex items-center justify-between">
          <span class="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Total Proyek</span>
          <div class="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <FolderKanban class="w-4 h-4" />
          </div>
        </div>
        <div class="mt-3">
          <div v-if="isLoading && !summary" class="h-8 w-16 bg-slate-100 animate-pulse rounded-lg mb-1"></div>
          <p v-else class="text-2xl font-black text-slate-800 tracking-tight">
            {{ summary?.counts?.total_projects ?? 0 }}
          </p>
          <p class="text-[11px] text-slate-400 mt-0.5">Kontainer portofolio sistem</p>
        </div>
      </div>

      <!-- 3. Total Applications -->
      <div class="bg-white rounded-2xl p-5 border border-[#eaf1f6] shadow-[0_6px_22px_rgba(23,70,111,0.07)] transition hover:shadow-[0_12px_28px_rgba(23,70,111,0.13)]">
        <div class="flex items-center justify-between">
          <span class="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Total Aplikasi</span>
          <div class="w-9 h-9 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
            <Layers class="w-4 h-4" />
          </div>
        </div>
        <div class="mt-3">
          <div v-if="isLoading && !summary" class="h-8 w-16 bg-slate-100 animate-pulse rounded-lg mb-1"></div>
          <p v-else class="text-2xl font-black text-slate-800 tracking-tight">
            {{ summary?.counts?.total_applications ?? 0 }}
          </p>
          <p class="text-[11px] text-slate-400 mt-0.5">
            {{ summary?.counts?.published_applications ?? 0 }} sudah terpublikasi
          </p>
        </div>
      </div>

      <!-- 4. Antrean Approval -->
      <div class="bg-white rounded-2xl p-5 border border-[#eaf1f6] shadow-[0_6px_22px_rgba(23,70,111,0.07)] transition hover:shadow-[0_12px_28px_rgba(23,70,111,0.13)]">
        <div class="flex items-center justify-between">
          <span class="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Giliran Approval Saya</span>
          <div class="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
            <ClipboardCheck class="w-4 h-4" />
          </div>
        </div>
        <div class="mt-3">
          <div v-if="isLoading && !summary" class="h-8 w-16 bg-slate-100 animate-pulse rounded-lg mb-1"></div>
          <p v-else class="text-2xl font-black text-slate-800 tracking-tight">
            {{ summary?.counts?.my_pending_approvals_count ?? 0 }}
          </p>
          <p class="text-[11px] mt-0.5" :class="summary?.counts?.my_pending_approvals_count ? 'text-amber-600 font-semibold' : 'text-slate-400'">
            {{ summary?.counts?.my_pending_approvals_count ? 'Memerlukan tindakan segera' : 'Semua dokumen telah ditinjau' }}
          </p>
        </div>
      </div>
    </div>

    <!-- DISTRIBUSI & STATUS SIKLUS HIDUP -->
    <div class="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
      <!-- Status Pengembangan Aplikasi -->
      <div class="bg-white rounded-2xl p-6 border border-[#eaf1f6] shadow-[0_6px_22px_rgba(23,70,111,0.07)]">
        <h3 class="font-bold text-slate-800 text-sm mb-4">Distribusi Status Aplikasi</h3>
        
        <div v-if="isLoading && !summary" class="space-y-3">
          <div v-for="i in 4" :key="i" class="h-6 bg-slate-100 animate-pulse rounded"></div>
        </div>

        <div v-else class="space-y-3">
          <div class="flex items-center justify-between text-xs">
            <span class="flex items-center gap-2 text-slate-600">
              <span class="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
              Production
            </span>
            <span class="font-bold text-slate-800">
              {{ summary?.distributions?.applications_by_development_status?.PRODUCTION ?? 0 }}
            </span>
          </div>

          <div class="flex items-center justify-between text-xs">
            <span class="flex items-center gap-2 text-slate-600">
              <span class="w-2.5 h-2.5 rounded-full bg-blue-500"></span>
              Development
            </span>
            <span class="font-bold text-slate-800">
              {{ summary?.distributions?.applications_by_development_status?.DEVELOPMENT ?? 0 }}
            </span>
          </div>

          <div class="flex items-center justify-between text-xs">
            <span class="flex items-center gap-2 text-slate-600">
              <span class="w-2.5 h-2.5 rounded-full bg-amber-500"></span>
              Maintenance
            </span>
            <span class="font-bold text-slate-800">
              {{ summary?.distributions?.applications_by_development_status?.MAINTENANCE ?? 0 }}
            </span>
          </div>

          <div class="flex items-center justify-between text-xs">
            <span class="flex items-center gap-2 text-slate-600">
              <span class="w-2.5 h-2.5 rounded-full bg-slate-400"></span>
              Deprecated
            </span>
            <span class="font-bold text-slate-800">
              {{ summary?.distributions?.applications_by_development_status?.DEPRECATED ?? 0 }}
            </span>
          </div>
        </div>
      </div>

      <!-- Pipeline Status Versi Dokumentasi -->
      <div class="bg-white rounded-2xl p-6 border border-[#eaf1f6] shadow-[0_6px_22px_rgba(23,70,111,0.07)]">
        <h3 class="font-bold text-slate-800 text-sm mb-4">Pipeline Status Versi</h3>
        
        <div v-if="isLoading && !summary" class="space-y-3">
          <div v-for="i in 4" :key="i" class="h-6 bg-slate-100 animate-pulse rounded"></div>
        </div>

        <div v-else class="space-y-3">
          <div class="flex items-center justify-between text-xs">
            <span class="badge badge-green">PUBLISHED</span>
            <span class="font-bold text-slate-800">
              {{ summary?.distributions?.versions_by_status?.PUBLISHED ?? 0 }} Versi
            </span>
          </div>

          <div class="flex items-center justify-between text-xs">
            <span class="badge badge-amber">IN_REVIEW</span>
            <span class="font-bold text-slate-800">
              {{ summary?.distributions?.versions_by_status?.IN_REVIEW ?? 0 }} Versi
            </span>
          </div>

          <div class="flex items-center justify-between text-xs">
            <span class="badge badge-blue">DRAFT</span>
            <span class="font-bold text-slate-800">
              {{ summary?.distributions?.versions_by_status?.DRAFT ?? 0 }} Versi
            </span>
          </div>

          <div class="flex items-center justify-between text-xs">
            <span class="badge badge-red">REJECTED</span>
            <span class="font-bold text-slate-800">
              {{ summary?.distributions?.versions_by_status?.REJECTED ?? 0 }} Versi
            </span>
          </div>
        </div>
      </div>

      <!-- Quick Actions Panel -->
      <div class="bg-white rounded-2xl p-6 border border-[#eaf1f6] shadow-[0_6px_22px_rgba(23,70,111,0.07)] flex flex-col justify-between">
        <div>
          <h3 class="font-bold text-[#072b5e] text-sm mb-1">Aksi Cepat Sistem</h3>
          <p class="text-xs text-slate-500 mb-4">Pintas navigasi ke modul yang paling sering digunakan.</p>
          
          <div class="space-y-2">
            <NuxtLink
              to="/projects"
              class="flex items-center justify-between p-2.5 rounded-xl bg-white hover:bg-blue-50/50 border border-slate-200/80 text-xs font-semibold text-slate-700 transition"
            >
              <div class="flex items-center gap-2.5">
                <FolderKanban class="w-4 h-4 text-[#0066b3]" />
                <span>Jelajahi Direktori Proyek</span>
              </div>
              <ArrowRight class="w-3.5 h-3.5 text-slate-400" />
            </NuxtLink>

            <NuxtLink
              to="/approvals"
              class="flex items-center justify-between p-2.5 rounded-xl bg-white hover:bg-blue-50/50 border border-slate-200/80 text-xs font-semibold text-slate-700 transition"
            >
              <div class="flex items-center gap-2.5">
                <ClipboardCheck class="w-4 h-4 text-amber-600" />
                <span>Buka Approval Inbox</span>
              </div>
              <ArrowRight class="w-3.5 h-3.5 text-slate-400" />
            </NuxtLink>

            <NuxtLink
              to="/mindmap"
              class="flex items-center justify-between p-2.5 rounded-xl bg-white hover:bg-blue-50/50 border border-slate-200/80 text-xs font-semibold text-slate-700 transition"
            >
              <div class="flex items-center gap-2.5">
                <GitBranch class="w-4 h-4 text-purple-600" />
                <span>Buka Virtual Mindmap</span>
              </div>
              <ArrowRight class="w-3.5 h-3.5 text-slate-400" />
            </NuxtLink>
          </div>
        </div>

        <div class="mt-4 pt-3 border-t border-slate-100 text-[10px] text-slate-400 flex items-center justify-between">
          <span>KMS Security Shield</span>
          <span class="text-emerald-600 font-semibold flex items-center gap-1">
            <FileCheck2 class="w-3 h-3" /> HMAC-SHA256 Aktif
          </span>
        </div>
      </div>
    </div>

    <!-- RECENT APPLICATIONS SECTION -->
    <div class="bg-white rounded-2xl border border-[#eaf1f6] shadow-[0_6px_22px_rgba(23,70,111,0.07)] overflow-hidden">
      <div class="p-5 border-b border-slate-100 flex items-center justify-between">
        <div>
          <h3 class="font-bold text-slate-800 text-sm">Aplikasi Terbaru & Terdaftar</h3>
          <p class="text-xs text-slate-400 mt-0.5">Daftar sistem enterprise dalam cakupan akses divisi Anda</p>
        </div>

        <NuxtLink
          to="/projects"
          class="text-xs font-semibold text-[#0066b3] hover:underline flex items-center gap-1"
        >
          <span>Lihat Semua</span>
          <ArrowRight class="w-3.5 h-3.5" />
        </NuxtLink>
      </div>

      <!-- Shimmer Placeholder -->
      <div v-if="isLoading && !summary" class="p-6 space-y-4">
        <div v-for="i in 3" :key="i" class="h-12 bg-slate-100 animate-pulse rounded-xl"></div>
      </div>

      <!-- Empty State -->
      <div
        v-else-if="!summary?.recent_activities?.recent_applications?.length"
        class="py-14 text-center px-4"
      >
        <Layers class="w-10 h-10 text-slate-300 mx-auto mb-2" />
        <h4 class="font-bold text-slate-700 text-sm">Belum Ada Aplikasi Terdaftar</h4>
        <p class="text-xs text-slate-400 max-w-sm mx-auto mt-1">
          Aplikasi yang Anda buat atau ditugaskan kepada Anda akan muncul secara real-time di sini.
        </p>
      </div>

      <!-- Applications List -->
      <div v-else class="divide-y divide-slate-100">
        <div
          v-for="app in summary.recent_activities.recent_applications"
          :key="app.id"
          class="p-4 px-6 flex items-center justify-between hover:bg-slate-50/80 transition"
        >
          <div class="flex items-center gap-3.5">
            <img
              v-if="app.image_url"
              :src="assetUrl(app.image_url)!"
              :alt="app.application_name"
              class="w-10 h-10 aspect-square rounded-xl object-cover border border-slate-100 shrink-0"
            />
            <div
              v-else
              class="w-10 h-10 aspect-square rounded-xl bg-blue-50 text-[#0066b3] font-bold text-xs flex items-center justify-center border border-blue-100 shrink-0"
            >
              {{ app.application_name?.slice(0, 2).toUpperCase() }}
            </div>
            <div>
              <p class="text-xs font-bold text-slate-800">{{ app.application_name }}</p>
              <p class="text-[11px] text-slate-400">
                Tipe: {{ app.application_type }} • Target: {{ app.approval_tier_target }}
              </p>
            </div>
          </div>

          <div class="flex items-center gap-3">
            <span
              class="badge"
              :class="{
                'badge-green': app.development_status === 'PRODUCTION',
                'badge-blue': app.development_status === 'DEVELOPMENT',
                'badge-amber': app.development_status === 'MAINTENANCE',
                'badge-gray': app.development_status === 'DEPRECATED'
              }"
            >
              {{ app.development_status }}
            </span>

            <NuxtLink
              :to="`/applications/${app.id}`"
              class="p-2 rounded-lg text-slate-400 hover:text-[#0066b3] hover:bg-blue-50 transition"
              title="Buka Aplikasi"
            >
              <ArrowRight class="w-4 h-4" />
            </NuxtLink>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
