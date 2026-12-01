<script setup lang="ts">
import {
  FileOutput,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Loader2,
  Download,
  ArrowRight,
  Lock,
  FileText,
  Zap,
} from 'lucide-vue-next'
import { getApiBaseUrl } from '~/composables/useApi'

const props = defineProps<{
  appId: string
  versionId: string
  applicationName: string
  versionNumber: string
  versionStatus: string
  isVersionEditable: boolean
  sectionsData: Record<string, any>
  hardGates: Array<{ key: string; label: string; ok: boolean; value: string }>
  allHardGatesOk: boolean
}>()

const emit = defineEmits<{
  (e: 'generated'): void
  (e: 'jump-to-tab', tabId: string): void
}>()

const { fetchApi } = useApi()
const toast = useToast()

const documentType = ref<'BOTH' | 'SDD' | 'UAT'>('BOTH')
const engineMode = ref<'AI_ENRICHED' | 'DIRECT_EXPORT'>('AI_ENRICHED')
const syncMissingDiagrams = ref(true)
const includeDrawioBundle = ref(true)

const isRunning = ref(false)
const isDownloading = ref<string | null>(null)
const errorMessage = ref('')
const progressText = ref('')
const elapsedSec = ref(0)
const exportResult = ref<any>(null)

watch(engineMode, (mode) => {
  if (mode === 'DIRECT_EXPORT') {
    documentType.value = 'SDD'
  }
})

watch(documentType, (dt) => {
  if (dt !== 'SDD' && engineMode.value === 'DIRECT_EXPORT') {
    engineMode.value = 'AI_ENRICHED'
  }
})

const nineSectionsReadiness = computed(() => {
  const s = props.sectionsData || {}
  return [
    { num: 1, tabId: 'about', label: '1. About', ok: Boolean(s.about?.overview?.trim()) },
    { num: 2, tabId: 'information', label: '2. Information', ok: Boolean(s.information) },
    { num: 3, tabId: 'links', label: '3. Links', ok: (s.links || []).length > 0 },
    { num: 4, tabId: 'roles', label: '4. Roles', ok: (s.roles || []).length > 0 },
    { num: 5, tabId: 'features', label: '5. Features', ok: (s.features || []).length > 0 },
    { num: 6, tabId: 'architecture', label: '6. Architecture', ok: (s.architecture || []).length > 0 },
    { num: 7, tabId: 'tech_stacks', label: '7. Tech Stacks', ok: (s.tech_stacks || []).length > 0 },
    { num: 8, tabId: 'history', label: '8. History', ok: (s.history || []).length > 0 },
    { num: 9, tabId: 'team', label: '9. Team', ok: (s.team || []).length > 0 },
  ]
})

const allNineSectionsOk = computed(() => nineSectionsReadiness.value.every((sec) => sec.ok))
const canStartGenerate = computed(() => allNineSectionsOk.value && props.allHardGatesOk && !isRunning.value)

const exportPoller = useJobPoller()
watch(exportPoller.elapsedSeconds, (sec) => {
  elapsedSec.value = sec
})

const handleStartExport = async () => {
  if (!canStartGenerate.value) return
  errorMessage.value = ''
  exportResult.value = null
  isRunning.value = true
  progressText.value = 'Mengumpulkan 10 Section & aset diagram asli dari database KMS...'
  elapsedSec.value = 0

  const basePath = `/applications/${props.appId}/versions/${props.versionId}`
  try {
    const startRes = await fetchApi<any>(`${basePath}/documents/generate-from-sections`, {
      method: 'POST',
      body: {
        document_type: documentType.value,
        mode: engineMode.value,
        template_id: 'premco',
        sync_missing_diagrams: props.isVersionEditable ? syncMissingDiagrams.value : false,
        include_drawio_bundle: props.isVersionEditable ? includeDrawioBundle.value : false,
      },
    })

    const jobId = startRes.data?.job_id
    if (!jobId) throw new Error('Tidak menerima ID job dari server.')

    await exportPoller.start({
      intervalMs: 2500,
      poll: async () => {
        const pollRes = await fetchApi<any>(`${basePath}/documents/generate-from-sections/${jobId}`)
        const job = pollRes.data || {}
        if (job.status === 'failed') {
          throw new Error(job.error || 'Gagal men-generate dokumen dari 10 Section KMS.')
        }
        return job
      },
      isFinished: (job) => job.status === 'done',
      onProgress: (job) => {
        if (job.progress) progressText.value = job.progress
      },
      onComplete: (job) => {
        exportResult.value = job
        if (!job.read_only_export) {
          emit('generated')
          toast.success(
            'Generate Selesai',
            'Dokumen .docx (SHA-256) berhasil disimpan ke Section 10 dan siap diunduh.'
          )
        } else {
          toast.success('Dokumen Siap Diunduh', 'Export Read-Only selesai tanpa mengubah versi.')
        }
      },
      onError: (err) => {
        errorMessage.value = err?.data?.message || err?.message || 'Gagal menjalankan generate dokumen.'
      },
    })
  } catch (err: any) {
    errorMessage.value = err?.data?.message || err?.message || 'Gagal menjalankan generate dokumen.'
  } finally {
    exportPoller.stop()
    isRunning.value = false
  }
}

const downloadExportFile = async (docType: 'SDD' | 'UAT', relativeUrl: string) => {
  isDownloading.value = docType
  try {
    const baseUrl = getApiBaseUrl()
    const fullUrl = relativeUrl.startsWith('http') ? relativeUrl : `${baseUrl}${relativeUrl}`
    const blob = await $fetch<Blob>(fullUrl, {
      credentials: 'include',
      responseType: 'blob',
    })
    const url = window.URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    const slug = props.applicationName.replace(/[^a-zA-Z0-9_-]+/g, '_') || 'KMS_App'
    a.download = `${docType}_${slug}_v${props.versionNumber}.docx`
    document.body.appendChild(a)
    a.click()
    a.remove()
    window.URL.revokeObjectURL(url)
  } catch (err: any) {
    errorMessage.value = err?.message || `Gagal mengunduh berkas ${docType}.docx.`
  } finally {
    isDownloading.value = null
  }
}
</script>

<template>
  <div class="space-y-5">
    <!-- Read-Only Export Notice for IN_REVIEW / PUBLISHED -->
    <div
      v-if="!isVersionEditable"
      class="p-3 rounded-xl bg-blue-50 border border-blue-200 text-[#0066b3] text-xs flex items-center gap-2.5"
    >
      <Lock class="w-4 h-4 shrink-0" />
      <span>
        <strong>Mode Baca ({{ versionStatus }}):</strong> Dokumen <strong>.docx</strong> langsung diunduh tanpa mengubah data versi.
      </span>
    </div>

    <!-- Error Alert -->
    <div
      v-if="errorMessage"
      class="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium flex items-start gap-2.5"
    >
      <AlertCircle class="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
      <div class="flex-1">{{ errorMessage }}</div>
    </div>

    <!-- Strict 9-Section Readiness Checklist -->
    <div class="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <span class="text-xs font-bold text-slate-900">
          Kesiapan 9 Seksi Wajib
        </span>
        <span
          class="px-2.5 py-0.5 rounded-lg border text-[11px] font-bold"
          :class="
            allNineSectionsOk && allHardGatesOk
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
              : 'bg-red-50 text-red-700 border-red-200'
          "
        >
          {{
            allNineSectionsOk && allHardGatesOk
              ? 'Lengkap'
              : 'Belum Lengkap'
          }}
        </span>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <div
          v-for="sec in nineSectionsReadiness"
          :key="sec.num"
          class="flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs"
          :class="sec.ok ? 'bg-white border-slate-200/80 text-slate-700' : 'bg-red-50/70 border-red-200 text-red-800'"
        >
          <div class="flex items-center gap-1.5 min-w-0">
            <CheckCircle2 v-if="sec.ok" class="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <XCircle v-else class="w-3.5 h-3.5 text-red-500 shrink-0" />
            <span class="font-semibold truncate">{{ sec.label }}</span>
          </div>
          <button
            v-if="!sec.ok"
            type="button"
            @click="emit('jump-to-tab', sec.tabId)"
            class="inline-flex items-center gap-0.5 text-[11px] font-bold text-[#0066b3] hover:underline shrink-0 cursor-pointer"
          >
            <span>Isi</span>
            <ArrowRight class="w-3 h-3" />
          </button>
        </div>
      </div>

      <!-- Approval Hard-Gate Summary if missing -->
      <div v-if="!allHardGatesOk" class="pt-2 border-t border-slate-200/80 space-y-1.5">
        <p class="text-[11px] font-bold text-red-700">Pejabat Persetujuan / Developer yang Belum Lengkap:</p>
        <div class="flex flex-wrap gap-1.5">
          <span
            v-for="g in hardGates.filter((x) => !x.ok)"
            :key="g.key"
            class="px-2 py-0.5 rounded-lg bg-red-50 border border-red-200 text-[11px] font-semibold text-red-700"
          >
            {{ g.label }}: {{ g.value }}
          </span>
        </div>
      </div>
    </div>

    <!-- Output & Mode Options -->
    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div class="rounded-2xl border border-slate-200/80 bg-white p-4 space-y-2.5">
        <p class="text-xs font-bold text-slate-800">Dokumen Output (.docx)</p>
        <div class="space-y-2 text-xs">
          <label class="flex items-center gap-2.5 cursor-pointer">
            <input v-model="documentType" type="radio" value="BOTH" :disabled="isRunning || engineMode === 'DIRECT_EXPORT'" />
            <span class="font-semibold text-slate-800">SDD &amp; UAT (1x AI)</span>
          </label>
          <label class="flex items-center gap-2.5 cursor-pointer">
            <input v-model="documentType" type="radio" value="SDD" :disabled="isRunning" />
            <span class="font-semibold text-slate-800">SDD Saja</span>
          </label>
          <label class="flex items-center gap-2.5 cursor-pointer">
            <input v-model="documentType" type="radio" value="UAT" :disabled="isRunning || engineMode === 'DIRECT_EXPORT'" />
            <span class="font-semibold text-slate-800">UAT Saja</span>
          </label>
        </div>
      </div>

      <div class="rounded-2xl border border-slate-200/80 bg-white p-4 space-y-2.5">
        <p class="text-xs font-bold text-slate-800">Metode Penyusunan</p>
        <div class="space-y-2 text-xs">
          <label class="flex items-start gap-2.5 cursor-pointer">
            <input v-model="engineMode" type="radio" value="AI_ENRICHED" :disabled="isRunning" class="mt-0.5" />
            <div>
              <p class="font-semibold text-slate-800 flex items-center gap-1">
                <FileText class="w-3.5 h-3.5 text-emerald-700" />
                AI-Enriched (Disarankan)
              </p>
              <p class="text-[11px] text-slate-500">
                Rapikan narasi PREMCO, Use Case, UAT Test Cases, dan diagram kosong.
              </p>
            </div>
          </label>
          <label class="flex items-start gap-2.5 cursor-pointer">
            <input v-model="engineMode" type="radio" value="DIRECT_EXPORT" :disabled="isRunning" class="mt-0.5" />
            <div>
              <p class="font-semibold text-slate-800 flex items-center gap-1">
                <Zap class="w-3.5 h-3.5 text-[#0066b3]" />
                Direct Export (0 AI, Khusus SDD)
              </p>
              <p class="text-[11px] text-slate-500">
                Cetak langsung data 10 seksi &amp; gambar KMS tanpa AI.
              </p>
            </div>
          </label>
        </div>
      </div>
    </div>

    <!-- Editable Sync Options -->
    <div v-if="isVersionEditable" class="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3.5 space-y-2 text-xs">
      <label v-if="engineMode === 'AI_ENRICHED'" class="flex items-center gap-2 text-slate-700 cursor-pointer">
        <input v-model="syncMissingDiagrams" type="checkbox" :disabled="isRunning" class="w-4 h-4 rounded text-[#0066b3]" />
        <span>Simpan diagram AI yang masih kosong ke Section 4 / 5 / 6</span>
      </label>
      <label class="flex items-center gap-2 text-slate-700 cursor-pointer">
        <input v-model="includeDrawioBundle" type="checkbox" :disabled="isRunning" class="w-4 h-4 rounded text-[#0066b3]" />
        <span>Lampirkan paket <code>.drawio.zip</code> ke Section 10</span>
      </label>
    </div>

    <!-- Progress / Result Panel -->
    <div
      v-if="isRunning || exportResult"
      class="rounded-2xl border p-4 space-y-3"
      :class="exportResult ? 'border-emerald-200 bg-emerald-50/60' : 'border-blue-200 bg-blue-50/50'"
    >
      <div class="flex items-center justify-between gap-2">
        <div class="flex items-center gap-2 text-xs font-bold text-slate-900">
          <Loader2 v-if="isRunning" class="w-4 h-4 text-[#0066b3] animate-spin" />
          <CheckCircle2 v-else class="w-4 h-4 text-emerald-600" />
          <span>{{ isRunning ? progressText : exportResult.progress }}</span>
        </div>
        <span class="font-mono text-xs font-bold text-slate-600">{{ elapsedSec }} dtk</span>
      </div>

      <div v-if="exportResult" class="flex flex-wrap items-center gap-2 pt-2 border-t border-emerald-200/80">
        <button
          v-if="exportResult.download_urls?.sdd"
          type="button"
          :disabled="isDownloading === 'SDD'"
          @click="downloadExportFile('SDD', exportResult.download_urls.sdd)"
          class="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-[#0066b3] hover:bg-[#005291] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
        >
          <Loader2 v-if="isDownloading === 'SDD'" class="w-3.5 h-3.5 animate-spin" />
          <Download v-else class="w-3.5 h-3.5" />
          <span>Unduh SDD (.docx)</span>
        </button>

        <button
          v-if="exportResult.download_urls?.uat"
          type="button"
          :disabled="isDownloading === 'UAT'"
          @click="downloadExportFile('UAT', exportResult.download_urls.uat)"
          class="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-[#047857] hover:bg-[#065f46] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
        >
          <Loader2 v-if="isDownloading === 'UAT'" class="w-3.5 h-3.5 animate-spin" />
          <Download v-else class="w-3.5 h-3.5" />
          <span>Unduh UAT (.docx)</span>
        </button>

        <span v-if="exportResult.saved_documents?.length" class="text-[11px] text-emerald-800 font-semibold ml-1">
          • {{ exportResult.saved_documents.length }} berkas tersimpan di Section 10 (SHA-256)
        </span>
      </div>
    </div>

    <!-- Action Button -->
    <div class="flex justify-end">
      <button
        type="button"
        :disabled="!canStartGenerate"
        @click="handleStartExport"
        class="inline-flex items-center justify-center gap-2 min-h-[44px] sm:min-h-0 sm:h-10 px-4 rounded-xl text-xs font-bold bg-[#047857] hover:bg-[#065f46] text-white transition cursor-pointer disabled:opacity-50 w-full sm:w-auto"
      >
        <Loader2 v-if="isRunning" class="w-4 h-4 animate-spin" />
        <FileOutput v-else class="w-4 h-4" />
        <span>
          {{
            isRunning
              ? 'Mengompilasi...'
              : isVersionEditable
                ? 'Generate & Simpan'
                : 'Export & Unduh (.docx)'
          }}
        </span>
      </button>
    </div>
  </div>
</template>
