<script setup lang="ts">
import { ref, watch } from 'vue'
import {
  ShieldCheck,
  ShieldAlert,
  FileText,
  RefreshCw,
  Hash,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Clock,
} from 'lucide-vue-next'
import { useApi } from '~/composables/useApi'
import { formatDate as formatDateUtil } from '~/utils/format'

const props = defineProps<{
  versionId: string
  versionNumber?: string
}>()

const { fetchApi } = useApi()

const verificationData = ref<any>(null)
const isLoading = ref(false)
const error = ref<string | null>(null)

let verifyReqSeq = 0

const runVerification = async () => {
  if (!props.versionId) return
  const seq = ++verifyReqSeq
  const targetVersionId = props.versionId
  isLoading.value = true
  error.value = null
  try {
    const res = await fetchApi<any>(`/approvals/${targetVersionId}/verify`)
    if (seq !== verifyReqSeq || props.versionId !== targetVersionId) return
    verificationData.value = res.data
  } catch (err: any) {
    if (seq !== verifyReqSeq || props.versionId !== targetVersionId) return
    error.value = err.message || 'Gagal menjalankan audit verifikasi integritas kriptografi.'
  } finally {
    if (seq === verifyReqSeq) {
      isLoading.value = false
    }
  }
}

watch(
  () => props.versionId,
  () => {
    verifyReqSeq++
    isLoading.value = false
    verificationData.value = null
    error.value = null
  }
)

const formatDate = (val: string | Date | null) => {
  if (!val) return '-'
  const str = val instanceof Date ? val.toISOString() : val
  return formatDateUtil(str, true)
}
</script>

<template>
  <div class="p-6 space-y-6">
    <!-- Header Banner / Control Bar -->
    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-[#eaf1f6]">
      <div>
        <div class="flex items-center gap-2">
          <h3 class="text-sm font-bold text-slate-800">Audit Integritas Kriptografi</h3>
          <span
            v-if="verificationData"
            class="px-2 py-0.5 rounded text-[10px] font-bold"
            :class="verificationData.is_verified ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-red-50 text-red-700 border border-red-200'"
          >
            {{ verificationData.is_verified ? 'INTEGRITY VALID' : 'TAMPER DETECTED' }}
          </span>
        </div>
        <p class="text-xs text-slate-500 mt-1">
          Verifikasi keabsahan snapshot Canonical JSON, tanda tangan HMAC-SHA256, dan sidik jari berkas fisik dokumen pada versi {{ versionNumber || 'ini' }}.
        </p>
      </div>

      <button
        type="button"
        :disabled="isLoading"
        @click="runVerification"
        class="button button-secondary text-xs self-start sm:self-auto cursor-pointer"
      >
        <RefreshCw class="w-3.5 h-3.5 text-[#0066b3]" :class="{ 'animate-spin': isLoading }" />
        <span>{{ isLoading ? 'Memverifikasi...' : verificationData ? 'Verifikasi Ulang Sekarang' : 'Verifikasi Sekarang' }}</span>
      </button>
    </div>

    <!-- Error Banner -->
    <div
      v-if="error"
      class="flex items-center justify-between gap-3 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs"
    >
      <div class="flex items-center gap-2.5">
        <AlertTriangle class="w-4 h-4 text-red-500 shrink-0" />
        <span>{{ error }}</span>
      </div>
      <button
        type="button"
        @click="runVerification"
        class="font-bold underline hover:text-red-900 cursor-pointer"
      >
        Coba Lagi
      </button>
    </div>

    <!-- Loading Skeleton -->
    <div v-if="isLoading && !verificationData" class="space-y-4">
      <div class="h-28 rounded-2xl bg-slate-100 animate-pulse"></div>
      <div class="h-44 rounded-2xl bg-slate-100 animate-pulse"></div>
      <div class="h-44 rounded-2xl bg-slate-100 animate-pulse"></div>
    </div>

    <!-- Verification Results Content -->
    <div v-else-if="verificationData" class="space-y-6">
      <!-- 1. Overall Status Alert Card -->
      <div
        class="rounded-2xl p-5 border transition-all"
        :class="verificationData.is_verified
          ? 'bg-emerald-50/50 border-emerald-200'
          : 'bg-red-50/60 border-red-200'"
      >
        <div class="flex items-start gap-4">
          <div
            class="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 shadow-xs"
            :class="verificationData.is_verified
              ? 'bg-white text-emerald-600 border border-emerald-200'
              : 'bg-white text-red-600 border border-red-200'"
          >
            <ShieldCheck v-if="verificationData.is_verified" class="w-6 h-6 text-emerald-600" />
            <ShieldAlert v-else class="w-6 h-6 text-red-600" />
          </div>

          <div class="min-w-0 flex-1">
            <h4
              class="text-sm font-bold"
              :class="verificationData.is_verified ? 'text-emerald-900' : 'text-red-900'"
            >
              {{
                verificationData.is_verified
                  ? 'Integritas Snapshot & Berkas Terverifikasi Valid (Intact)'
                  : 'Peringatan: Terdeteksi Anomali / Perubahan Ilegal (Tampered)!'
              }}
            </h4>
            <p
              class="text-xs mt-1 leading-relaxed"
              :class="verificationData.is_verified ? 'text-emerald-700' : 'text-red-700'"
            >
              <template v-if="verificationData.is_verified">
                Seluruh sidik jari berkas dokumen fisik pada disk sesuai 100% dengan catatan hash SHA-256 dalam database.
                <span v-if="verificationData.cryptographic_check?.snapshot_match">
                  Snapshot approval dan tanda tangan HMAC-SHA256 sinkron dengan histori persetujuan.
                </span>
              </template>
              <template v-else>
                Sistem mendeteksi inkonsistensi antara isi berkas dokumen atau data snapshot dengan sidik jari kriptografi yang sah. Notifikasi keamanan (SECURITY_TAMPER_ALERT) telah diteruskan ke administrator.
              </template>
            </p>

            <div class="mt-3 flex flex-wrap items-center gap-3 text-[11px]" :class="verificationData.is_verified ? 'text-emerald-800' : 'text-red-800'">
              <span class="inline-flex items-center gap-1">
                <Clock class="w-3.5 h-3.5" />
                Terakhir Diverifikasi: {{ formatDate(verificationData.verified_at) }}
              </span>
              <span>•</span>
              <span>Versi: v{{ verificationData.version_number }} ({{ verificationData.status }})</span>
            </div>
          </div>
        </div>
      </div>

      <!-- 2. Cryptographic Snapshot Hashes Card -->
      <div class="rounded-2xl border border-[#eaf1f6] bg-white p-5 shadow-xs space-y-4">
        <div class="flex items-center justify-between pb-3 border-b border-slate-100">
          <div class="flex items-center gap-2">
            <Hash class="w-4 h-4 text-[#0066b3]" />
            <h4 class="text-xs font-bold text-slate-800">Snapshot Kriptografi & Stempel Waktu Approval</h4>
          </div>
          <span
            class="px-2 py-0.5 rounded text-[10px] font-bold"
            :class="verificationData.cryptographic_check?.snapshot_match ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-amber-50 text-amber-700 border border-amber-200'"
          >
            {{ verificationData.cryptographic_check?.snapshot_match ? 'Snapshot Cocok' : 'Belum Ada Snapshot Approval' }}
          </span>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <!-- Live Content Hash -->
          <div class="rounded-xl border border-slate-100 bg-slate-50/60 p-3.5 space-y-1">
            <span class="text-[10px] uppercase font-bold text-slate-400">Canonical Content Hash (SHA-256)</span>
            <p class="font-mono text-[11px] font-semibold text-slate-800 break-all select-all">
              {{ verificationData.cryptographic_check?.live_content_hash || '-' }}
            </p>
          </div>

          <!-- Live Signature Hash -->
          <div class="rounded-xl border border-slate-100 bg-slate-50/60 p-3.5 space-y-1">
            <span class="text-[10px] uppercase font-bold text-slate-400">HMAC-SHA256 Digital Signature</span>
            <p class="font-mono text-[11px] font-semibold text-slate-800 break-all select-all">
              {{ verificationData.cryptographic_check?.live_signature_hash || '-' }}
            </p>
          </div>
        </div>

        <!-- Approval Record Metadata if published/approved -->
        <div
          v-if="verificationData.cryptographic_check?.latest_approval_code"
          class="flex flex-wrap items-center gap-4 pt-2 text-[11px] text-slate-500"
        >
          <span><strong>Kode Approval:</strong> {{ verificationData.cryptographic_check.latest_approval_code }}</span>
          <span>•</span>
          <span><strong>Tahap Persetujuan:</strong> {{ verificationData.cryptographic_check.latest_approved_tier }}</span>
          <span>•</span>
          <span><strong>Waktu Disetujui:</strong> {{ formatDate(verificationData.cryptographic_check.latest_approved_at) }}</span>
        </div>
      </div>

      <!-- 3. Physical Document Files Check -->
      <div class="rounded-2xl border border-[#eaf1f6] bg-white p-5 shadow-xs space-y-4">
        <div class="flex items-center justify-between pb-3 border-b border-slate-100">
          <div class="flex items-center gap-2">
            <FileText class="w-4 h-4 text-[#0066b3]" />
            <h4 class="text-xs font-bold text-slate-800">
              Audit Sidik Jari Dokumen Fisik ({{ verificationData.physical_documents_check?.total_documents || 0 }} Berkas)
            </h4>
          </div>
          <span
            v-if="verificationData.physical_documents_check?.total_documents"
            class="px-2 py-0.5 rounded text-[10px] font-bold"
            :class="verificationData.physical_documents_check?.all_files_intact ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'"
          >
            {{ verificationData.physical_documents_check?.all_files_intact ? 'Semua Berkas Utuh' : 'Terdeteksi Masalah Berkas' }}
          </span>
        </div>

        <div
          v-if="!verificationData.physical_documents_check?.files?.length"
          class="py-8 text-center text-xs text-slate-400"
        >
          Tidak ada berkas dokumen teknis terunggah pada versi ini.
        </div>

        <div v-else class="space-y-3">
          <div
            v-for="file in verificationData.physical_documents_check.files"
            :key="file.document_id"
            class="rounded-xl border p-4 transition-all"
            :class="file.is_intact ? 'border-slate-100 bg-white hover:border-blue-200' : 'border-red-200 bg-red-50/40'"
          >
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div class="flex items-center gap-2.5 min-w-0">
                <FileText class="w-4 h-4 shrink-0" :class="file.is_intact ? 'text-[#0066b3]' : 'text-red-500'" />
                <div class="min-w-0">
                  <p class="text-xs font-bold text-slate-800 truncate">{{ file.document_name }}</p>
                  <p class="text-[10px] text-slate-400 truncate">{{ file.file_name }}</p>
                </div>
              </div>

              <div class="flex items-center gap-2 shrink-0">
                <span
                  class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold"
                  :class="file.is_intact ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-red-50 text-red-700 border border-red-200'"
                >
                  <CheckCircle2 v-if="file.is_intact" class="w-3 h-3 text-emerald-600" />
                  <XCircle v-else class="w-3 h-3 text-red-600" />
                  <span>{{ file.is_intact ? 'SHA-256 Intact' : (file.file_exists_on_disk ? 'Hash Mismatch' : 'File Missing on Disk') }}</span>
                </span>
              </div>
            </div>

            <div class="mt-3 grid grid-cols-1 md:grid-cols-2 gap-2 text-[10px] font-mono">
              <div class="rounded-lg bg-slate-50 p-2 border border-slate-100">
                <span class="text-slate-400 uppercase block text-[9px]">Hash Tercatat (Database):</span>
                <span class="text-slate-700 truncate block select-all" :title="file.recorded_file_hash">
                  {{ file.recorded_file_hash || 'Tidak tercatat' }}
                </span>
              </div>
              <div class="rounded-lg bg-slate-50 p-2 border border-slate-100">
                <span class="text-slate-400 uppercase block text-[9px]">Hash Live (Storage Disk):</span>
                <span
                  class="truncate block select-all font-semibold"
                  :class="file.is_intact ? 'text-emerald-700' : 'text-red-600'"
                  :title="file.live_file_hash"
                >
                  {{ file.live_file_hash || 'Berkas tidak ditemukan pada server' }}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Idle State (Manual Trigger) -->
    <div
      v-else
      class="rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 p-8 text-center"
    >
      <div class="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-white border border-slate-200 text-[#0066b3] shadow-2xs">
        <ShieldCheck class="h-6 w-6" />
      </div>
      <h4 class="text-sm font-bold text-slate-800">Audit Integritas Belum Dijalankan</h4>
      <p class="mx-auto mt-1 max-w-md text-xs text-slate-500 leading-relaxed">
        Pemeriksaan sidik jari SHA-256 dan tanda tangan HMAC-SHA256 tidak dijalankan otomatis saat membuka tab ini. Klik tombol di bawah untuk memverifikasi keabsahan data sekarang.
      </p>
      <button
        type="button"
        :disabled="isLoading"
        @click="runVerification"
        class="button button-primary mt-4 text-xs cursor-pointer"
      >
        <ShieldCheck class="w-3.5 h-3.5" />
        <span>Verifikasi Sekarang</span>
      </button>
    </div>
  </div>
</template>
