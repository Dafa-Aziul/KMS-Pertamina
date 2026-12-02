<script setup lang="ts">
import {
  FolderKanban,
  Layers,
  Building2,
  ClipboardCheck,
  ArrowRight,
  RefreshCw,
  FileCheck2,
  AlertCircle,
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

import { useDashboardQueries } from '~/composables/useDashboardQueries'
import { useSmoothRefresh } from '~/composables/useSmoothRefresh'
import MetricCardsSkeleton from '~/components/skeletons/MetricCardsSkeleton.vue'
import TableSkeleton from '~/components/skeletons/TableSkeleton.vue'
import SkeletonBase from '~/components/skeletons/SkeletonBase.vue'
import BookmarkButton from '~/components/ui/BookmarkButton.vue'

const { useDashboardSummary } = useDashboardQueries()
const {
  data: summaryData,
  isLoading,
  isFetching,
  isError,
  refetch: loadDashboard,
} = useDashboardSummary()

const { isRefreshing, triggerRefresh: handleRefresh } = useSmoothRefresh(loadDashboard)

const summary = computed(() => summaryData.value as DashboardSummary | null)

const pendingApprovalsCount = computed(() => summary.value?.counts?.my_pending_approvals_count ?? 0)
const totalAppsCount = computed(() => summary.value?.counts?.total_applications ?? 0)
const publishedAppsCount = computed(() => summary.value?.counts?.published_applications ?? 0)
const publishedRate = computed(() => {
  if (!totalAppsCount.value) return 0
  return Math.round((publishedAppsCount.value / totalAppsCount.value) * 100)
})
const { triggerAutoTour } = useProductTour()
let hasTriggeredAutoTour = false
watch(
  [isLoading, summary],
  ([loading, data]) => {
    if (!hasTriggeredAutoTour && !loading && data) {
      hasTriggeredAutoTour = true
      triggerAutoTour('dashboard')
    }
  },
  { immediate: true }
)
</script>

<template>
  <div class="page pb-24">
    <!-- Page Heading (Aligned with PREMCO Typography Scale) -->
    <div class="page-heading">
      <div>
        <span class="kicker">DASHBOARD EKSEKUTIF</span>
        <h1 class="page-title text-[1.75rem] font-bold text-slate-900 leading-tight max-[1200px]:text-2xl max-[640px]:text-xl">
          Ringkasan Arsitektur & Pengetahuan Sistem
        </h1>
        <p class="text-[0.95rem] text-slate-500 max-[640px]:text-sm mt-1 leading-normal">
          Pusat kendali siklus hidup aplikasi enterprise, hierarki divisi, serta alur persetujuan dokumen berstandar korporat.
        </p>
      </div>

      <button
        type="button"
        @click="handleRefresh"
        :disabled="isRefreshing"
        class="button button-secondary h-9 w-9 !p-0 rounded-xl shadow-2xs hover:shadow-xs transition flex items-center justify-center cursor-pointer shrink-0"
        :class="{ 'opacity-70 cursor-not-allowed': isRefreshing }"
        title="Muat ulang data"
        aria-label="Muat ulang data"
      >
        <RefreshCw class="w-4 h-4 transition-transform duration-300" :class="{ 'animate-spin': isRefreshing }" />
      </button>
    </div>

    <!-- Slim top loading indicator during background refresh -->
    <div v-if="isFetching || isRefreshing" class="h-1 w-full bg-blue-100/70 overflow-hidden relative rounded-full mb-4">
      <div class="h-full bg-[#0066b3] rounded-full animate-indeterminate"></div>
    </div>

    <!-- WELCOME BANNER (Unified Corporate Porcelain & Pertamina Blue) -->
    <section
      data-tour="dashboard-welcome"
      aria-labelledby="welcome-heading"
      class="relative overflow-hidden rounded-2xl bg-white border border-slate-200/90 shadow-[0_4px_18px_rgba(15,23,42,0.04)] mb-6"
    >
      <!-- Left Structural Pertamina Blue Edge -->
      <div class="absolute inset-y-0 left-0 w-1 bg-[#0066b3]" aria-hidden="true"></div>

      <!-- Subtle Architectural Diagonal Motif (Pertamina Corporate Line Art) -->
      <svg
        class="pointer-events-none absolute right-0 top-0 h-full w-56 text-[#0066b3]/[0.04] select-none"
        viewBox="0 0 220 140"
        fill="none"
        aria-hidden="true"
      >
        <path d="M110 0H154L106 140H62L110 0Z" fill="currentColor" />
        <path d="M172 0H216L168 140H124L172 0Z" fill="currentColor" />
      </svg>

      <div class="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5 pl-6 pr-5 py-5 sm:pl-7 sm:pr-6">
        <!-- Left: Editorial Greeting & User Identity -->
        <div class="min-w-0 flex-1">
          <span class="block text-[11px] font-bold uppercase tracking-[0.1em] text-[#0066b3]">
            KNOWLEDGE MANAGEMENT SYSTEM
          </span>

          <h2
            id="welcome-heading"
            class="mt-1 text-xl sm:text-[1.4rem] font-bold tracking-tight text-slate-900 leading-snug truncate"
          >
            Selamat datang kembali, {{ user?.name || 'Rekan Pengembang' }}
          </h2>

          <p class="mt-1 text-sm text-slate-600 leading-snug">
            Kelola arsitektur, dokumentasi, dan pengetahuan aplikasi enterprise.
          </p>

          <div class="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-600">
            <span class="font-semibold text-slate-800">{{ user?.role_name || user?.role }}</span>
            <span class="text-slate-300" aria-hidden="true">·</span>
            <span class="inline-flex items-center gap-1.5 min-w-0 truncate">
              <Building2 class="h-3.5 w-3.5 text-[#0066b3] shrink-0" aria-hidden="true" />
              <span class="truncate">{{ user?.division || 'IT Digital' }}</span>
            </span>
          </div>
        </div>

        <!-- Right: Unified Telemetry & Primary Action -->
        <div class="shrink-0">
          <!-- Loading State -->
          <div v-if="isLoading && !summary" class="flex items-center gap-4">
            <SkeletonBase class="h-11 w-20 rounded-lg" />
            <SkeletonBase class="h-11 w-24 rounded-lg" />
            <SkeletonBase class="h-10 w-32 rounded-xl" />
          </div>

          <!-- Error State -->
          <div v-else-if="isError && !summary" class="flex flex-wrap items-center gap-3">
            <span class="inline-flex items-center gap-1.5 text-xs font-medium text-[#c8102e]">
              <AlertCircle class="h-4 w-4 shrink-0" aria-hidden="true" />
              Ringkasan gagal dimuat
            </span>
            <button
              type="button"
              @click="handleRefresh"
              class="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0066b3] hover:bg-[#005494] px-4 min-h-[42px] text-[13px] font-semibold text-white transition cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0066b3]"
            >
              <RefreshCw class="h-3.5 w-3.5" aria-hidden="true" />
              <span>Muat Ulang</span>
            </button>
          </div>

          <!-- Live Integrated Summary & Quick Access -->
          <div v-else class="flex flex-wrap items-center gap-5 sm:gap-6">
            <div class="flex items-center gap-5">
              <!-- Published -->
              <div class="min-w-[78px]">
                <span class="block text-xs font-medium text-slate-500 leading-none">Published</span>
                <div class="mt-1.5 flex items-baseline gap-1 leading-none">
                  <span class="text-xl font-bold tabular-nums tracking-tight text-slate-900">{{ publishedAppsCount }}</span>
                  <span class="text-xs font-semibold tabular-nums text-slate-400">/{{ totalAppsCount }}</span>
                </div>
                <div class="mt-1.5 h-1 w-full rounded-full bg-slate-200 overflow-hidden" aria-hidden="true">
                  <div
                    class="h-full rounded-full bg-[#00a859] transition-all duration-300"
                    :style="{ width: `${publishedRate}%` }"
                  ></div>
                </div>
              </div>

              <div class="h-10 w-px bg-slate-200/90" aria-hidden="true"></div>

              <!-- Antrean Review -->
              <NuxtLink
                to="/approvals"
                class="group rounded-xl px-2 py-1 -mx-2 transition hover:bg-slate-50 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0066b3]"
              >
                <span class="block text-xs font-medium text-slate-500 group-hover:text-[#0066b3] leading-none transition-colors">
                  Antrean Review
                </span>
                <div class="mt-1.5 flex items-center gap-1.5 leading-none">
                  <span
                    class="h-2 w-2 rounded-full shrink-0"
                    :class="pendingApprovalsCount > 0 ? 'bg-amber-500' : 'bg-[#00a859]'"
                    aria-hidden="true"
                  ></span>
                  <span
                    class="text-xl font-bold tabular-nums tracking-tight"
                    :class="pendingApprovalsCount > 0 ? 'text-amber-600' : 'text-slate-900'"
                  >
                    {{ pendingApprovalsCount }}
                  </span>
                </div>
              </NuxtLink>
            </div>

            <!-- Primary Quick Access CTA -->
            <NuxtLink
              to="/projects"
              class="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0066b3] hover:bg-[#005494] active:scale-[0.99] px-5 min-h-[42px] text-[13px] font-semibold text-white shadow-xs transition cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0066b3]"
            >
              <span>Buka Proyek</span>
              <ArrowRight class="h-4 w-4" aria-hidden="true" />
            </NuxtLink>
          </div>
        </div>
      </div>
    </section>

    <!-- 4 METRIC KPI CARDS (Frames & Titles Stay Permanently In Place; Only Dynamic Numbers Shimmer) -->
    <div data-tour="dashboard-metrics" class="mb-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <!-- 1. Total Functions / Divisi -->
      <div class="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs transition hover:shadow-md hover:border-blue-300">
        <div class="flex items-start justify-between gap-2.5">
          <div class="min-w-0 flex-1">
            <span class="block text-[11px] font-bold uppercase tracking-wider text-slate-400 truncate">Total Divisi</span>
            <p class="text-xs text-slate-500 mt-0.5 truncate">Fungsi Organisasi</p>
          </div>
          <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#0066b3] border border-blue-100/80 shadow-2xs" aria-hidden="true">
            <Building2 class="h-5 w-5" />
          </div>
        </div>
        <div class="mt-5 flex items-baseline justify-between gap-2">
          <div class="transition-all duration-300" :class="{ 'opacity-40 scale-95': isRefreshing }">
            <SkeletonBase v-if="isLoading && !summary" class="h-8 w-16 rounded-lg" />
            <span v-else class="text-3xl font-extrabold tracking-tight text-slate-900 leading-none">
              {{ summary?.counts?.total_functions ?? 0 }}
            </span>
          </div>
          <span class="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600 shrink-0">
            Nasional
          </span>
        </div>
      </div>

      <!-- 2. Total Proyek -->
      <div class="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs transition hover:shadow-md hover:border-emerald-300">
        <div class="flex items-start justify-between gap-2.5">
          <div class="min-w-0 flex-1">
            <span class="block text-[11px] font-bold uppercase tracking-wider text-slate-400 truncate">Total Proyek</span>
            <p class="text-xs text-slate-500 mt-0.5 truncate">Portofolio Sistem</p>
          </div>
          <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100/80 shadow-2xs" aria-hidden="true">
            <FolderKanban class="h-5 w-5" />
          </div>
        </div>
        <div class="mt-5 flex items-baseline justify-between gap-2">
          <div class="transition-all duration-300" :class="{ 'opacity-40 scale-95': isRefreshing }">
            <SkeletonBase v-if="isLoading && !summary" class="h-8 w-16 rounded-lg" />
            <span v-else class="text-3xl font-extrabold tracking-tight text-slate-900 leading-none">
              {{ summary?.counts?.total_projects ?? 0 }}
            </span>
          </div>
          <span class="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600 shrink-0">
            Kontainer Aktif
          </span>
        </div>
      </div>

      <!-- 3. Total Aplikasi -->
      <div class="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs transition hover:shadow-md hover:border-purple-300">
        <div class="flex items-start justify-between gap-2.5">
          <div class="min-w-0 flex-1">
            <span class="block text-[11px] font-bold uppercase tracking-wider text-slate-400 truncate">Total Aplikasi</span>
            <p class="text-xs text-slate-500 mt-0.5 truncate">Sistem Terdata</p>
          </div>
          <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-purple-50 text-purple-600 border border-purple-100/80 shadow-2xs" aria-hidden="true">
            <Layers class="h-5 w-5" />
          </div>
        </div>
        <div class="mt-5 flex items-baseline justify-between gap-2">
          <div class="transition-all duration-300" :class="{ 'opacity-40 scale-95': isRefreshing }">
            <SkeletonBase v-if="isLoading && !summary" class="h-8 w-16 rounded-lg" />
            <span v-else class="text-3xl font-extrabold tracking-tight text-slate-900 leading-none">
              {{ summary?.counts?.total_applications ?? 0 }}
            </span>
          </div>
          <SkeletonBase v-if="isLoading && !summary" class="h-5 w-20 rounded-full" />
          <span v-else class="inline-flex items-center rounded-full bg-emerald-50 border border-emerald-200/80 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 shrink-0" :class="{ 'opacity-40': isRefreshing }">
            {{ summary?.counts?.published_applications ?? 0 }} Published
          </span>
        </div>
      </div>

      <!-- 4. Antrean Approval -->
      <div class="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs transition hover:shadow-md hover:border-amber-300">
        <div class="flex items-start justify-between gap-2.5">
          <div class="min-w-0 flex-1">
            <span class="block text-[11px] font-bold uppercase tracking-wider text-slate-400 truncate">Approval Inbox</span>
            <p class="text-xs text-slate-500 mt-0.5 truncate">Giliran Review Anda</p>
          </div>
          <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 border border-amber-100/80 shadow-2xs" aria-hidden="true">
            <ClipboardCheck class="h-5 w-5" />
          </div>
        </div>
        <div class="mt-5 flex items-baseline justify-between gap-2">
          <div class="transition-all duration-300" :class="{ 'opacity-40 scale-95': isRefreshing }">
            <SkeletonBase v-if="isLoading && !summary" class="h-8 w-16 rounded-lg" />
            <span
              v-else
              class="text-3xl font-extrabold tracking-tight leading-none"
              :class="summary?.counts?.my_pending_approvals_count ? 'text-amber-600' : 'text-slate-900'"
            >
              {{ summary?.counts?.my_pending_approvals_count ?? 0 }}
            </span>
          </div>
          <SkeletonBase v-if="isLoading && !summary" class="h-5 w-24 rounded-full" />
          <span
            v-else
            class="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold border transition-all duration-300"
            :class="[
              isRefreshing ? 'opacity-40' : 'opacity-100',
              summary?.counts?.my_pending_approvals_count
                ? 'bg-amber-50 border-amber-300 text-amber-800 animate-pulse'
                : 'bg-slate-100 border-slate-200/80 text-slate-600'
            ]"
          >
            {{ summary?.counts?.my_pending_approvals_count ? 'Perlu Tindakan' : 'Selesai Semua' }}
          </span>
        </div>
      </div>
    </div>

    <!-- DISTRIBUSI & STATUS SIKLUS HIDUP -->
    <div class="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
      <!-- Status Pengembangan Aplikasi -->
      <div class="bg-white rounded-2xl p-6 border border-[#eaf1f6] shadow-[0_6px_22px_rgba(23,70,111,0.07)]">
        <h3 class="font-bold text-slate-800 text-sm mb-4">Distribusi Status Aplikasi</h3>
        
        <div v-if="isLoading && !summary" class="space-y-3">
          <div v-for="i in 4" :key="i" class="flex items-center justify-between">
            <SkeletonBase class="h-4 w-28 rounded" />
            <SkeletonBase class="h-4 w-8 rounded" />
          </div>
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
          <div v-for="i in 4" :key="i" class="flex items-center justify-between">
            <SkeletonBase class="h-5 w-24 rounded-full" />
            <SkeletonBase class="h-4 w-12 rounded" />
          </div>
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
              to="/approvals/audit"
              class="flex items-center justify-between p-2.5 rounded-xl bg-white hover:bg-blue-50/50 border border-slate-200/80 text-xs font-semibold text-slate-700 transition"
            >
              <div class="flex items-center gap-2.5">
                <FileCheck2 class="w-4 h-4 text-emerald-600" />
                <span>Buka Audit & Verifikasi</span>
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

    <!-- RECENT APPLICATIONS SECTION (Zebra-Striped & PREMCO Sizing) -->
    <div data-tour="dashboard-activity" class="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden">
      <div class="p-5 border-b border-slate-100 flex items-center justify-between">
        <div class="flex items-center gap-3">
          <div class="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#0066b3] shrink-0">
            <Layers class="h-5 w-5" />
          </div>
          <div>
            <h2 class="font-bold text-slate-900 text-base">Aplikasi Terbaru & Terdaftar</h2>
            <p class="text-xs text-slate-500 mt-0.5">Daftar sistem enterprise dalam cakupan akses divisi Anda</p>
          </div>
        </div>

        <NuxtLink
          to="/projects"
          class="text-sm font-semibold text-[#0066b3] hover:underline flex items-center gap-1.5"
        >
          <span>Lihat Semua</span>
          <ArrowRight class="w-4 h-4" />
        </NuxtLink>
      </div>

      <!-- Recent Applications Body with Transition -->
      <Transition name="fade" mode="out-in">
        <TableSkeleton v-if="isLoading && !summary" key="table-skeleton" :rows="3" :show-header="false" />

        <!-- Empty State -->
        <div
          v-else-if="!summary?.recent_activities?.recent_applications?.length"
          key="table-empty"
          class="py-14 text-center px-4"
        >
          <Layers class="w-10 h-10 text-slate-300 mx-auto mb-2" />
          <h4 class="font-bold text-slate-700 text-sm">Belum Ada Aplikasi Terdaftar</h4>
          <p class="text-xs text-slate-400 max-w-sm mx-auto mt-1">
            Aplikasi yang Anda buat atau ditugaskan kepada Anda akan muncul secara real-time di sini.
          </p>
        </div>

        <!-- Applications List (Alternating Zebra Rows) -->
        <div v-else key="table-list" class="divide-y divide-slate-100 transition-opacity duration-300" :class="{ 'opacity-50 pointer-events-none': isRefreshing }">
          <div
            v-for="(app, idx) in summary.recent_activities.recent_applications"
            :key="app.id"
            class="p-4 px-6 flex items-center justify-between transition"
            :class="idx % 2 === 0 ? 'bg-slate-50/60 hover:bg-blue-50/40' : 'bg-white hover:bg-blue-50/40'"
          >
            <div class="flex items-center gap-3.5">
              <img
                v-if="app.image_url"
                :src="assetUrl(app.image_url)!"
                :alt="app.application_name"
                class="w-11 h-11 aspect-square rounded-xl object-cover border border-slate-200/80 shrink-0"
              />
              <div
                v-else
                class="w-11 h-11 aspect-square rounded-xl bg-blue-50 text-[#0066b3] font-bold text-xs flex items-center justify-center border border-blue-100 shrink-0 shadow-2xs"
              >
                {{ app.application_name?.slice(0, 2).toUpperCase() }}
              </div>
              <div>
                <p class="text-sm font-bold text-slate-900 leading-snug">{{ app.application_name }}</p>
                <p class="text-xs text-slate-500 mt-0.5">
                  Tipe: <span class="font-medium text-slate-700">{{ app.application_type }}</span> • Target: <span class="font-medium text-slate-700">{{ app.approval_tier_target }}</span>
                </p>
              </div>
            </div>

            <div class="flex items-center gap-2.5">
              <StatusBadge :status="app.development_status" />

              <BookmarkButton
                size="sm"
                :item-id="app.id"
                item-type="APPLICATION"
                :meta="{
                  title: app.application_name,
                  description: app.description,
                  status: app.development_status,
                  image_url: app.image_url,
                  project_id: app.project_id,
                  project_name: app.project_name,
                  route: `/applications/${app.id}`,
                }"
              />

              <NuxtLink
                :to="`/applications/${app.id}`"
                class="flex items-center justify-center h-8 w-8 rounded-lg text-slate-500 hover:text-[#0066b3] hover:bg-blue-50 border border-slate-200/60 bg-white transition shadow-2xs"
                title="Buka Aplikasi"
              >
                <ArrowRight class="w-4 h-4" />
              </NuxtLink>
            </div>
          </div>
        </div>
      </Transition>
    </div>
  </div>
</template>
