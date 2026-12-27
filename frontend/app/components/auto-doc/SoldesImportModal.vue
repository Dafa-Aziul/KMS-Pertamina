<script setup lang="ts">
import {
  FileUp,
  X,
  Loader2,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Image as ImageIcon,
  FileText,
  RotateCcw,
} from 'lucide-vue-next'
import { MAX_DOCUMENT_SIZE_MB } from '~/composables/useFormValidation'

const props = defineProps<{
  open: boolean
  appId: string
  versionId: string
  applicationName: string
  versionNumber: string
  existingFeatureNames: string[]
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'applied'): void
}>()

const { fetchApi } = useApi()
const toast = useToast()

const IMAGE_CATEGORIES = [
  { value: 'ROLE_USE_CASE', label: 'Section 4: Use Case Diagram' },
  { value: 'FEATURE_FLOW', label: 'Section 5: Activity / Flow Diagram' },
  { value: 'FEATURE_SCREEN', label: 'Section 5: Mockup / Screenshot UI' },
  { value: 'ARCH_SYSTEM', label: 'Section 6: System Architecture' },
  { value: 'ARCH_ERD', label: 'Section 6: ERD / Skema Database' },
  { value: 'ARCH_COMPONENT', label: 'Section 6: Component Integration' },
  { value: 'SKIP', label: 'Lewati (Jangan Simpan)' },
] as const

const step = ref<'upload' | 'preview'>('upload')
const selectedFile = ref<File | null>(null)
const isDragging = ref(false)
const isParsing = ref(false)
const isApplying = ref(false)
const errorMessage = ref('')
const progressText = ref('')
const elapsedSec = ref(0)

const parseJobId = ref('')
const isScannedPdf = ref(false)
const parsedData = ref<Record<string, any> | null>(null)
const mergeMode = ref<'SMART_MERGE' | 'OVERWRITE'>('SMART_MERGE')
const selectedSections = ref<number[]>([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
const expandedSections = ref<number[]>([1, 4, 5])

interface EditableImageMapping {
  image_id: string
  filename: string
  width: number
  height: number
  heading: string
  caption_before: string
  caption_after: string
  thumbnail_base64: string
  category: string
  title: string
  description: string
  matched_feature_name: string
}

const imageMappings = ref<EditableImageMapping[]>([])

const soldesPoller = useJobPoller()
watch(soldesPoller.elapsedSeconds, (sec) => {
  elapsedSec.value = sec
})

const resetState = () => {
  soldesPoller.stop()
  step.value = 'upload'
  selectedFile.value = null
  isParsing.value = false
  isApplying.value = false
  errorMessage.value = ''
  progressText.value = ''
  elapsedSec.value = 0
  parseJobId.value = ''
  isScannedPdf.value = false
  parsedData.value = null
  mergeMode.value = 'SMART_MERGE'
  selectedSections.value = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
  expandedSections.value = [1, 4, 5]
  imageMappings.value = []
}

watch(
  () => props.open,
  (val) => {
    if (val) resetState()
    else soldesPoller.stop()
  },
  { immediate: true }
)

const availableFeatureOptions = computed(() => {
  const extracted = (parsedData.value?.section_5_features || [])
    .map((f: any) => String(f.feature_name || '').trim())
    .filter(Boolean)
  return Array.from(new Set([...extracted, ...(props.existingFeatureNames || [])]))
})

const sectionPreviewList = computed(() => {
  const d = parsedData.value || {}
  const sec2FilledCount = Object.values(d.section_2_information || {}).filter(
    (v) => v !== null && v !== undefined && String(v).trim() !== ''
  ).length
  const images = imageMappings.value

  return [
    {
      num: 1,
      title: 'Section 1: About',
      countLabel: d.section_1_about?.overview ? 'Terisi' : 'Kosong',
      hasData: Boolean(d.section_1_about?.overview || d.section_1_about?.objective),
      preview: d.section_1_about?.overview || 'Tidak ditemukan ringkasan di dokumen.',
    },
    {
      num: 2,
      title: 'Section 2: Information',
      countLabel: `${sec2FilledCount} field`,
      hasData: sec2FilledCount > 0,
      preview: [
        d.section_2_information?.solution_design_no && `No. SDD: ${d.section_2_information.solution_design_no}`,
        d.section_2_information?.rfc_number && `RFC: ${d.section_2_information.rfc_number}`,
        d.section_2_information?.developer && `Pengembang: ${d.section_2_information.developer}`,
      ]
        .filter(Boolean)
        .join(' · ') || 'Tidak ada metadata tambahan terdeteksi.',
    },
    {
      num: 3,
      title: 'Section 3: Links',
      countLabel: `${(d.section_3_links || []).length} tautan`,
      hasData: (d.section_3_links || []).length > 0,
      preview: (d.section_3_links || []).map((l: any) => `${l.label}: ${l.url}`).join('\n') || 'Tidak ada tautan.',
    },
    {
      num: 4,
      title: 'Section 4: Roles & Use Case Diagram',
      countLabel: `${(d.section_4_roles || []).length} role, ${images.filter((i) => i.category === 'ROLE_USE_CASE').length} gambar`,
      hasData: (d.section_4_roles || []).length > 0 || images.some((i) => i.category === 'ROLE_USE_CASE'),
      preview: (d.section_4_roles || []).map((r: any) => `• ${r.role_name} (${r.access_level})`).join('\n') || 'Tidak ada role.',
    },
    {
      num: 5,
      title: 'Section 5: Features, Flows & Mockup UI',
      countLabel: `${(d.section_5_features || []).length} fitur, ${images.filter((i) => i.category === 'FEATURE_FLOW' || i.category === 'FEATURE_SCREEN').length} gambar`,
      hasData:
        (d.section_5_features || []).length > 0 ||
        images.some((i) => i.category === 'FEATURE_FLOW' || i.category === 'FEATURE_SCREEN'),
      preview:
        (d.section_5_features || []).map((f: any) => `• ${f.feature_name}`).join('\n') || 'Tidak ada fitur terdeteksi.',
    },
    {
      num: 6,
      title: 'Section 6: Architecture & Diagrams',
      countLabel: `${(d.section_6_architecture_layers || []).length} layer, ${images.filter((i) => i.category.startsWith('ARCH_')).length} gambar`,
      hasData:
        (d.section_6_architecture_layers || []).length > 0 ||
        images.some((i) => i.category.startsWith('ARCH_')),
      preview:
        (d.section_6_architecture_layers || []).map((l: any) => `${l.layer_order}. ${l.layer_name} (${l.layer_type})`).join('\n') ||
        'Tidak ada layer arsitektur.',
    },
    {
      num: 7,
      title: 'Section 7: Technology Stack',
      countLabel: `${(d.section_7_tech_stack || []).length} teknologi`,
      hasData: (d.section_7_tech_stack || []).length > 0,
      preview:
        (d.section_7_tech_stack || []).map((t: any) => `• [${t.category}] ${t.technology_name}`).join('\n') ||
        'Tidak ada tech stack.',
    },
    {
      num: 8,
      title: 'Section 8: Development History',
      countLabel: `${(d.section_8_history || []).length} riwayat`,
      hasData: (d.section_8_history || []).length > 0,
      preview:
        (d.section_8_history || []).map((h: any) => `• ${h.history_date || '-'}: ${h.title}`).join('\n') ||
        'Tidak ada riwayat revisi.',
    },
    {
      num: 9,
      title: 'Section 9: Team',
      countLabel: `${(d.section_9_team || []).length} anggota`,
      hasData: (d.section_9_team || []).length > 0,
      preview:
        (d.section_9_team || []).map((m: any) => `• ${m.name} (${m.role})`).join('\n') ||
        'Tidak ada anggota tim.',
    },
    {
      num: 10,
      title: 'Section 10: Lampirkan Berkas SolDes Asli (FSD, SHA-256)',
      countLabel: selectedFile.value ? selectedFile.value.name : 'Berkas Asli',
      hasData: true,
      preview: 'Berkas SolDes yang diunggah akan disimpan otomatis ke Section 10 sebagai kategori FSD.',
    },
  ]
})

const validateAndAssignFile = (file: File | null | undefined) => {
  if (!file) return
  errorMessage.value = ''
  const lower = file.name.toLowerCase()
  if (!lower.endsWith('.docx') && !lower.endsWith('.pdf')) {
    errorMessage.value = 'Format berkas tidak valid. Harap pilih berkas .docx atau .pdf.'
    return
  }
  if (file.size > MAX_DOCUMENT_SIZE_MB * 1024 * 1024) {
    errorMessage.value = `Ukuran berkas melebihi batas maksimum ${MAX_DOCUMENT_SIZE_MB} MB.`
    return
  }
  selectedFile.value = file
}

const handleFileInputChange = (e: Event) => {
  const input = e.target as HTMLInputElement
  validateAndAssignFile(input.files?.[0])
  input.value = ''
}

const handleDrop = (e: DragEvent) => {
  isDragging.value = false
  validateAndAssignFile(e.dataTransfer?.files?.[0])
}

const toggleSection = (num: number) => {
  const idx = selectedSections.value.indexOf(num)
  if (idx >= 0) selectedSections.value.splice(idx, 1)
  else selectedSections.value.push(num)
}

const toggleExpand = (num: number) => {
  const idx = expandedSections.value.indexOf(num)
  if (idx >= 0) expandedSections.value.splice(idx, 1)
  else expandedSections.value.push(num)
}

const handleStartParse = async () => {
  if (!selectedFile.value || isParsing.value) return
  errorMessage.value = ''
  isParsing.value = true
  progressText.value = 'Mengunggah berkas SolDes ke mesin ekstraksi...'
  elapsedSec.value = 0

  const basePath = `/applications/${props.appId}/versions/${props.versionId}`
  try {
    const formData = new FormData()
    formData.append('file', selectedFile.value)

    const startRes = await fetchApi<any>(`${basePath}/soldes/parse`, {
      method: 'POST',
      body: formData,
    })

    const jobId = startRes.data?.job_id
    if (!jobId) throw new Error('Server tidak mengembalikan ID job ekstraksi.')
    parseJobId.value = jobId

    await soldesPoller.start({
      intervalMs: 2000,
      poll: async (signal) => {
        const pollRes = await fetchApi<any>(`${basePath}/soldes/parse/${jobId}`, { signal })
        const data = pollRes.data || {}
        if (data.status === 'failed') {
          throw new Error(data.error || 'Gagal mengekstrak berkas SolDes.')
        }
        return data
      },
      isFinished: (data) => data.status === 'done',
      onProgress: (data) => {
        if (data.progress) progressText.value = data.progress
      },
      onComplete: (data) => {
        isScannedPdf.value = Boolean(data.is_scanned_pdf)
        parsedData.value = data.parsed_data || {}
        imageMappings.value = (data.extracted_images || []).map((im: any) => ({
          image_id: im.image_id,
          filename: im.filename,
          width: im.width,
          height: im.height,
          heading: im.heading || '',
          caption_before: im.caption_before || '',
          caption_after: im.caption_after || '',
          thumbnail_base64: im.thumbnail_base64 || '',
          category: im.suggested_category || 'SKIP',
          title: im.suggested_title || im.filename,
          description: im.suggested_description || '',
          matched_feature_name: im.suggested_feature_name || '',
        }))

        // Auto-select only sections that actually have content + Section 10
        selectedSections.value = sectionPreviewList.value
          .filter((s) => s.hasData)
          .map((s) => s.num)

        step.value = 'preview'
      },
      onError: (err) => {
        errorMessage.value = err?.data?.message || err?.message || 'Gagal mem-parse berkas SolDes.'
      },
    })
  } catch (err: any) {
    errorMessage.value = err?.data?.message || err?.message || 'Gagal mem-parse berkas SolDes.'
  } finally {
    soldesPoller.stop()
    isParsing.value = false
  }
}

const handleApplyImport = async () => {
  if (!parseJobId.value || selectedSections.value.length === 0 || isApplying.value) return
  errorMessage.value = ''
  isApplying.value = true

  try {
    const basePath = `/applications/${props.appId}/versions/${props.versionId}`
    await fetchApi<any>(`${basePath}/soldes/apply`, {
      method: 'POST',
      body: {
        parse_job_id: parseJobId.value,
        selected_sections: selectedSections.value,
        merge_mode: mergeMode.value,
        image_mappings: imageMappings.value.map((im) => ({
          image_id: im.image_id,
          category: im.category,
          title: im.title.trim() || im.filename,
          description: im.description.trim(),
          matched_feature_name:
            im.category === 'FEATURE_FLOW' || im.category === 'FEATURE_SCREEN'
              ? im.matched_feature_name || null
              : null,
        })),
      },
    })

    toast.success(
      'Import SolDes Berhasil',
      `${selectedSections.value.length} seksi dokumentasi berhasil diterapkan ke versi v${props.versionNumber}.`
    )
    emit('applied')
  } catch (err: any) {
    errorMessage.value = err?.data?.message || err?.message || 'Gagal menerapkan hasil ekstraksi SolDes.'
  } finally {
    isApplying.value = false
  }
}
</script>

<template>
  <Teleport to="body">
    <Transition name="kms-modal">
      <div
        v-if="open"
        class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
        @click.self="!isParsing && !isApplying && emit('close')"
      >
        <div class="w-full max-w-4xl rounded-2xl bg-white p-6 shadow-2xl border border-slate-200/80 max-h-[92vh] flex flex-col">
          <!-- Header -->
          <div class="flex items-start justify-between gap-3 pb-4 border-b border-slate-100 shrink-0">
            <div class="flex items-center gap-3">
              <div class="w-11 h-11 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center text-[#0066b3] shrink-0">
                <FileUp class="w-5 h-5" />
              </div>
              <div>
                <h3 class="text-base font-bold text-slate-900">
                  Import dari Dokumen SolDes (.docx / .pdf)
                </h3>
                <p class="text-xs text-slate-500 mt-0.5">
                  Ekstrak otomatis isi teks, tabel, dan diagram/mockup gambar untuk mengisi 10 Section {{ applicationName }} (v{{ versionNumber }}).
                </p>
              </div>
            </div>
            <button
              v-if="!isParsing && !isApplying"
              type="button"
              aria-label="Tutup modal"
              @click="emit('close')"
              class="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer"
            >
              <X class="w-5 h-5" />
            </button>
          </div>

          <!-- Body -->
          <div class="flex-1 overflow-y-auto min-h-0 py-4 space-y-4 pr-1">
            <!-- Error Alert -->
            <div
              v-if="errorMessage"
              class="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium flex items-start gap-2.5"
            >
              <AlertCircle class="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <div class="flex-1">{{ errorMessage }}</div>
            </div>

            <!-- Step 1: Upload & parse -->
            <div v-if="step === 'upload'" class="space-y-4">
              <label
                class="flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed p-8 text-center transition cursor-pointer"
                :class="
                  isDragging
                    ? 'border-[#0066b3] bg-blue-50/70'
                    : 'border-slate-300 bg-slate-50/60 hover:border-[#0066b3] hover:bg-blue-50/30'
                "
                @dragover.prevent="isDragging = true"
                @dragleave.prevent="isDragging = false"
                @drop.prevent="handleDrop"
              >
                <input
                  type="file"
                  accept=".docx,.pdf"
                  class="hidden"
                  :disabled="isParsing"
                  @change="handleFileInputChange"
                />
                <div class="w-12 h-12 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-[#0066b3] shadow-2xs">
                  <FileText class="w-6 h-6" />
                </div>
                <div>
                  <p class="text-sm font-bold text-slate-800">
                    {{ selectedFile ? selectedFile.name : 'Klik atau seret berkas SolDes ke sini' }}
                  </p>
                  <p class="text-xs text-slate-500 mt-1">
                    Mendukung <strong>.docx</strong> dan <strong>.pdf</strong> (template PREMCO, SolDes lama, maupun PDF hasil scan) · Maks. {{ MAX_DOCUMENT_SIZE_MB }} MB
                  </p>
                  <p v-if="selectedFile" class="text-xs font-semibold text-[#0066b3] mt-1">
                    Ukuran: {{ (selectedFile.size / (1024 * 1024)).toFixed(2) }} MB (Siap diekstrak)
                  </p>
                </div>
              </label>

              <div
                v-if="isParsing"
                class="rounded-2xl border border-blue-200 bg-blue-50/60 p-4 flex items-center justify-between gap-3"
              >
                <div class="flex items-center gap-2.5 text-xs font-semibold text-[#0066b3]">
                  <Loader2 class="w-4 h-4 animate-spin shrink-0" />
                  <span>{{ progressText }}</span>
                </div>
                <span class="font-mono text-xs font-bold text-slate-600">{{ elapsedSec }} dtk</span>
              </div>
            </div>

            <!-- Step 2: Preview & selective apply -->
            <div v-else class="space-y-5">
              <!-- Scanned PDF Warning -->
              <div
                v-if="isScannedPdf"
                class="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-start gap-2.5"
              >
                <AlertTriangle class="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <strong>Dokumen PDF Hasil Scan Terdeteksi:</strong> Konten dibaca menggunakan Vision AI. Harap tinjau ringkasan per section dan pemetaan gambar sebelum menekan <em>Terapkan ke Dokumentasi</em>.
                </div>
              </div>

              <!-- Merge Mode Selector -->
              <div class="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 space-y-2.5">
                <p class="text-xs font-bold text-slate-800">Mode Penggabungan Data ke Database KMS</p>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <label
                    class="flex items-start gap-2.5 rounded-xl border p-3 cursor-pointer transition"
                    :class="
                      mergeMode === 'SMART_MERGE'
                        ? 'border-[#0066b3] bg-white ring-1 ring-[#0066b3]/20'
                        : 'border-slate-200 bg-white/70'
                    "
                  >
                    <input v-model="mergeMode" type="radio" value="SMART_MERGE" class="mt-0.5 text-[#0066b3]" />
                    <div>
                      <p class="font-bold text-slate-900">Smart Merge (Direkomendasikan)</p>
                      <p class="text-[11px] text-slate-500 mt-0.5">
                        Pertahankan isian manual yang sudah ada, hanya tambahkan item baru &amp; isi bagian yang kosong.
                      </p>
                    </div>
                  </label>
                  <label
                    class="flex items-start gap-2.5 rounded-xl border p-3 cursor-pointer transition"
                    :class="
                      mergeMode === 'OVERWRITE'
                        ? 'border-[#c8102e] bg-white ring-1 ring-[#c8102e]/20'
                        : 'border-slate-200 bg-white/70'
                    "
                  >
                    <input v-model="mergeMode" type="radio" value="OVERWRITE" class="mt-0.5 text-[#c8102e]" />
                    <div>
                      <p class="font-bold text-slate-900">Overwrite (Timpa Seksi Terpilih)</p>
                      <p class="text-[11px] text-slate-500 mt-0.5">
                        Ganti seluruh isi pada section yang dicentang dengan data terbaru dari SolDes.
                      </p>
                    </div>
                  </label>
                </div>
              </div>

              <!-- 10-Section Checklist -->
              <div class="space-y-2">
                <div class="flex items-center justify-between">
                  <p class="text-xs font-bold text-slate-800">
                    Pilih Section yang Akan Diterapkan ({{ selectedSections.length }}/10 terpilih)
                  </p>
                  <button
                    type="button"
                    @click="selectedSections = selectedSections.length === 10 ? [] : [1,2,3,4,5,6,7,8,9,10]"
                    class="text-xs font-semibold text-[#0066b3] hover:underline cursor-pointer"
                  >
                    {{ selectedSections.length === 10 ? 'Kosongkan Pilihan' : 'Pilih Semua' }}
                  </button>
                </div>

                <div class="divide-y divide-slate-200/80 rounded-2xl border border-slate-200/80 bg-white overflow-hidden">
                  <div v-for="sec in sectionPreviewList" :key="sec.num" class="p-3">
                    <div class="flex items-center justify-between gap-3">
                      <label class="flex items-center gap-2.5 cursor-pointer flex-1 min-w-0">
                        <input
                          type="checkbox"
                          :checked="selectedSections.includes(sec.num)"
                          @change="toggleSection(sec.num)"
                          class="w-4 h-4 rounded text-[#0066b3] border-slate-300"
                        />
                        <span class="text-xs font-bold text-slate-800 truncate">{{ sec.title }}</span>
                        <span
                          class="px-2 py-0.5 rounded-lg text-[11px] font-semibold border shrink-0"
                          :class="
                            sec.hasData
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-slate-50 text-slate-500 border-slate-200'
                          "
                        >
                          {{ sec.countLabel }}
                        </span>
                      </label>
                      <button
                        type="button"
                        :aria-label="expandedSections.includes(sec.num) ? 'Tutup pratinjau seksi' : 'Buka pratinjau seksi'"
                        @click="toggleExpand(sec.num)"
                        class="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
                      >
                        <ChevronUp v-if="expandedSections.includes(sec.num)" class="w-4 h-4" />
                        <ChevronDown v-else class="w-4 h-4" />
                      </button>
                    </div>
                    <pre
                      v-if="expandedSections.includes(sec.num)"
                      class="mt-2 ml-6 p-2.5 rounded-xl bg-slate-50 border border-slate-200/70 text-[11px] text-slate-600 whitespace-pre-wrap font-sans max-h-36 overflow-y-auto"
                    >{{ sec.preview }}</pre>
                  </div>
                </div>
              </div>

              <!-- Visual Asset Mapper (Use Case, Activity, Mockup UI, Arch/ERD) -->
              <div v-if="imageMappings.length > 0" class="space-y-2.5">
                <div class="flex items-center gap-2">
                  <ImageIcon class="w-4 h-4 text-[#0066b3]" />
                  <p class="text-xs font-bold text-slate-800">
                    Pemetaan Gambar &amp; Diagram Terdeteksi ({{ imageMappings.length }} Gambar)
                  </p>
                </div>

                <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div
                    v-for="im in imageMappings"
                    :key="im.image_id"
                    class="rounded-2xl border border-slate-200/80 bg-white p-3 space-y-2.5"
                    :class="im.category === 'SKIP' ? 'opacity-60 bg-slate-50' : ''"
                  >
                    <div class="flex gap-3 items-start">
                      <img
                        v-if="im.thumbnail_base64"
                        :src="`data:image/jpeg;base64,${im.thumbnail_base64}`"
                        :alt="im.title"
                        class="w-24 h-20 object-contain rounded-xl border border-slate-200 bg-slate-50 shrink-0"
                      />
                      <div class="min-w-0 flex-1 space-y-1">
                        <p class="text-[11px] font-bold text-slate-700 truncate" :title="im.heading">
                          {{ im.heading || im.filename }}
                        </p>
                        <p v-if="im.caption_after || im.caption_before" class="text-[11px] text-slate-500 line-clamp-2">
                          {{ im.caption_after || im.caption_before }}
                        </p>
                        <span class="inline-block text-[10px] font-mono text-slate-400">
                          {{ im.width }}×{{ im.height }}px
                        </span>
                      </div>
                    </div>

                    <div class="space-y-2 pt-1 border-t border-slate-100">
                      <select
                        v-model="im.category"
                        class="w-full h-9 px-2.5 rounded-xl border border-slate-200/80 bg-slate-50 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0066b3]/30"
                      >
                        <option v-for="cat in IMAGE_CATEGORIES" :key="cat.value" :value="cat.value">
                          {{ cat.label }}
                        </option>
                      </select>

                      <input
                        v-if="im.category !== 'SKIP'"
                        v-model="im.title"
                        type="text"
                        placeholder="Judul diagram / nama layar"
                        class="w-full h-9 px-2.5 rounded-xl border border-slate-200/80 bg-slate-50 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0066b3]/30"
                      />

                      <select
                        v-if="im.category === 'FEATURE_FLOW' || im.category === 'FEATURE_SCREEN'"
                        v-model="im.matched_feature_name"
                        class="w-full h-9 px-2.5 rounded-xl border border-slate-200/80 bg-slate-50 text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0066b3]/30"
                      >
                        <option value="">-- Kaitkan ke Fitur Utama (Auto) --</option>
                        <option v-for="fn in availableFeatureOptions" :key="fn" :value="fn">
                          Fitur: {{ fn }}
                        </option>
                      </select>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- Footer -->
          <div class="pt-4 border-t border-slate-100 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 shrink-0">
            <button
              v-if="step === 'preview'"
              type="button"
              :disabled="isApplying"
              @click="resetState"
              class="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              <RotateCcw class="w-3.5 h-3.5" />
              <span>Ulangi Upload</span>
            </button>
            <span v-else class="text-[11px] text-slate-500">
              * Hanya berlaku pada versi berstatus DRAFT / REJECTED.
            </span>

            <div class="flex items-center gap-2">
              <button
                type="button"
                :disabled="isParsing || isApplying"
                @click="emit('close')"
                class="h-10 px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer disabled:opacity-50"
              >
                Batal
              </button>

              <button
                v-if="step === 'upload'"
                type="button"
                :disabled="!selectedFile || isParsing"
                @click="handleStartParse"
                class="inline-flex items-center gap-2 h-10 px-4 rounded-xl text-xs font-bold bg-[#0066b3] hover:bg-[#005291] text-white transition cursor-pointer disabled:opacity-50"
              >
                <Loader2 v-if="isParsing" class="w-4 h-4 animate-spin" />
                <FileUp v-else class="w-4 h-4" />
                <span>{{ isParsing ? 'Sedang Mengekstrak...' : 'Mulai Ekstraksi SolDes' }}</span>
              </button>

              <button
                v-else
                type="button"
                :disabled="selectedSections.length === 0 || isApplying"
                @click="handleApplyImport"
                class="inline-flex items-center gap-2 h-10 px-4 rounded-xl text-xs font-bold bg-[#047857] hover:bg-[#065f46] text-white transition cursor-pointer disabled:opacity-50"
              >
                <Loader2 v-if="isApplying" class="w-4 h-4 animate-spin" />
                <CheckCircle2 v-else class="w-4 h-4" />
                <span>{{ isApplying ? 'Menerapkan ke KMS...' : 'Terapkan ke Dokumentasi' }}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
