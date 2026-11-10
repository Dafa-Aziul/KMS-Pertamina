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

const actionFilter = ref<'ALL' | 'APPROVED' | 'REJECTED'>('ALL')

// Per-filter cache for instant switching with zero flicker
const auditCache = useState<{
  ALL: any[] | null
  APPROVED: any[] | null
  REJECTED: any[] | null
}>('cached_approval_audit_tabs', () => ({
  ALL: null,
  APPROVED: null,
  REJECTED: null,
}))

// Current visible audit logs derived from the active action filter cache
const auditLogs = computed(() => auditCache.value[actionFilter.value] || [])

const isLoading = ref(auditCache.value[actionFilter.value] === null)
const errorMessage = ref('')

let activeAuditRequestId = 0

const fetchAuditData = async (targetFilter: 'ALL' | 'APPROVED' | 'REJECTED', isPrimary = false) => {
  const reqId = ++activeAuditRequestId
  if (isPrimary && auditCache.value[targetFilter] === null) {
    isLoading.value = true
  }
  try {
    const url = targetFilter !== 'ALL'
      ? `/approvals?limit=50&action=${targetFilter}`
      : '/approvals?limit=50'
    const res = await fetchApi<any>(url)
    const items = Array.isArray(res.data) ? res.data : (res.data?.items || [])
    auditCache.value[targetFilter] = items
  } catch (err: any) {
    if (isPrimary && reqId === activeAuditRequestId) {
      errorMessage.value = err.message || 'Gagal memuat log audit kriptografi.'
      if (auditCache.value[targetFilter] === null) {
        auditCache.value[targetFilter] = []
      }
    }
  } finally {
    if (isPrimary && reqId === activeAuditRequestId) {
      isLoading.value = false
    }
  }
}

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

const loadLogs = async () => {
  errorMessage.value = ''
  // 1. Fetch active filter
  await fetchAuditData(actionFilter.value, true)
  // 2. Parallel background prefetch of other filters so tab switching is 100% instant!
  const otherFilters: ('ALL' | 'APPROVED' | 'REJECTED')[] = (['ALL', 'APPROVED', 'REJECTED'] as const).filter(f => f !== actionFilter.value)
  for (const f of otherFilters) {
    fetchAuditData(f, false)
  }
}

watch(actionFilter, (newFilter) => {
  errorMessage.value = ''
  if (auditCache.value[newFilter] === null) {
    isLoading.value = true
  }
  fetchAuditData(newFilter, true)
})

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

onMounted(loadLogs)
</script>

<template>
  <div class="page pb-12">
    <!-- Page Heading -->
    <div class="page-heading">
      <div>
        <span class="kicker">KEAMANAN & INTEGRITAS</span>
        <h1 class="page-title">Audit & Verifikasi Kriptografi</h1>
        <p>Jejak audit permanen tidak dapat diubah (immutable) yang ditandatangani dengan algoritma HMAC-SHA256.</p>
      </div>

      <button
        @click="loadLogs"
        :disabled="isLoading"
        class="button button-secondary shadow-xs"
      >
        <RefreshCw class="h-3.5 w-3.5" :class="{ 'animate-spin': isLoading }" />
        <span>Refresh</span>
      </button>
    </div>

    <!-- Filter Action Buttons -->
    <div class="mb-5 flex gap-2 border-b border-[#eaf1f6] pb-3">
      <button
        @click="actionFilter = 'ALL'"
        class="px-3.5 py-1.5 rounded-xl text-xs font-semibold transition"
        :class="actionFilter === 'ALL' ? 'bg-[#0066b3] text-white shadow-xs' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'"
      >
        Semua Aksi
      </button>
      <button
        @click="actionFilter = 'APPROVED'"
        class="px-3.5 py-1.5 rounded-xl text-xs font-semibold transition"
        :class="actionFilter === 'APPROVED' ? 'bg-emerald-600 text-white shadow-xs' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'"
      >
        Disetujui (APPROVED)
      </button>
      <button
        @click="actionFilter = 'REJECTED'"
        class="px-3.5 py-1.5 rounded-xl text-xs font-semibold transition"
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
    <!-- Slim top loading indicator during filter / pagination -->
    <div v-if="isLoading" class="h-1 w-full bg-blue-100/70 overflow-hidden relative rounded-full mb-4">
      <div class="h-full bg-[#0066b3] rounded-full animate-indeterminate"></div>
    </div>

    <!-- Loading Skeleton (Initial Load Only for uncached filter) -->
    <div v-if="isLoading && auditCache[actionFilter] === null" class="space-y-3 min-h-[240px]">
      <div v-for="i in 5" :key="i" class="h-20 animate-pulse rounded-2xl bg-white border border-[#eaf1f6]"></div>
    </div>

    <!-- Empty State -->
    <div
      v-else-if="auditCache[actionFilter] !== null && !auditLogs.length"
      class="rounded-2xl border border-[#eaf1f6] bg-white shadow-[0_6px_22px_rgba(23,70,111,0.07)]"
    >
      <EmptyState
        :icon="ShieldCheck"
        title="Belum ada catatan log persetujuan"
        description="Saat versi diajukan dan ditandatangani oleh PIC, Team Leader, Manager, atau VP, jejak audit HMAC-SHA256 akan otomatis tercatat di sini."
      />
    </div>

    <!-- Audit Logs Table (Retains DOM smoothly during background filter / pagination) -->
    <div
      v-else-if="auditLogs.length"
      class="overflow-hidden rounded-2xl border border-[#eaf1f6] bg-white shadow-[0_6px_22px_rgba(23,70,111,0.07)] transition-opacity duration-150"
      :class="{ 'opacity-60 pointer-events-none': isLoading }"
    >
      <div class="overflow-x-auto">
        <table class="w-full text-left text-xs">
          <thead>
            <tr class="border-b border-[#eaf1f6] bg-slate-50/60 text-[10px] uppercase tracking-wider text-slate-500 font-bold">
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
          <tbody class="divide-y divide-[#eaf1f6]">
            <tr
              v-for="log in auditLogs"
              :key="log.id"
              class="hover:bg-slate-50/70 transition"
            >
              <td class="px-5 py-3.5 font-mono text-[11px] font-bold text-[#0066b3]">
                {{ log.approval_code }}
              </td>

              <td class="px-5 py-3.5">
                <p class="font-bold text-slate-800">{{ log.application_name }}</p>
                <p class="font-mono text-[10px] text-slate-400">v{{ log.version_number }}</p>
              </td>

              <td class="px-5 py-3.5">
                <span class="rounded bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-700">
                  {{ APPROVAL_TIER_LABELS[log.tier_level] || log.tier_level }}
                </span>
              </td>

              <td class="px-5 py-3.5">
                <span
                  class="rounded-md px-2 py-0.5 font-bold text-[10px]"
                  :class="log.action === 'APPROVED' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-600'"
                >
                  {{ log.action }}
                </span>
              </td>

              <td class="px-5 py-3.5 max-w-xs">
                <span v-if="log.comments" class="text-xs text-slate-700 italic block line-clamp-2" :title="log.comments">
                  "{{ log.comments }}"
                </span>
                <span v-else class="text-slate-300">-</span>
              </td>

              <td class="px-5 py-3.5">
                <p class="font-bold text-slate-800">{{ log.approver?.name }}</p>
                <p class="text-[10px] text-slate-400">{{ log.approver?.job_title }}</p>
              </td>

              <td class="px-5 py-3.5 font-mono text-[10px] text-slate-500 max-w-xs truncate" :title="log.signature_hash">
                <div class="flex items-center gap-1.5">
                  <ShieldCheck class="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                  <span class="truncate">{{ log.signature_hash ? log.signature_hash.slice(0, 16) + '...' : '-' }}</span>
                </div>
              </td>

              <td class="px-5 py-3.5 text-right">
                <button
                  @click="runVerification(log.application_version_id || log.version_id)"
                  :disabled="isVerifying === (log.application_version_id || log.version_id)"
                  class="button button-secondary text-[11px] py-1 px-2.5 h-auto"
                >
                  <RefreshCw
                    class="h-3 w-3"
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
      <div
        v-if="showVerifyModal"
        class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
        @click.self="showVerifyModal = false"
      >
        <div class="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95">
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
    </Teleport>
  </div>
</template>

