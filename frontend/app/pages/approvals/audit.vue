<script setup lang="ts">
import {
  ShieldCheck,
  ShieldAlert,
  Search,
  CheckCircle2,
  RefreshCw,
  FileCode,
  Hash,
  Clock,
  Layers,
} from 'lucide-vue-next'
import StatusBadge from '~/components/ui/StatusBadge.vue'
import EmptyState from '~/components/ui/EmptyState.vue'

const { fetchApi } = useApi()
const { isSuperAdmin, hasPermission } = useAuth()

import { useApprovalQueries } from '~/composables/useApprovalQueries'
import { useSmoothRefresh } from '~/composables/useSmoothRefresh'

const canViewAudit = computed(() => {
  if (isSuperAdmin.value) return true
  return hasPermission('APPROVAL_VIEW_LOGS') || hasPermission('APPROVAL_VERIFY_INTEGRITY')
})

const actionFilter = ref<'ALL' | 'APPROVED' | 'REJECTED'>('ALL')
const { useApprovalLogs } = useApprovalQueries()

// TanStack Query for Audit Logs with keepPreviousData
const {
  data: auditLogsData,
  isLoading,
  isFetching,
  error: auditError,
  refetch: loadLogs,
} = useApprovalLogs(actionFilter, { enabled: canViewAudit })

const { triggerAutoTour } = useProductTour()
let hasTriggeredAutoTour = false
watch(
  [isLoading, canViewAudit],
  ([loading, allowed]) => {
    if (!hasTriggeredAutoTour && allowed && !loading) {
      hasTriggeredAutoTour = true
      triggerAutoTour('audit')
    }
  },
  { immediate: true }
)

const { isRefreshing, triggerRefresh: handleRefresh } = useSmoothRefresh(loadLogs)

const auditLogs = computed(() => auditLogsData.value || [])
const errorMessage = computed(() => auditError.value ? (auditError.value as any).message || 'Gagal memuat log audit kriptografi.' : '')

// Verification State
const isVerifying = ref<string | null>(null)
const verifyResult = ref<any>(null)
const showVerifyModal = ref(false)

const isResultVerified = computed(() => {
  if (!verifyResult.value) return false
  return Boolean(
    verifyResult.value.is_verified ||
    verifyResult.value.is_valid ||
    verifyResult.value.integrity_status === 'INTEGRITY_VALID'
  )
})

const recordedContentHash = computed(() => {
  if (!verifyResult.value) return ''
  return (
    verifyResult.value.cryptographic_check?.recorded_content_hash ||
    verifyResult.value.recorded_hash ||
    ''
  )
})

const liveContentHash = computed(() => {
  if (!verifyResult.value) return ''
  return (
    verifyResult.value.cryptographic_check?.live_content_hash ||
    verifyResult.value.current_hash ||
    ''
  )
})

const approvalCode = computed(() => {
  if (!verifyResult.value) return ''
  const code = verifyResult.value.cryptographic_check?.latest_approval_code || ''
  const tier = verifyResult.value.cryptographic_check?.latest_approved_tier || ''
  return code ? `${code} (${tier})` : ''
})

// loadLogs handled by TanStack Query

const runVerification = async (versionId: string) => {
  isVerifying.value = versionId
  try {
    const res = await fetchApi<any>(`/approvals/${versionId}/verify`)
    verifyResult.value = res.data
    showVerifyModal.value = true
  } catch (err: any) {
    alert(err.message || 'Gagal memverifikasi keaslian kriptografi versi.')
  } finally {
    isVerifying.value = null
  }
}

// Auto-fetched by TanStack Query useQuery
</script>

<template>
  <div class="page pb-12">
    <!-- Page Heading (PREMCO Typography Scale) -->
    <div class="page-heading">
      <div>
        <span class="kicker">KEAMANAN & INTEGRITAS</span>
        <h1 class="page-title text-[1.75rem] font-bold text-slate-900 leading-tight max-[1200px]:text-2xl max-[640px]:text-xl">
          Audit & Verifikasi Kriptografi
        </h1>
        <p class="text-[0.95rem] text-slate-500 max-[640px]:text-sm mt-1 leading-normal">
          Jejak audit permanen tidak dapat diubah (immutable) yang ditandatangani dengan algoritma HMAC-SHA256.
        </p>
      </div>

      <button
        v-if="canViewAudit"
        type="button"
        @click="handleRefresh"
        :disabled="isRefreshing"
        class="button button-secondary h-9 w-9 !p-0 rounded-xl shadow-2xs hover:shadow-xs transition flex items-center justify-center cursor-pointer shrink-0"
        :class="{ 'opacity-70 cursor-not-allowed': isRefreshing }"
        title="Muat ulang data audit"
        aria-label="Muat ulang data audit"
      >
        <RefreshCw class="h-4 w-4 transition-transform duration-300" :class="{ 'animate-spin': isRefreshing }" />
      </button>
    </div>

    <!-- Restricted Access State (PBAC Guard) -->
    <div
      v-if="!canViewAudit"
      class="rounded-2xl border border-[#eaf1f6] bg-white shadow-[0_6px_22px_rgba(23,70,111,0.07)]"
    >
      <EmptyState
        :icon="ShieldAlert"
        title="Akses Terbatas"
        description="Akun Anda tidak memiliki wewenang untuk melihat log audit dan verifikasi integritas kriptografi."
      >
        <NuxtLink to="/dashboard" class="button button-primary text-xs mt-3 inline-flex">
          Kembali ke Dashboard
        </NuxtLink>
      </EmptyState>
    </div>

    <template v-else>
      <!-- Filter Action Buttons (Uniform h-9) -->
      <div data-tour="audit-filter-tabs" class="mb-5 flex flex-wrap gap-2 border-b border-slate-100 pb-3.5">
      <button
        @click="actionFilter = 'ALL'"
        class="h-9 px-4 rounded-xl text-xs font-semibold transition cursor-pointer"
        :class="actionFilter === 'ALL' ? 'bg-[#0066b3] text-white shadow-xs' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'"
      >
        Semua Aksi
      </button>
      <button
        @click="actionFilter = 'APPROVED'"
        class="h-9 px-4 rounded-xl text-xs font-semibold transition cursor-pointer"
        :class="actionFilter === 'APPROVED' ? 'bg-emerald-600 text-white shadow-xs' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'"
      >
        Disetujui (APPROVED)
      </button>
      <button
        @click="actionFilter = 'REJECTED'"
        class="h-9 px-4 rounded-xl text-xs font-semibold transition cursor-pointer"
        :class="actionFilter === 'REJECTED' ? 'bg-red-600 text-white shadow-xs' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'"
      >
        Ditolak (REJECTED)
      </button>
    </div>

    <!-- Alert / Error -->
    <div
      v-if="errorMessage"
      class="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700"
    >
      {{ errorMessage }}
    </div>

    <!-- Loading Skeleton -->
    <!-- Slim top loading indicator during filter / pagination background fetch -->
    <div v-if="isFetching" class="h-1 w-full bg-blue-100/70 overflow-hidden relative rounded-full mb-4">
      <div class="h-full bg-[#0066b3] rounded-full animate-indeterminate"></div>
    </div>

    <!-- Loading Skeleton (Initial Load Only) -->
    <div v-if="isLoading && !auditLogs.length" class="space-y-3 min-h-[240px]">
      <div v-for="i in 5" :key="i" class="h-20 animate-pulse rounded-2xl bg-white border border-[#eaf1f6]"></div>
    </div>

    <!-- Empty State -->
    <div
      v-else-if="!isLoading && !auditLogs.length"
      data-tour="audit-table"
      class="rounded-2xl border border-[#eaf1f6] bg-white shadow-[0_6px_22px_rgba(23,70,111,0.07)]"
    >
      <EmptyState
        :icon="ShieldCheck"
        title="Belum ada data audit"
        description="Belum ada data audit. Data akan muncul setelah ada aktivitas approval."
      />
    </div>

    <!-- Audit Logs Table (Zebra-Striped & PREMCO Scale) -->
    <div
      v-else
      data-tour="audit-table"
      class="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xs transition-opacity duration-150"
      :class="{ 'opacity-60 pointer-events-none': isFetching }"
    >
      <div class="overflow-x-auto">
        <table class="w-full text-left text-sm text-slate-800">
          <thead>
            <tr class="border-b border-slate-200 bg-white text-sm font-semibold text-slate-900 whitespace-nowrap">
              <th class="px-5 py-3.5">Kode Approval</th>
              <th class="px-5 py-3.5">Aplikasi & Versi</th>
              <th class="px-5 py-3.5">Tingkat (Tier)</th>
              <th class="px-5 py-3.5">Aksi</th>
              <th class="px-5 py-3.5">Catatan Review</th>
              <th class="px-5 py-3.5">Penandatangan</th>
              <th class="px-5 py-3.5">Tanda Tangan Kriptografi</th>
              <th class="px-5 py-3.5 text-right">Verifikasi</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            <tr
              v-for="(log, idx) in auditLogs"
              :key="log.id"
              class="transition"
              :class="idx % 2 === 0 ? 'bg-slate-50/60 hover:bg-blue-50/40' : 'bg-white hover:bg-blue-50/40'"
            >
              <td class="px-5 py-3.5 font-mono text-sm font-bold text-[#0066b3]">
                {{ log.approval_code }}
              </td>

              <td class="px-5 py-3.5">
                <p class="font-bold text-slate-900 text-sm leading-snug">{{ log.application_name }}</p>
                <p class="font-mono text-xs text-slate-500 mt-0.5">v{{ log.version_number }}</p>
              </td>

              <td class="px-5 py-3.5">
                <span class="inline-flex items-center rounded-[30px] bg-slate-100 border border-slate-200/80 px-3 py-1 font-mono text-xs font-semibold text-slate-700">
                  {{ APPROVAL_TIER_LABELS[log.tier_level] || log.tier_level }}
                </span>
              </td>

              <td class="px-5 py-3.5">
                <span
                  class="inline-flex items-center gap-1 rounded-[30px] border px-3 py-1 font-bold text-xs"
                  :class="log.action === 'APPROVED' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-red-200 bg-red-50 text-red-700'"
                >
                  <span class="h-1.5 w-1.5 rounded-full" :class="log.action === 'APPROVED' ? 'bg-emerald-600' : 'bg-red-500'"></span>
                  <span>{{ log.action }}</span>
                </span>
              </td>

              <td class="px-5 py-3.5 max-w-xs">
                <span v-if="log.comments" class="text-xs text-slate-700 italic block line-clamp-2" :title="log.comments">
                  "{{ log.comments }}"
                </span>
                <span v-else class="text-slate-300">-</span>
              </td>

              <td class="px-5 py-3.5">
                <p class="font-bold text-slate-900 text-sm leading-snug">{{ log.approver?.name }}</p>
                <p class="text-xs text-slate-500 mt-0.5">{{ log.approver?.job_title }}</p>
              </td>

              <td class="px-5 py-3.5 font-mono text-xs text-slate-500 max-w-xs truncate" :title="log.signature_hash">
                <div class="flex items-center gap-1.5">
                  <ShieldCheck class="h-4 w-4 text-emerald-600 shrink-0" />
                  <span class="truncate">{{ log.signature_hash ? log.signature_hash.slice(0, 16) + '...' : '-' }}</span>
                </div>
              </td>

              <td class="px-5 py-3.5 text-right whitespace-nowrap">
                <button
                  @click="runVerification(log.application_version_id || log.version_id)"
                  :disabled="isVerifying === (log.application_version_id || log.version_id)"
                  class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#0066b3] hover:text-[#0066b3] transition shadow-2xs cursor-pointer"
                >
                  <RefreshCw
                    class="h-3.5 w-3.5"
                    :class="{ 'animate-spin': isVerifying === (log.application_version_id || log.version_id) }"
                  />
                  <span>Verifikasi</span>
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Verification Result Modal -->
    <Teleport to="body">
      <Transition name="kms-modal">
        <div
          v-if="showVerifyModal"
          class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
          @click.self="showVerifyModal = false"
        >
          <div class="kms-modal-panel w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl border border-slate-100">
          <div class="flex items-center gap-3 mb-4">
            <div
              class="grid h-12 w-12 place-items-center rounded-2xl font-bold"
              :class="isResultVerified ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-600'"
            >
              <ShieldCheck v-if="isResultVerified" class="h-6 w-6" />
              <ShieldAlert v-else class="h-6 w-6" />
            </div>
            <div>
              <h3 class="text-base font-bold text-slate-800">
                {{ isResultVerified ? 'Integritas Terverifikasi Sah 100%' : 'Peringatan: Hash Tidak Cocok!' }}
              </h3>
              <p class="text-xs text-slate-500">
                Pemeriksaan Canonical JSON Hash dan Sidik Jari Dokumen Fisik
              </p>
            </div>
          </div>

          <div class="space-y-3 rounded-xl bg-slate-50 p-4 font-mono text-xs text-slate-700 border border-slate-200/70">
            <div>
              <span class="block text-[10px] text-slate-400 font-bold uppercase font-sans">Status Validasi</span>
              <span
                class="font-bold font-sans text-xs"
                :class="isResultVerified ? 'text-emerald-700' : 'text-red-600'"
              >
                {{ isResultVerified ? 'Lolos Uji Integritas Anti-Tamper (Data 100% Sah & Asli)' : 'Peringatan: Terdeteksi Modifikasi Tidak Sah / Hash Tidak Cocok' }}
              </span>
            </div>

            <div v-if="approvalCode">
              <span class="block text-[10px] text-slate-400 font-bold uppercase font-sans">Kode Persetujuan & Tier</span>
              <span class="text-xs font-mono text-[#0066b3] font-bold">{{ approvalCode }}</span>
            </div>

            <div v-if="recordedContentHash">
              <span class="block text-[10px] text-slate-400 font-bold uppercase font-sans">Recorded Hash (Snapshot Tanda Tangan)</span>
              <span class="text-[10px] break-all text-slate-600 font-mono">{{ recordedContentHash }}</span>
            </div>

            <div v-if="liveContentHash">
              <span class="block text-[10px] text-slate-400 font-bold uppercase font-sans">Current Live Hash (Database Waktu Nyata)</span>
              <span class="text-[10px] break-all text-slate-600 font-mono">{{ liveContentHash }}</span>
            </div>

            <div v-if="verifyResult?.physical_documents_check?.total_documents > 0" class="pt-2 border-t border-slate-200">
              <span class="block text-[10px] text-slate-400 font-bold uppercase font-sans">Pemeriksaan Berkas Fisik ({{ verifyResult.physical_documents_check.total_documents }} file)</span>
              <span
                class="text-xs font-sans font-bold"
                :class="verifyResult.physical_documents_check.all_files_intact ? 'text-emerald-700' : 'text-red-600'"
              >
                {{ verifyResult.physical_documents_check.all_files_intact ? 'Seluruh berkas fisik utuh & sesuai SHA-256' : 'Ditemukan berkas fisik yang hilang atau diubah di server' }}
              </span>
            </div>
          </div>

          <div class="mt-5 flex justify-end">
            <button
              class="button button-primary text-xs cursor-pointer"
              @click="showVerifyModal = false"
            >
              Tutup Hasil Audit
            </button>
          </div>
          </div>
        </div>
      </Transition>
    </Teleport>
    </template>
  </div>
</template>

