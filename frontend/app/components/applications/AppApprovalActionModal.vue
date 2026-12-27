<script setup lang="ts">
import { CheckCircle2, XCircle, ShieldAlert, AlertCircle, Loader2 } from 'lucide-vue-next'
import BaseModal from '~/components/ui/BaseModal.vue'
import { useFormValidation, validateMinMax } from '~/composables/useFormValidation'

const props = defineProps<{
  open: boolean
  actionType: 'APPROVED' | 'REJECTED'
  applicationName: string
  versionId: string
  versionNumber: string
  pendingTier?: string | null
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'processed', message: string): void
}>()

const { fetchApi } = useApi()
const validation = useFormValidation()
const {
  isCheckingIntegrity,
  tamperWarning,
  resetIntegrityCheck,
  checkIntegrityForTier,
  setTamperWarningFromError,
} = useApprovalIntegrityCheck()

const comments = ref('')
const error = ref('')
const isActing = ref(false)

watch(
  () => props.open,
  (isOpen) => {
    if (!isOpen) return
    comments.value = ''
    error.value = ''
    validation.clearErrors()
    if (props.actionType === 'APPROVED') {
      checkIntegrityForTier(props.versionId, props.pendingTier)
    } else {
      resetIntegrityCheck()
    }
  }
)

const handleSubmit = async () => {
  if (!props.versionId) return
  error.value = ''
  validation.clearErrors()

  const trimmedComments = comments.value.trim()
  if (props.actionType === 'REJECTED') {
    const commentErr = validateMinMax(comments.value, 'Alasan penolakan', 5, undefined, true)
    if (commentErr) {
      validation.setFieldError('comments', commentErr)
      return
    }
  }

  isActing.value = true
  try {
    const res = await fetchApi<any>(`/approvals/${props.versionId}/action`, {
      method: 'POST',
      body: {
        action: props.actionType,
        comments: trimmedComments || null,
      },
    })
    emit(
      'processed',
      res.message || `Versi berhasil ${props.actionType === 'APPROVED' ? 'disetujui' : 'ditolak'}.`
    )
  } catch (err: any) {
    if (props.actionType === 'APPROVED' && setTamperWarningFromError(err)) {
      error.value = ''
    } else {
      error.value =
        validation.applyServerValidationErrors(err) || 'Gagal memproses aksi persetujuan.'
    }
  } finally {
    isActing.value = false
  }
}
</script>

<template>
  <BaseModal
    :open="open"
    max-width="md"
    :close-disabled="isActing"
    body-class="p-6"
    @close="emit('close')"
  >
    <div class="flex items-center gap-3 mb-3">
      <div
        class="grid h-10 w-10 place-items-center rounded-xl font-bold shrink-0"
        :class="actionType === 'APPROVED' ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-600'"
      >
        <CheckCircle2 v-if="actionType === 'APPROVED'" class="h-5 w-5" />
        <XCircle v-else class="h-5 w-5" />
      </div>
      <div class="min-w-0">
        <h3 class="text-sm font-bold text-slate-800">
          {{ actionType === 'APPROVED' ? 'Konfirmasi Persetujuan Dokumen' : 'Tolak & Kembalikan ke Draf' }}
        </h3>
        <p class="text-xs text-slate-500 font-mono truncate">
          {{ applicationName }} v{{ versionNumber }}
        </p>
      </div>
    </div>

    <div
      v-if="actionType === 'APPROVED' && isCheckingIntegrity"
      class="mb-3 p-3 rounded-xl bg-blue-50/70 border border-blue-100 text-xs text-[#0066b3] flex items-center gap-2"
    >
      <Loader2 class="w-4 h-4 animate-spin shrink-0" />
      <span>Memeriksa integritas kriptografi snapshot &amp; berkas dokumen...</span>
    </div>
    <div
      v-else-if="actionType === 'APPROVED' && tamperWarning"
      class="mb-3 p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 space-y-1"
    >
      <div class="flex items-center gap-2 font-bold text-red-900">
        <ShieldAlert class="w-4 h-4 text-red-600 shrink-0" />
        <span>Terdeteksi Perubahan Data (Tamper Warning)</span>
      </div>
      <p class="leading-relaxed">{{ tamperWarning.message }}</p>
      <p class="text-[11px] text-red-700 font-medium">
        Snapshot DB: {{ tamperWarning.snapshotMatch ? 'Cocok' : 'Berubah' }} • Berkas Fisik: {{ tamperWarning.allFilesIntact ? 'Utuh' : 'Berubah / Hilang' }}
      </p>
    </div>

    <div
      v-if="error"
      class="mb-3 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium flex items-start gap-2"
    >
      <AlertCircle class="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
      <span>{{ error }}</span>
    </div>

    <form novalidate class="space-y-4" @submit.prevent="handleSubmit">
      <div>
        <label class="block text-xs font-semibold text-slate-700 mb-1">
          Catatan Review {{ actionType === 'REJECTED' ? '(Wajib Diisi minimal 5 karakter)' : '(Opsional)' }}
        </label>
        <textarea
          v-model="comments"
          rows="3"
          :placeholder="actionType === 'APPROVED' ? 'Tambahkan catatan jika diperlukan...' : 'Tuliskan alasan penolakan dan poin revisi (min. 5 karakter)...'"
          class="w-full rounded-xl border p-3 text-xs outline-none focus:ring-2"
          :class="validation.errors.comments ? 'border-red-400 focus:border-red-500 focus:ring-red-500/10' : 'border-slate-200 focus:border-[#0066b3] focus:ring-blue-500/10'"
          @input="validation.clearFieldError('comments')"
        ></textarea>
        <p v-if="validation.errors.comments" class="mt-1 text-[11px] font-medium text-red-600">
          {{ validation.errors.comments }}
        </p>
      </div>

      <div class="flex justify-end gap-2 pt-2 border-t border-slate-100">
        <button
          type="button"
          class="button button-secondary text-xs"
          :disabled="isActing"
          @click="emit('close')"
        >
          Batal
        </button>
        <button
          type="submit"
          :disabled="isActing || (actionType === 'APPROVED' && (isCheckingIntegrity || Boolean(tamperWarning)))"
          class="button text-xs font-bold text-white flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
          :class="actionType === 'APPROVED' ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-red-600 hover:bg-red-700'"
        >
          <CheckCircle2 v-if="actionType === 'APPROVED'" class="w-3.5 h-3.5" />
          <XCircle v-else class="w-3.5 h-3.5" />
          <span>{{ isActing ? 'Memproses...' : actionType === 'APPROVED' ? 'Tandatangani & Setujui' : 'Tolak Versi' }}</span>
        </button>
      </div>
    </form>
  </BaseModal>
</template>
