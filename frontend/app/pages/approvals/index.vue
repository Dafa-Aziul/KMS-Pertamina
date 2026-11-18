<script setup lang="ts">
import {
  ClipboardCheck,
  Check,
  CheckCircle2,
  XCircle,
  Clock,
  ShieldCheck,
  ShieldAlert,
  ArrowRight,
  RefreshCw,
  Search,
  ExternalLink,
  Eye,
  FileText,
  AlertCircle,
  User,
  Calendar,
  X,
  MessageSquare,
} from 'lucide-vue-next'
import StatusBadge from '~/components/ui/StatusBadge.vue'
import EmptyState from '~/components/ui/EmptyState.vue'
import TableSkeleton from '~/components/skeletons/TableSkeleton.vue'
import { APPROVAL_TIER_LABELS, formatDate, initials } from '~/utils/format'

import { assetUrl } from '~/composables/useApi'
import { useApprovalQueries } from '~/composables/useApprovalQueries'
import { useSmoothRefresh } from '~/composables/useSmoothRefresh'
import { useFormValidation, validateMinMax } from '~/composables/useFormValidation'

const { fetchApi } = useApi()
const { user, isSuperAdmin, hasPermission } = useAuth()
const { usePendingApprovals, useApprovalAction } = useApprovalQueries()

const canAccessApprovalInbox = computed(() => {
  if (isSuperAdmin.value) return true
  return (
    hasPermission('APPROVAL_ACTION_PIC') ||
    hasPermission('APPROVAL_ACTION_ASST_MGR') ||
    hasPermission('APPROVAL_ACTION_MGR') ||
    hasPermission('APPROVAL_ACTION_VP')
  )
})

const mode = ref<'my_turn' | 'all_in_review'>('my_turn')

// TanStack Query with keepPreviousData for 0ms instant tab switching
const {
  data: pendingItemsData,
  isLoading,
  isFetching,
  error: queryError,
  refetch: loadPending,
} = usePendingApprovals(mode, { enabled: canAccessApprovalInbox })

const { isRefreshing, triggerRefresh: handleRefresh } = useSmoothRefresh(loadPending)

const toast = useToast()
const pendingItems = computed(() => pendingItemsData.value || [])
const errorMessage = computed(() => queryError.value ? (queryError.value as any).message || 'Gagal memuat antrean persetujuan.' : '')
const successMessage = ref('')

watch(successMessage, (msg) => {
  if (msg) {
    toast.success('Berhasil', msg)
    successMessage.value = ''
  }
})

watch(errorMessage, (msg) => {
  if (msg) {
    toast.error('Terjadi Kesalahan', msg)
  }
})

// Action Confirmation Modal State
const selectedItem = ref<any>(null)
const actionType = ref<'APPROVED' | 'REJECTED'>('APPROVED')
const actionNotes = ref('')
const showActionModal = ref(false)
const modalError = ref('')

const {
  errors: actionFieldErrors,
  setFieldError: setActionFieldError,
  clearFieldError: clearActionFieldError,
  clearErrors: clearActionErrors,
  hasErrors: hasActionErrors,
  applyServerValidationErrors: applyActionServerErrors,
} = useFormValidation()

// TanStack Mutation for approval action
const { mutateAsync: executeApprovalAction, isPending: isActing } = useApprovalAction()

// Detail & History Modal State
const showDetailModal = ref(false)
const selectedDetail = ref<any>(null)
const detailLogs = ref<any[]>([])
const isLoadingDetailLogs = ref(false)

const openActionModal = (item: any, type: 'APPROVED' | 'REJECTED') => {
  selectedItem.value = item
  actionType.value = type
  actionNotes.value = ''
  modalError.value = ''
  clearActionErrors()
  showActionModal.value = true
}

const openDetailModal = async (item: any) => {
  selectedDetail.value = item
  showDetailModal.value = true
  isLoadingDetailLogs.value = true
  detailLogs.value = item.recent_logs || []
  try {
    const res = await fetchApi<any>(`/approvals?version_id=${item.version_id}`)
    if (res.success && res.data) {
      detailLogs.value = res.data
    }
  } catch {
    // fallback to recent_logs from inbox payload
  } finally {
    isLoadingDetailLogs.value = false
  }
}

const submitAction = async () => {
  if (!selectedItem.value) return
  clearActionErrors()
  modalError.value = ''

  const trimmedComments = actionNotes.value.trim()
  if (actionType.value === 'REJECTED') {
    const commentsErr = validateMinMax(trimmedComments, 'Alasan penolakan', 5, undefined, true)
    if (commentsErr) {
      setActionFieldError('comments', commentsErr)
    }
  }

  if (hasActionErrors.value) return

  modalError.value = ''
  try {
    const res = await executeApprovalAction({
      versionId: selectedItem.value.version_id,
      action: actionType.value,
      comments: trimmedComments || null,
    })
    
    if (actionType.value === 'REJECTED') {
      toast.error('Permohonan Ditolak', res.message || 'Versi draf telah ditolak dan dikembalikan ke status DRAFT.')
    } else {
      toast.success('Persetujuan Berhasil', res.message || 'Versi berhasil disetujui / dipublikasikan.')
    }

    showActionModal.value = false
    if (showDetailModal.value) showDetailModal.value = false
  } catch (err: any) {
    modalError.value = applyActionServerErrors(err)
    toast.error('Gagal Memproses Aksi', modalError.value)
  }
}

const ALL_TIERS = ['PIC', 'TEAM_LEADER', 'MANAGER', 'VP']

// Only display tiers up to the application's configured target tier
const getApplicableTiers = (targetTier?: string) => {
  if (!targetTier) return ALL_TIERS
  const targetIdx = ALL_TIERS.indexOf(targetTier)
  return targetIdx >= 0 ? ALL_TIERS.slice(0, targetIdx + 1) : ALL_TIERS
}

const getTierStatus = (item: any, tier: string): 'COMPLETED' | 'CURRENT' | 'REJECTED' | 'UPCOMING' => {
  const completed = item.approval_progress?.completed_tiers || []
  const current = item.approval_progress?.current_pending_tier
  if (completed.includes(tier)) return 'COMPLETED'
  if (item.status === 'REJECTED' && current === tier) return 'REJECTED'
  if (current === tier) return 'CURRENT'
  return 'UPCOMING'
}

const getTierApproverName = (item: any, tier: string) => {
  const log = (item.recent_logs || []).find((l: any) => l.tier_level === tier && l.action === 'APPROVED')
  return log?.approver?.name || null
}

const canUserActOnItem = (item: any): boolean => {
  if (!item || !item.approval_progress) return false
  if (item.status !== 'IN_REVIEW') return false

  // Must be marked can_act_now by backend
  if (!item.approval_progress.can_act_now) return false

  // Super Admin can always approve or reject
  if (isSuperAdmin.value) return true

  const currentTier = item.approval_progress.current_pending_tier
  if (!currentTier) return false

  // Strict role & resource assignment verification
  if (currentTier === 'PIC') {
    if (!hasPermission('APPROVAL_ACTION_PIC')) return false
    return item.application?.pic_id === user.value?.id
  }

  if (currentTier === 'TEAM_LEADER') {
    if (!hasPermission('APPROVAL_ACTION_ASST_MGR')) return false
    return item.application?.team_leader_id === user.value?.id
  }

  if (currentTier === 'MANAGER') {
    if (!hasPermission('APPROVAL_ACTION_MGR')) return false
    if (item.application?.manager_id === user.value?.id) {
      return true
    }
    if (item.application?.manager_id && item.application?.manager_role_code === 'ROLE_MANAGER') {
      return false
    }
    const matchesFunction =
      (item.application?.function_id && user.value?.function_id && item.application?.function_id === user.value?.function_id) ||
      (item.application?.division && user.value?.division && item.application?.division === user.value?.division)
    return (user.value?.role === 'ROLE_MANAGER' || hasPermission('APPROVAL_ACTION_MGR')) && matchesFunction
  }

  if (currentTier === 'VP') {
    if (!hasPermission('APPROVAL_ACTION_VP')) return false
    if (item.application?.vp_id === user.value?.id) {
      return true
    }
    if (item.application?.vp_id && item.application?.vp_role_code === 'ROLE_VP') {
      return false
    }
    const matchesFunction =
      (item.application?.function_id && user.value?.function_id && item.application?.function_id === user.value?.function_id) ||
      (item.application?.division && user.value?.division && item.application?.division === user.value?.division)
    return (user.value?.role === 'ROLE_VP' || hasPermission('APPROVAL_ACTION_VP')) && matchesFunction
  }

  return false
}

// Auto-fetched by TanStack Query useQuery
</script>

<template>
  <div class="page pb-12">
    <!-- Page Heading (Aligned with PREMCO Scale) -->
    <div class="page-heading">
      <div>
        <span class="kicker">TATA KELOLA & REVIEW</span>
        <h1 class="page-title text-[1.75rem] font-bold text-slate-900 leading-tight max-[1200px]:text-2xl max-[640px]:text-xl">
          Approval Inbox
        </h1>
        <p class="text-[0.95rem] text-slate-500 max-[640px]:text-sm mt-1 leading-normal">
          Kotak masuk persetujuan sekuensial berjenjang 4-Tier dilindungi tanda tangan kriptografi HMAC-SHA256.
        </p>
      </div>

      <div v-if="canAccessApprovalInbox" class="flex items-center gap-2">
        <button
          @click="handleRefresh"
          :disabled="isRefreshing"
          class="button button-secondary shadow-2xs hover:shadow-xs transition flex items-center gap-2 cursor-pointer"
          :class="{ 'opacity-70 cursor-not-allowed': isRefreshing }"
          title="Segarkan Kotak Masuk"
        >
          <RefreshCw class="h-4 w-4 transition-transform duration-300" :class="{ 'animate-spin': isRefreshing }" />
          <span class="text-xs font-semibold">{{ isRefreshing ? 'Menyegarkan...' : 'Refresh' }}</span>
        </button>
      </div>
    </div>

    <!-- Restricted Access State (PBAC Guard) -->
    <div
      v-if="!canAccessApprovalInbox"
      class="rounded-2xl border border-[#eaf1f6] bg-white shadow-[0_6px_22px_rgba(23,70,111,0.07)]"
    >
      <EmptyState
        :icon="ShieldAlert"
        title="Akses Terbatas"
        description="Akun Anda tidak memiliki wewenang untuk meninjau atau memproses persetujuan dokumen aplikasi."
      >
        <NuxtLink to="/dashboard" class="button button-primary text-xs mt-3 inline-flex">
          Kembali ke Dashboard
        </NuxtLink>
      </EmptyState>
    </div>

    <template v-else>
      <!-- Mode Filter Tabs (Compact & Responsive) -->
      <div class="mb-6 flex flex-wrap gap-2.5 border-b border-slate-100 pb-3.5">
      <button
        @click="mode = 'my_turn'"
        class="flex h-10 items-center gap-2 rounded-xl px-4 text-xs font-bold transition cursor-pointer"
        :class="mode === 'my_turn'
          ? 'bg-[#0066b3] text-white shadow-xs'
          : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'"
      >
        <ClipboardCheck class="h-4 w-4" />
        <span>Menunggu Persetujuan Saya</span>
      </button>

      <button
        @click="mode = 'all_in_review'"
        class="flex h-10 items-center gap-2 rounded-xl px-4 text-xs font-bold transition cursor-pointer"
        :class="mode === 'all_in_review'
          ? 'bg-[#0066b3] text-white shadow-xs'
          : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'"
      >
        <Clock class="h-4 w-4" />
        <span>Semua Sedang Ditinjau (All In Review)</span>
      </button>
    </div>

    <!-- Loading Skeleton -->
    <!-- Slim top loading indicator during background refetch -->
    <div v-if="isFetching || isRefreshing" class="h-1 w-full bg-blue-100/70 overflow-hidden relative rounded-full mb-4">
      <div class="h-full bg-[#0066b3] rounded-full animate-indeterminate"></div>
    </div>

    <!-- Loading Skeleton (Initial Load Only) -->
    <TableSkeleton v-if="isLoading && !pendingItems.length" :rows="3" />

    <!-- Empty Inbox -->
    <div
      v-else-if="!isLoading && !pendingItems.length"
      class="rounded-2xl border border-[#eaf1f6] bg-white shadow-[0_6px_22px_rgba(23,70,111,0.07)]"
    >
      <EmptyState
        :icon="ClipboardCheck"
        :title="mode === 'my_turn' ? 'Tidak ada antrean giliran Anda' : 'Tidak ada dokumen yang sedang direview'"
        :description="mode === 'my_turn'
          ? 'Bagus sekali! Semua dokumen yang memerlukan tanda tangan persetujuan Anda telah selesai ditinjau.'
          : 'Seluruh versi aplikasi dalam cakupan wewenang Anda telah terpublikasi atau dalam tahap draf.'"
      />
    </div>

    <!-- Approval List Cards (TanStack Query Smooth Transition) -->
    <div v-else class="space-y-4 transition-opacity duration-150" :class="{ 'opacity-60 pointer-events-none': isFetching }">
      <div
        v-for="item in pendingItems"
        :key="item.version_id"
        class="rounded-2xl border border-[#eaf1f6] bg-white p-6 shadow-[0_6px_22px_rgba(23,70,111,0.07)] transition hover:border-blue-200"
      >
        <div class="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 pb-5 border-b border-slate-100">
          <div class="flex items-center gap-3.5">
            <img
              v-if="item.application?.image_url"
              :src="assetUrl(item.application.image_url)!"
              :alt="item.application?.application_name"
              class="h-12 w-12 aspect-square rounded-xl object-cover border border-slate-100 shrink-0"
            />
            <div
              v-else
              class="grid h-12 w-12 aspect-square place-items-center rounded-xl bg-blue-50 font-bold text-sm text-[#0066b3] shrink-0"
            >
              {{ initials(item.application?.application_name) }}
            </div>
            <div>
              <div class="flex items-center gap-2 mb-0.5">
                <span class="text-xs font-semibold text-slate-500">{{ item.application?.project_name }}</span>
                <span class="text-slate-300">•</span>
                <span class="font-mono text-xs font-bold text-[#0066b3]">v{{ item.version_number }}</span>
                <StatusBadge :status="item.status" />
              </div>
              <h3 class="text-base font-bold text-slate-800">{{ item.application?.application_name }}</h3>
              <p class="text-xs text-slate-500 mt-0.5">
                Diajukan oleh: <strong>{{ item.submitted_by?.name }}</strong> ({{ item.submitted_by?.job_title }})
              </p>
            </div>
          </div>

          <!-- Action Buttons / Status Indicator -->
          <div class="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
            <!-- If authorized to act at current pending tier -->
            <template v-if="canUserActOnItem(item)">
              <button
                @click="openActionModal(item, 'APPROVED')"
                class="button flex-1 sm:flex-none text-xs !bg-emerald-600 hover:!bg-emerald-700 !text-white shadow-emerald-700/20 font-semibold"
              >
                <CheckCircle2 class="h-3.5 w-3.5" />
                <span>Setujui (Approve)</span>
              </button>

              <button
                @click="openActionModal(item, 'REJECTED')"
                class="button button-danger flex-1 sm:flex-none text-xs font-semibold"
              >
                <XCircle class="h-3.5 w-3.5" />
                <span>Tolak (Reject)</span>
              </button>
            </template>

            <!-- If waiting for another approver's tier -->
            <div
              v-else
              class="text-xs font-semibold text-amber-700 bg-amber-50 px-3.5 py-1.5 rounded-xl border border-amber-200 flex items-center gap-1.5"
            >
              <Clock class="h-3.5 w-3.5 text-amber-600 shrink-0" />
              <span>Menunggu Persetujuan: <strong>{{ APPROVAL_TIER_LABELS[item.approval_progress?.current_pending_tier] || item.approval_progress?.current_pending_tier }}</strong></span>
            </div>

            <!-- Detail & History Button -->
            <button
              @click="openDetailModal(item)"
              class="button button-secondary text-xs flex items-center gap-1.5"
              title="Lihat Detail & Riwayat Jejak Approval"
            >
              <Eye class="h-3.5 w-3.5 text-[#0066b3]" />
              <span>Detail & Riwayat</span>
            </button>

            <!-- Inspect Documentation Link -->
            <NuxtLink
              :to="`/applications/${item.application?.id}`"
              class="button button-secondary text-xs"
              title="Periksa 10 Seksi Dokumentasi Aplikasi"
            >
              <ExternalLink class="h-3.5 w-3.5" />
            </NuxtLink>
          </div>
        </div>

        <!-- ============================================================= -->
        <!-- HORIZONTAL APPROVAL STEPPER WITH CIRCULAR CHECKPOINTS & CONNECTING ARROWS -->
        <!-- ============================================================= -->
        <div class="mt-5 rounded-2xl border border-slate-200/70 bg-gradient-to-b from-slate-50/80 to-white p-4 sm:p-5">
          <!-- Stepper Header Info -->
          <div class="flex flex-wrap items-center justify-between gap-2 mb-5 pb-3 border-b border-slate-100">
            <div class="flex items-center gap-2">
              <span class="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Alur Persetujuan
              </span>
              <span class="text-slate-300">•</span>
              <span class="text-xs font-semibold text-slate-600">
                Target Akhir: <strong class="text-[#0066b3]">{{ APPROVAL_TIER_LABELS[item.approval_progress?.approval_tier_target] || item.approval_progress?.approval_tier_target }}</strong>
              </span>
            </div>
            <span class="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-600 border border-slate-200/60">
              Tahap {{ (item.approval_progress?.completed_tiers?.length || 0) + (item.approval_progress?.current_pending_tier ? 1 : 0) }} dari {{ getApplicableTiers(item.approval_progress?.approval_tier_target).length }}
            </span>
          </div>

          <!-- Stepper Flow Row -->
          <div class="flex items-start w-full overflow-x-auto pb-2 pt-1 no-scrollbar">
            <template
              v-for="(tier, idx) in getApplicableTiers(item.approval_progress?.approval_tier_target)"
              :key="tier"
            >
              <!-- Checkpoint Node -->
              <div class="flex flex-col items-center flex-shrink-0 text-center w-28 sm:w-36">
                <!-- Circular Checkpoint -->
                <div class="relative z-10 flex items-center justify-center h-10">
                  <!-- APPROVED Circle -->
                  <div
                    v-if="getTierStatus(item, tier) === 'COMPLETED'"
                    class="h-10 w-10 rounded-full bg-emerald-600 text-white shadow-sm shadow-emerald-600/30 flex items-center justify-center transition-all duration-200"
                    title="Disetujui"
                  >
                    <Check class="h-5 w-5 stroke-[2.5]" />
                  </div>

                  <!-- IN REVIEW / CURRENT Circle -->
                  <div
                    v-else-if="getTierStatus(item, tier) === 'CURRENT'"
                    class="h-10 w-10 rounded-full bg-[#0066b3] text-white shadow-md shadow-blue-500/30 ring-4 ring-blue-100 flex items-center justify-center transition-all duration-200"
                    title="Sedang Ditinjau"
                  >
                    <Clock class="h-5 w-5 animate-pulse" />
                  </div>

                  <!-- REJECTED Circle -->
                  <div
                    v-else-if="getTierStatus(item, tier) === 'REJECTED'"
                    class="h-10 w-10 rounded-full bg-red-600 text-white shadow-md shadow-red-500/30 ring-4 ring-red-100 flex items-center justify-center transition-all duration-200"
                    title="Ditolak"
                  >
                    <X class="h-5 w-5 stroke-[2.5]" />
                  </div>

                  <!-- PENDING / UPCOMING Circle -->
                  <div
                    v-else
                    class="h-10 w-10 rounded-full border-2 border-slate-300 bg-white text-slate-400 font-bold text-xs flex items-center justify-center transition-all duration-200"
                    title="Menunggu"
                  >
                    {{ idx + 1 }}
                  </div>

                  <!-- Target Badge -->
                  <span
                    v-if="tier === item.approval_progress?.approval_tier_target"
                    class="absolute -top-2.5 -right-2 px-1.5 py-0.5 rounded-full text-[8px] font-extrabold tracking-tight uppercase bg-blue-100 text-[#0066b3] border border-blue-200 shadow-2xs z-20"
                  >
                    Target
                  </span>
                </div>

                <!-- Approver Role / Tier Label -->
                <p class="mt-2.5 text-xs font-bold text-slate-800 leading-tight">
                  {{ APPROVAL_TIER_LABELS[tier] || tier }}
                </p>

                <!-- Status Text -->
                <span
                  class="mt-1 inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider"
                  :class="{
                    'text-emerald-700': getTierStatus(item, tier) === 'COMPLETED',
                    'text-[#0066b3]': getTierStatus(item, tier) === 'CURRENT',
                    'text-red-600': getTierStatus(item, tier) === 'REJECTED',
                    'text-slate-400 font-medium': getTierStatus(item, tier) === 'UPCOMING',
                  }"
                >
                  <span
                    class="w-1.5 h-1.5 rounded-full"
                    :class="{
                      'bg-emerald-500': getTierStatus(item, tier) === 'COMPLETED',
                      'bg-[#0066b3] animate-ping': getTierStatus(item, tier) === 'CURRENT',
                      'bg-red-500': getTierStatus(item, tier) === 'REJECTED',
                      'bg-slate-300': getTierStatus(item, tier) === 'UPCOMING',
                    }"
                  ></span>
                  <span>
                    {{
                      getTierStatus(item, tier) === 'COMPLETED'
                        ? 'Disetujui'
                        : getTierStatus(item, tier) === 'CURRENT'
                        ? 'Sedang Ditinjau'
                        : getTierStatus(item, tier) === 'REJECTED'
                        ? 'Ditolak'
                        : 'Menunggu'
                    }}
                  </span>
                </span>

                <!-- Approver Name if approved -->
                <span
                  v-if="getTierApproverName(item, tier)"
                  class="text-[9px] text-slate-500 truncate max-w-[110px] mt-0.5"
                  :title="`Disetujui oleh ${getTierApproverName(item, tier)}`"
                >
                  oleh {{ getTierApproverName(item, tier) }}
                </span>
              </div>

              <!-- Connecting Horizontal Line (No Arrow, Clean Rounded Bar) -->
              <div
                v-if="idx < getApplicableTiers(item.approval_progress?.approval_tier_target).length - 1"
                class="flex-1 h-10 flex items-center px-1 sm:px-2 min-w-[40px] sm:min-w-[72px]"
              >
                <div
                  class="h-[2.5px] w-full rounded-full transition-colors duration-300"
                  :class="
                    getTierStatus(item, tier) === 'COMPLETED'
                      ? 'bg-emerald-500'
                      : 'bg-slate-200'
                  "
                ></div>
              </div>
            </template>
          </div>
        </div>

        <!-- Change Note -->
        <div v-if="item.change_note" class="mt-4 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
          <strong>Catatan Pengajuan:</strong> {{ item.change_note }}
        </div>
      </div>
    </div>

    <!-- ============================================================= -->
    <!-- MODAL: DETAIL & RIWAYAT APPROVAL -->
    <!-- ============================================================= -->
    <Teleport to="body">
      <div
        v-if="showDetailModal && selectedDetail"
        class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
        @click.self="showDetailModal = false"
      >
        <div class="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95 max-h-[90vh] overflow-y-auto">
          <!-- Modal Header -->
          <div class="flex items-start justify-between pb-4 border-b border-slate-100">
            <div class="flex items-center gap-3">
              <img
                v-if="selectedDetail.application?.image_url"
                :src="assetUrl(selectedDetail.application.image_url)!"
                :alt="selectedDetail.application?.application_name"
                class="h-12 w-12 aspect-square rounded-xl object-cover border border-slate-100 shrink-0"
              />
              <div
                v-else
                class="grid h-12 w-12 aspect-square place-items-center rounded-xl bg-blue-50 font-bold text-sm text-[#0066b3] shrink-0"
              >
                {{ initials(selectedDetail.application?.application_name) }}
              </div>
              <div>
                <div class="flex items-center gap-2 mb-0.5">
                  <span class="text-xs font-semibold text-slate-500">{{ selectedDetail.application?.project_name }}</span>
                  <span class="text-slate-300">•</span>
                  <span class="font-mono text-xs font-bold text-[#0066b3]">v{{ selectedDetail.version_number }}</span>
                  <StatusBadge :status="selectedDetail.status" />
                </div>
                <h3 class="text-base font-bold text-slate-800">{{ selectedDetail.application?.application_name }}</h3>
              </div>
            </div>
            <button
              @click="showDetailModal = false"
              class="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
            >
              <X class="w-5 h-5" />
            </button>
          </div>

          <!-- Metadata Grid -->
          <div class="grid grid-cols-2 sm:grid-cols-3 gap-3 my-4 p-3 rounded-xl bg-slate-50 text-xs text-slate-600">
            <div>
              <span class="text-[10px] text-slate-400 font-bold block uppercase">Diajukan Oleh</span>
              <span class="font-semibold text-slate-800">{{ selectedDetail.submitted_by?.name || '-' }}</span>
              <span class="block text-[10px] text-slate-500">{{ selectedDetail.submitted_by?.job_title }}</span>
            </div>
            <div>
              <span class="text-[10px] text-slate-400 font-bold block uppercase">Target Persetujuan</span>
              <span class="font-semibold text-slate-800">{{ APPROVAL_TIER_LABELS[selectedDetail.approval_progress?.approval_tier_target] || selectedDetail.approval_progress?.approval_tier_target }}</span>
            </div>
            <div>
              <span class="text-[10px] text-slate-400 font-bold block uppercase">Giliran Saat Ini</span>
              <span class="font-semibold text-amber-700">{{ APPROVAL_TIER_LABELS[selectedDetail.approval_progress?.current_pending_tier] || 'Selesai' }}</span>
            </div>
          </div>

          <!-- Change Note -->
          <div v-if="selectedDetail.change_note" class="mb-5 p-3 rounded-xl bg-blue-50/50 border border-blue-100 text-xs text-slate-700">
            <span class="font-bold text-[#0066b3] block mb-0.5">Catatan Pengajuan (Change Note):</span>
            <p>{{ selectedDetail.change_note }}</p>
          </div>

          <!-- Riwayat Approval Log Timeline -->
          <div class="mb-5">
            <h4 class="text-xs font-bold text-slate-700 uppercase tracking-wider mb-3 flex items-center gap-1.5">
              <ShieldCheck class="w-4 h-4 text-[#0066b3]" />
              <span>Riwayat Jejak Persetujuan (Audit Trail)</span>
            </h4>

            <div v-if="isLoadingDetailLogs" class="p-6 text-center text-xs text-slate-400">
              <RefreshCw class="w-5 h-5 animate-spin mx-auto text-[#0066b3] mb-1.5" />
              <span>Memuat jejak audit...</span>
            </div>

            <div v-else-if="!detailLogs.length" class="p-4 text-center text-xs text-slate-400 border border-slate-100 rounded-xl">
              Belum ada riwayat approval pada siklus ini.
            </div>

            <div v-else class="space-y-2.5">
              <div
                v-for="log in detailLogs"
                :key="log.id"
                class="p-3.5 rounded-xl border transition"
                :class="log.action === 'APPROVED' ? 'bg-emerald-50/40 border-emerald-200' : 'bg-red-50/40 border-red-200'"
              >
                <div class="flex items-center justify-between mb-1.5">
                  <div class="flex items-center gap-2">
                    <span
                      class="px-2 py-0.5 rounded text-[10px] font-bold"
                      :class="log.action === 'APPROVED' ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'"
                    >
                      {{ log.action }}
                    </span>
                    <span class="text-xs font-bold text-slate-800">
                      Tier: {{ APPROVAL_TIER_LABELS[log.tier_level] || log.tier_level }}
                    </span>
                    <span class="text-slate-300">•</span>
                    <span class="text-xs text-slate-600 font-medium">
                      {{ log.approver?.name }} ({{ log.approver?.job_title || 'Approver' }})
                    </span>
                  </div>
                  <span class="text-[10px] text-slate-400">
                    {{ formatDate(log.action_at, true) }}
                  </span>
                </div>

                <!-- Comments / Catatan -->
                <p v-if="log.comments" class="text-xs text-slate-700 mt-1 pl-2 border-l-2" :class="log.action === 'APPROVED' ? 'border-emerald-400' : 'border-red-400'">
                  "{{ log.comments }}"
                </p>

                <!-- Approval Code & Signature -->
                <div class="mt-2 pt-2 border-t border-slate-200/60 flex items-center justify-between text-[10px] font-mono text-slate-400">
                  <span>Kode: <strong class="text-[#0066b3]">{{ log.approval_code }}</strong></span>
                  <span v-if="log.signature_hash" class="truncate max-w-xs" :title="log.signature_hash">
                    Sig: {{ log.signature_hash.slice(0, 16) }}...
                  </span>
                </div>
              </div>
            </div>
          </div>

          <!-- Modal Footer Actions -->
          <div class="flex items-center justify-between pt-3 border-t border-slate-100">
            <NuxtLink
              :to="`/applications/${selectedDetail.application?.id}`"
              class="button button-secondary text-xs flex items-center gap-1.5"
            >
              <ExternalLink class="w-3.5 h-3.5" />
              <span>Periksa Dokumentasi Lengkap</span>
            </NuxtLink>

            <div class="flex items-center gap-2">
              <template v-if="canUserActOnItem(selectedDetail)">
                <button
                  @click="openActionModal(selectedDetail, 'APPROVED')"
                  class="button text-xs !bg-emerald-600 hover:!bg-emerald-700 !text-white font-semibold"
                >
                  <CheckCircle2 class="w-3.5 h-3.5" />
                  <span>Setujui (Approve)</span>
                </button>
                <button
                  @click="openActionModal(selectedDetail, 'REJECTED')"
                  class="button button-danger text-xs font-semibold"
                >
                  <XCircle class="w-3.5 h-3.5" />
                  <span>Tolak (Reject)</span>
                </button>
              </template>
              <div
                v-else-if="selectedDetail?.approval_progress?.current_pending_tier"
                class="text-xs font-semibold text-amber-700 bg-amber-50 px-3.5 py-1.5 rounded-xl border border-amber-200 flex items-center gap-1.5"
              >
                <Clock class="h-3.5 w-3.5 text-amber-600 shrink-0" />
                <span>Menunggu Persetujuan: <strong>{{ APPROVAL_TIER_LABELS[selectedDetail.approval_progress?.current_pending_tier] || selectedDetail.approval_progress?.current_pending_tier }}</strong></span>
              </div>
              <button
                type="button"
                @click="showDetailModal = false"
                class="button button-secondary text-xs"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- ============================================================= -->
    <!-- ACTION CONFIRMATION MODAL (Approve / Reject) -->
    <!-- ============================================================= -->
    <Teleport to="body">
      <div
        v-if="showActionModal"
        class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
        @click.self="showActionModal = false"
      >
        <div class="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95">
          <div class="flex items-center gap-3 mb-3">
            <div
              class="grid h-10 w-10 place-items-center rounded-xl font-bold"
              :class="actionType === 'APPROVED' ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-600'"
            >
              <CheckCircle2 v-if="actionType === 'APPROVED'" class="h-5 w-5" />
              <XCircle v-else class="h-5 w-5" />
            </div>
            <div>
              <h3 class="text-sm font-bold text-slate-800">
                {{ actionType === 'APPROVED' ? 'Konfirmasi Persetujuan Dokumen' : 'Tolak & Kembalikan ke Draf' }}
              </h3>
              <p class="text-xs text-slate-500 font-mono">
                {{ selectedItem?.application?.application_name }} v{{ selectedItem?.version_number }}
              </p>
            </div>
          </div>

          <!-- Inline Modal Error Alert -->
          <div
            v-if="modalError"
            class="mb-3 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium flex items-start gap-2"
          >
            <AlertCircle class="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <span>{{ modalError }}</span>
          </div>

          <form novalidate @submit.prevent="submitAction" class="space-y-4">
            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">
                Catatan Review
                <span v-if="actionType === 'REJECTED'" class="text-red-500">*</span>
                <span class="text-slate-400 font-normal">
                  {{ actionType === 'REJECTED' ? '(Wajib minimal 5 karakter)' : '(Opsional)' }}
                </span>
              </label>
              <textarea
                v-model="actionNotes"
                rows="3"
                :placeholder="actionType === 'APPROVED' ? 'Tambahkan catatan jika diperlukan...' : 'Tuliskan alasan penolakan dan poin revisi (min. 5 karakter)...'"
                @input="clearActionFieldError('comments')"
                class="w-full rounded-xl border p-3 text-xs outline-none transition"
                :class="actionFieldErrors.comments ? 'border-red-400 focus:border-red-500' : 'border-slate-200 focus:border-[#0066b3]'"
              ></textarea>
              <p v-if="actionFieldErrors.comments" class="mt-1 text-[11px] font-medium text-red-600">
                {{ actionFieldErrors.comments }}
              </p>
            </div>

            <div class="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                class="button button-secondary text-xs"
                @click="showActionModal = false"
              >
                Batal
              </button>
              <button
                type="submit"
                :disabled="isActing"
                class="button text-xs font-bold text-white flex items-center gap-1.5"
                :class="actionType === 'APPROVED' ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-red-600 hover:bg-red-700'"
              >
                <CheckCircle2 v-if="actionType === 'APPROVED'" class="w-3.5 h-3.5" />
                <XCircle v-else class="w-3.5 h-3.5" />
                <span>{{ isActing ? 'Memproses...' : actionType === 'APPROVED' ? 'Tandatangani & Setujui' : 'Tolak Versi' }}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </Teleport>
    </template>
  </div>
</template>
