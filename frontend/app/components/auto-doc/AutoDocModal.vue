<script setup lang="ts">
import {
  FileOutput,
  FileDown,
  X,
  Layers,
  GitBranch,
  Trash2,
  Plus,
  ChevronUp,
  ChevronDown,
  ShieldCheck,
  AlertTriangle,
  AlertCircle,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Loader2,
} from 'lucide-vue-next'
import GenerateFromSectionsTab from '~/components/auto-doc/GenerateFromSectionsTab.vue'

const props = defineProps<{
  open: boolean
  initialTab?: 'sections' | 'source_code'
  app: any
  versionId: string
  versionNumber: string
  versionStatus: string
  isVersionEditable: boolean
  sectionsData: Record<string, any> | null
  isSyncingTeam?: boolean
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'generated'): void
  (e: 'sections-updated'): void
  (e: 'sync-team'): void
  (e: 'jump-to-tab', tabId: string): void
}>()

const { fetchApi } = useApi()
const toast = useToast()

const appId = computed(() => (props.app?.id || '') as string)

const autoDocModalTab = ref<'sections' | 'source_code'>('sections')
const isAutoDocRunning = ref(false)
const isSavingQuickFill = ref(false)
const showQuickFillAccordion = ref(false)
const showRepoAdvancedOptions = ref(false)
const showSoftWarningConfirm = ref(false)
const confirmContinueBtnRef = ref<HTMLButtonElement | null>(null)
const preCheckSectionRef = ref<HTMLElement | null>(null)
const autoDocError = ref('')
const autoDocJobId = ref('')
const autoDocStages = ref<string[]>([])
const autoDocElapsedSec = ref(0)
const autoDocResult = ref<any>(null)

const REPO_ROLE_TAGS = [
  'Fullstack / Monorepo',
  'Backend / API',
  'Frontend Web',
  'Mobile App',
  'Microservice / Worker',
  'Lainnya',
]

const autoDocForm = reactive({
  document_type: 'BOTH' as 'SDD' | 'UAT' | 'BOTH',
  template_id: 'premco',
  source_type: 'github' as 'github' | 'zip',
  repo_mode: 'MONOREPO' as 'MONOREPO' | 'MULTIREPO',
  github_token: '',
  monorepo_subfolders: '',
  repositories: [{ repo_tag: 'Fullstack / Monorepo', repo_url: '', branch: '' }] as Array<{
    repo_tag: string
    repo_url: string
    branch: string
  }>,
  zip_files: [] as Array<{
    repo_tag: string
    filename: string
    zip_base64: string
    error?: string
  }>,
  auto_fill_sections: true,
  merge_mode: 'SMART_MERGE' as 'SMART_MERGE' | 'OVERWRITE',
  include_drawio_bundle: true,
})

const quickFillForm = reactive({
  developer_name: '',
  analyst_name: '',
  uiux_name: '',
  solution_design_no: '',
  rfc_number: '',
  work_order_number: '',
  dev_system_type: 'NON ERP',
  business_requestor: '',
  business_user: '',
  total_users: '',
  value_rp: '',
  coverage_area: '',
  developer_org: '',
  access_internal: 'YES',
  access_internal_remark: 'Dapat diakses melalui jaringan internal korporat',
  access_published_internet: 'NO',
  access_published_internet_remark: '',
  security_penetration_test: '',
  security_secure_coding: '',
  security_reverse_proxy: '',
})

const autoDocPreCheck = computed(() => {
  const proj = props.app?.project || {}
  const team: any[] = props.sectionsData?.team || []
  const info = props.sectionsData?.information || {}

  const hasRoleInTeam = (keywords: string[]) =>
    team.some((t) => keywords.some((k) => (t.role || '').toLowerCase().includes(k)))

  const findTeamRoleName = (keywords: string[]) => {
    const found = team.find((t) => keywords.some((k) => (t.role || '').toLowerCase().includes(k)))
    return found?.name?.trim() || ''
  }

  const picName = props.app?.pic?.name || findTeamRoleName(['pic'])
  const picProjectName = proj.pic_project?.name || findTeamRoleName(['lead coordinator', 'pic project', 'team leader', 'coordinator'])
  const mgrName = proj.manager?.name || findTeamRoleName(['business process owner', 'manager', 'bpo'])
  const vpName = proj.vp?.name || findTeamRoleName(['application requestor', 'requestor', 'vp'])

  const hasPic = Boolean(picName)
  const hasPicProject = Boolean(picProjectName || proj.pic_project_id)
  const hasManager = Boolean(mgrName || proj.manager_id)
  const hasVp = Boolean(vpName || proj.vp_id)
  const hasDeveloper =
    hasRoleInTeam(['developer', 'engineer', 'programmer', 'backend', 'frontend', 'fullstack', 'mobile']) ||
    (props.app?.members?.length || 0) > 0

  const hardGates = [
    { key: 'pic', label: 'PIC Utama Aplikasi', ok: hasPic, value: picName || 'Belum ditugaskan' },
    { key: 'tl', label: 'PIC Project / Lead Coordinator', ok: hasPicProject, value: picProjectName || 'Belum ditugaskan di Proyek' },
    { key: 'mgr', label: 'Manager / Business Process Owner', ok: hasManager, value: mgrName || 'Belum ditugaskan di Proyek' },
    { key: 'vp', label: 'VP / Application Requestor', ok: hasVp, value: vpName || 'Belum ditugaskan di Proyek' },
    { key: 'dev', label: 'Minimal 1 Developer (Section 9 Team)', ok: hasDeveloper, value: hasDeveloper ? 'Tersedia' : 'Belum diisi' },
  ]

  const hasAnalyst = hasRoleInTeam(['analyst'])
  const hasUiUx = hasRoleInTeam(['ui/ux', 'ui', 'ux', 'designer'])
  const hasRfcOrSd = Boolean(info.rfc_number?.trim() || info.solution_design_no?.trim())
  const hasDemographics = Boolean(info.total_users?.trim() && info.coverage_area?.trim())
  const hasSecurity = Boolean(info.security_penetration_test?.trim() || info.security_secure_coding?.trim())

  const softWarnings = [
    { key: 'analyst', label: 'IT Solution Analyst', ok: hasAnalyst },
    { key: 'uiux', label: 'Design UI/UX', ok: hasUiUx },
    { key: 'rfc', label: 'No. SDD / RFC', ok: hasRfcOrSd },
    { key: 'demo', label: 'Estimasi Pengguna & Cakupan', ok: hasDemographics },
    { key: 'sec', label: 'Checklist Security', ok: hasSecurity },
  ]

  const missingSoft = softWarnings.filter((s) => !s.ok)

  return {
    hardGates,
    hardGatePassedCount: hardGates.filter((h) => h.ok).length,
    allHardGatesOk: hardGates.every((h) => h.ok),
    softWarnings,
    missingSoftCount: missingSoft.length,
    missingSoftLabels: missingSoft.map((s) => s.label),
  }
})

const autoDocPoller = useJobPoller()
watch(autoDocPoller.elapsedSeconds, (sec) => {
  autoDocElapsedSec.value = sec
})

const initModalState = () => {
  const requested = props.initialTab === 'source_code' ? 'source_code' : 'sections'
  autoDocModalTab.value = props.isVersionEditable ? requested : 'sections'
  autoDocError.value = ''
  autoDocResult.value = null
  autoDocJobId.value = ''
  autoDocStages.value = []
  autoDocElapsedSec.value = 0

  const info = props.sectionsData?.information || {}
  quickFillForm.developer_name = ''
  quickFillForm.analyst_name = ''
  quickFillForm.uiux_name = ''
  quickFillForm.solution_design_no = info.solution_design_no || ''
  quickFillForm.rfc_number = info.rfc_number || ''
  quickFillForm.work_order_number = info.work_order_number || ''
  quickFillForm.dev_system_type = info.dev_system_type || 'NON ERP'
  quickFillForm.business_requestor = info.business_requestor || props.app?.division || ''
  quickFillForm.business_user = info.business_user || ''
  quickFillForm.total_users = info.total_users || ''
  quickFillForm.value_rp = info.value_rp || ''
  quickFillForm.coverage_area = info.coverage_area || ''
  quickFillForm.developer_org = info.developer || ''
  quickFillForm.access_internal = info.access_internal || 'YES'
  quickFillForm.access_internal_remark = info.access_internal_remark || 'Dapat diakses melalui jaringan internal korporat'
  quickFillForm.access_published_internet = info.access_published_internet || 'NO'
  quickFillForm.access_published_internet_remark = info.access_published_internet_remark || ''
  quickFillForm.security_penetration_test = info.security_penetration_test || ''
  quickFillForm.security_secure_coding = info.security_secure_coding || ''
  quickFillForm.security_reverse_proxy = info.security_reverse_proxy || ''

  // Pre-fill repositories from Section 3 (Links) with type REPOSITORY
  const repoLinks = (props.sectionsData?.links || []).filter(
    (l: any) => (l.link_type || '').toUpperCase() === 'REPOSITORY' && l.url
  )
  if (repoLinks.length > 1) {
    autoDocForm.repo_mode = 'MULTIREPO'
    autoDocForm.repositories = repoLinks.map((l: any) => {
      const cleanedLabel = (l.label || '').replace(/^Repository\s+/i, '').trim()
      const matchedTag = REPO_ROLE_TAGS.find((t) => t.toLowerCase() === cleanedLabel.toLowerCase())
      return {
        repo_tag: matchedTag || cleanedLabel || 'Backend / API',
        repo_url: l.url,
        branch: '',
      }
    })
  } else if (repoLinks.length === 1) {
    autoDocForm.repo_mode = 'MONOREPO'
    autoDocForm.repositories = [
      {
        repo_tag: 'Fullstack / Monorepo',
        repo_url: repoLinks[0].url,
        branch: '',
      },
    ]
  } else {
    autoDocForm.repo_mode = 'MONOREPO'
    autoDocForm.repositories = [{ repo_tag: 'Fullstack / Monorepo', repo_url: '', branch: '' }]
  }

  showSoftWarningConfirm.value = false
  showRepoAdvancedOptions.value = Boolean(autoDocForm.monorepo_subfolders.trim() || autoDocForm.github_token.trim())
  showQuickFillAccordion.value = !autoDocPreCheck.value.allHardGatesOk
}

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      initModalState()
    } else {
      autoDocPoller.stop()
      autoDocForm.github_token = ''
    }
  },
  { immediate: true }
)

onUnmounted(() => {
  autoDocPoller.stop()
  autoDocForm.github_token = ''
})

const handleFocusPreCheckAccordion = () => {
  showSoftWarningConfirm.value = false
  showQuickFillAccordion.value = true
  nextTick(() => {
    preCheckSectionRef.value?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  })
}

const handleSaveQuickFillMetadata = async () => {
  if (!appId.value || !props.versionId) return
  isSavingQuickFill.value = true
  autoDocError.value = ''
  const basePath = `/applications/${appId.value}/versions/${props.versionId}`
  try {
    const curInfo = props.sectionsData?.information || {}
    await fetchApi<any>(`${basePath}/information`, {
      method: 'PUT',
      body: {
        status: curInfo.status || 'ACTIVE',
        first_developed: curInfo.first_developed ? curInfo.first_developed.split('T')[0] : null,
        total_users: quickFillForm.total_users.trim() || null,
        developer: quickFillForm.developer_org.trim() || null,
        solution_design_no: quickFillForm.solution_design_no.trim() || null,
        rfc_number: quickFillForm.rfc_number.trim() || null,
        work_order_number: quickFillForm.work_order_number.trim() || null,
        document_classification: curInfo.document_classification || 'Internal',
        dev_system_type: quickFillForm.dev_system_type || 'NON ERP',
        business_relationship_no: curInfo.business_relationship_no || null,
        business_it_solution_no: curInfo.business_it_solution_no || null,
        value_chain: curInfo.value_chain || null,
        application_landscape: curInfo.application_landscape || null,
        business_requestor: quickFillForm.business_requestor.trim() || null,
        business_user: quickFillForm.business_user.trim() || null,
        value_rp: quickFillForm.value_rp.trim() || null,
        coverage_area: quickFillForm.coverage_area.trim() || null,
        access_internal: quickFillForm.access_internal || 'YES',
        access_internal_remark: quickFillForm.access_internal_remark.trim() || null,
        access_published_internet: quickFillForm.access_published_internet || 'NO',
        access_published_internet_remark: quickFillForm.access_published_internet_remark.trim() || null,
        security_penetration_test: quickFillForm.security_penetration_test.trim() || null,
        security_secure_coding: quickFillForm.security_secure_coding.trim() || null,
        security_reverse_proxy: quickFillForm.security_reverse_proxy.trim() || null,
      },
    })

    const teamToAppend: Array<{ role: string; name: string }> = []
    if (quickFillForm.developer_name.trim()) {
      teamToAppend.push({ role: 'Developer', name: quickFillForm.developer_name.trim() })
    }
    if (quickFillForm.analyst_name.trim()) {
      teamToAppend.push({ role: 'IT Solution Analyst', name: quickFillForm.analyst_name.trim() })
    }
    if (quickFillForm.uiux_name.trim()) {
      teamToAppend.push({ role: 'Design UI/UX', name: quickFillForm.uiux_name.trim() })
    }

    for (const item of teamToAppend) {
      await fetchApi<any>(`${basePath}/team`, {
        method: 'POST',
        body: item,
      })
    }

    quickFillForm.developer_name = ''
    quickFillForm.analyst_name = ''
    quickFillForm.uiux_name = ''
    emit('sections-updated')
    showQuickFillAccordion.value = false
    showSoftWarningConfirm.value = false
    toast.success('Metadata Tersimpan', 'Data Section 2 (Information) dan Section 9 (Team) berhasil disimpan ke database KMS.')
  } catch (err: any) {
    autoDocError.value = err?.message || 'Gagal menyimpan Quick-Fill metadata ke database.'
  } finally {
    isSavingQuickFill.value = false
  }
}

const addAutoDocRepoRow = () => {
  const nextTags = ['Backend / API', 'Frontend Web', 'Mobile App', 'Microservice / Worker']
  const nextTag = nextTags[autoDocForm.repositories.length % nextTags.length] || 'Lainnya'
  autoDocForm.repositories.push({ repo_tag: nextTag, repo_url: '', branch: '' })
}

const removeAutoDocRepoRow = (index: number) => {
  if (autoDocForm.repositories.length > 1) {
    autoDocForm.repositories.splice(index, 1)
  }
}

const handleAutoDocZipChange = (event: Event) => {
  const input = event.target as HTMLInputElement
  const files = input.files
  if (!files || !files.length) return

  Array.from(files).forEach((file) => {
    if (file.size > 50 * 1024 * 1024) {
      autoDocError.value = `Berkas ${file.name} terlalu besar (> 50 MB). Kecualikan folder node_modules atau venv.`
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      autoDocForm.zip_files.push({
        repo_tag: autoDocForm.repo_mode === 'MONOREPO' ? 'Fullstack / Monorepo' : file.name.replace(/\.zip$/i, ''),
        filename: file.name,
        zip_base64: String(reader.result || ''),
      })
    }
    reader.readAsDataURL(file)
  })
  input.value = ''
}

const removeAutoDocZipRow = (index: number) => {
  autoDocForm.zip_files.splice(index, 1)
}

const handleStartAutoGenerate = async (bypassSoftWarning = false) => {
  if (!appId.value || !props.versionId) return
  autoDocError.value = ''

  if (!autoDocPreCheck.value.allHardGatesOk) {
    autoDocError.value =
      'Prasyarat wajib (Hard-Gate) belum terpenuhi. Pastikan 4 Pejabat Persetujuan dan minimal 1 Developer telah terdaftar.'
    handleFocusPreCheckAccordion()
    return
  }

  const subfolders =
    autoDocForm.repo_mode === 'MONOREPO' && autoDocForm.monorepo_subfolders.trim()
      ? autoDocForm.monorepo_subfolders
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : undefined

  let repositoriesPayload: any[] = []
  let zipFilesPayload: any[] | undefined = undefined

  if (autoDocForm.source_type === 'github') {
    const activeRepos =
      autoDocForm.repo_mode === 'MONOREPO'
        ? autoDocForm.repositories.slice(0, 1)
        : autoDocForm.repositories

    const validRepos = activeRepos.filter((r) => r.repo_url.trim())
    if (validRepos.length === 0) {
      autoDocError.value = 'Harap masukkan minimal 1 URL Repository GitHub yang valid.'
      showSoftWarningConfirm.value = false
      return
    }
    repositoriesPayload = validRepos.map((r) => ({
      repo_tag: r.repo_tag || 'Backend / API',
      repo_url: r.repo_url.trim(),
      branch: r.branch.trim() || undefined,
      subfolders,
    }))
  } else {
    if (autoDocForm.zip_files.length === 0) {
      autoDocError.value = 'Harap pilih minimal 1 berkas arsip .zip source code.'
      showSoftWarningConfirm.value = false
      return
    }
    zipFilesPayload = autoDocForm.zip_files.map((z) => ({
      repo_tag: z.repo_tag || 'Source Code',
      filename: z.filename,
      zip_base64: z.zip_base64,
      subfolders,
    }))
  }

  if (!bypassSoftWarning && autoDocPreCheck.value.missingSoftCount > 0) {
    showSoftWarningConfirm.value = true
    nextTick(() => {
      confirmContinueBtnRef.value?.focus()
    })
    return
  }
  showSoftWarningConfirm.value = false

  isAutoDocRunning.value = true
  autoDocResult.value = null
  autoDocStages.value = ['Mengirim metadata KMS & Logo Pertamina ke layanan Auto-Doc Generator...']
  autoDocElapsedSec.value = 0

  const basePath = `/applications/${appId.value}/versions/${props.versionId}`
  try {
    const startRes = await fetchApi<any>(`${basePath}/documents/auto-generate`, {
      method: 'POST',
      body: {
        document_type: autoDocForm.document_type,
        template_id: autoDocForm.template_id,
        repo_mode: autoDocForm.repo_mode,
        github_token: autoDocForm.github_token.trim() || undefined,
        repositories: repositoriesPayload,
        zip_files: zipFilesPayload,
        auto_fill_sections: autoDocForm.auto_fill_sections,
        merge_mode: autoDocForm.merge_mode,
        include_drawio_bundle: autoDocForm.include_drawio_bundle,
      },
    })

    const jobId = startRes.data?.job_id
    if (!jobId) {
      throw new Error('Tidak mendapatkan ID job dari server.')
    }
    autoDocJobId.value = jobId

    await autoDocPoller.start({
      intervalMs: 2500,
      poll: async (signal) => {
        const pollRes = await fetchApi<any>(`${basePath}/documents/auto-generate/${jobId}`, { signal })
        const job = pollRes.data || {}
        if (job.status === 'failed') {
          throw new Error(job.error || 'Proses pembuatan dokumen gagal di layanan Auto-Doc.')
        }
        return job
      },
      isFinished: (job) => job.status === 'done',
      onProgress: (job) => {
        if (job.progress && autoDocStages.value[autoDocStages.value.length - 1] !== job.progress) {
          autoDocStages.value.push(job.progress)
        }
      },
      onComplete: async (job) => {
        autoDocResult.value = job
        emit('generated')
        toast.success(
          'Auto-Generate Selesai',
          'Dokumen .docx (SHA-256) telah tersimpan di Section 10 dan seksi dokumentasi KMS telah disinkronkan!'
        )
      },
      onError: (err) => {
        autoDocError.value = err?.data?.message || err?.message || 'Gagal menjalankan Auto-Generate dokumen.'
      },
    })
  } catch (err: any) {
    autoDocError.value = err?.data?.message || err?.message || 'Gagal menjalankan Auto-Generate dokumen.'
  } finally {
    autoDocPoller.stop()
    isAutoDocRunning.value = false
  }
}
</script>

<template>
  <Teleport to="body">
    <Transition name="kms-modal">
      <div
        v-if="open"
        class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
        @click.self="!isAutoDocRunning && emit('close')"
      >
        <div class="kms-modal-panel w-full max-w-3xl rounded-2xl bg-white p-6 shadow-2xl border border-slate-100 max-h-[92vh] flex flex-col">
          <!-- Modal Header -->
          <div class="flex items-start justify-between gap-3 pb-4 border-b border-slate-100 shrink-0">
            <div class="flex items-center gap-3">
              <div class="w-11 h-11 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700 shrink-0">
                <FileOutput v-if="isVersionEditable" class="w-5 h-5" />
                <FileDown v-else class="w-5 h-5" />
              </div>
              <div>
                <h3 class="text-base font-bold text-slate-900">
                  {{ isVersionEditable ? 'Generate Dokumen SDD & UAT (.docx PREMCO)' : 'Export Dokumen SDD & UAT (Mode Baca)' }}
                </h3>
                <p class="text-xs text-slate-500 mt-0.5">
                  {{
                    autoDocModalTab === 'sections'
                      ? 'Susun dokumen SDD & UAT dari 10 Section KMS beserta diagram dan mockup.'
                      : 'Scan source code untuk menyusun SDD & UAT sekaligus mengisi Section 1, 3-7.'
                  }}
                </p>
              </div>
            </div>
            <button
              v-if="!isAutoDocRunning"
              type="button"
              aria-label="Tutup modal"
              @click="emit('close')"
              class="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer"
            >
              <X class="w-5 h-5" />
            </button>
          </div>

          <!-- 2-Tab Source Switcher -->
          <div class="flex items-center gap-2 pt-3 border-b border-slate-100 pb-3 shrink-0">
            <button
              type="button"
              :disabled="isAutoDocRunning"
              @click="autoDocModalTab = 'sections'; showSoftWarningConfirm = false"
              class="px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer"
              :class="
                autoDocModalTab === 'sections'
                  ? 'bg-[#0066b3] text-white shadow-2xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              "
            >
              Dari 10 Section KMS
            </button>
            <button
              v-if="isVersionEditable"
              type="button"
              :disabled="isAutoDocRunning"
              @click="autoDocModalTab = 'source_code'; showSoftWarningConfirm = false"
              class="px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer"
              :class="
                autoDocModalTab === 'source_code'
                  ? 'bg-[#0066b3] text-white shadow-2xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              "
            >
              Dari Source Code (GitHub / ZIP)
            </button>
          </div>

          <!-- Scrollable Modal Body -->
          <div class="flex-1 overflow-y-auto min-h-0 py-4 space-y-5 pr-1">
            <!-- TAB 1: DARI 10 SECTION KMS -->
            <GenerateFromSectionsTab
              v-if="autoDocModalTab === 'sections'"
              :app-id="appId"
              :version-id="versionId"
              :application-name="app?.application_name || ''"
              :version-number="versionNumber"
              :version-status="versionStatus"
              :is-version-editable="isVersionEditable"
              :sections-data="sectionsData || {}"
              :hard-gates="autoDocPreCheck.hardGates"
              :all-hard-gates-ok="autoDocPreCheck.allHardGatesOk"
              @jump-to-tab="emit('jump-to-tab', $event)"
              @generated="emit('generated')"
            />

            <!-- TAB 2: DARI SOURCE CODE REPOSITORY -->
            <template v-else>
              <div
                v-if="autoDocError"
                class="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium flex items-start gap-2.5"
              >
                <AlertCircle class="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <div class="flex-1">{{ autoDocError }}</div>
              </div>

              <!-- 1. OUTPUT & TEMPLATE -->
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label class="block text-xs font-bold text-slate-700 mb-1.5">
                    Dokumen Output *
                  </label>
                  <select
                    v-model="autoDocForm.document_type"
                    :disabled="isAutoDocRunning"
                    class="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 outline-none focus:border-[#0066b3]"
                  >
                    <option value="BOTH">SDD &amp; UAT (1x Scan)</option>
                    <option value="SDD">SDD Saja</option>
                    <option value="UAT">UAT Saja</option>
                  </select>
                </div>

                <div>
                  <label class="block text-xs font-bold text-slate-700 mb-1.5">
                    Template (.docx) *
                  </label>
                  <select
                    v-model="autoDocForm.template_id"
                    :disabled="isAutoDocRunning"
                    class="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 outline-none focus:border-[#0066b3]"
                  >
                    <option value="premco">PREMCO Pertamina</option>
                    <option value="default">Enterprise Default</option>
                  </select>
                </div>
              </div>

              <!-- 2. SUMBER KODE & ARSITEKTUR REPOSITORY -->
              <div class="rounded-2xl border border-slate-200/90 bg-white p-4 space-y-3">
                <div class="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                  <h4 class="text-xs font-bold text-slate-900">Sumber Kode</h4>

                  <div class="flex flex-wrap items-center gap-2">
                    <div class="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5 text-xs font-semibold">
                      <button
                        type="button"
                        :disabled="isAutoDocRunning"
                        @click="autoDocForm.source_type = 'github'"
                        class="px-2.5 py-1 rounded-lg transition cursor-pointer"
                        :class="autoDocForm.source_type === 'github' ? 'bg-[#0066b3] text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'"
                      >
                        GitHub
                      </button>
                      <button
                        type="button"
                        :disabled="isAutoDocRunning"
                        @click="autoDocForm.source_type = 'zip'"
                        class="px-2.5 py-1 rounded-lg transition cursor-pointer"
                        :class="autoDocForm.source_type === 'zip' ? 'bg-[#0066b3] text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'"
                      >
                        ZIP
                      </button>
                    </div>

                    <div class="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5 text-xs font-semibold">
                      <button
                        type="button"
                        :disabled="isAutoDocRunning"
                        @click="autoDocForm.repo_mode = 'MONOREPO'"
                        class="px-2.5 py-1 rounded-lg transition cursor-pointer inline-flex items-center gap-1"
                        :class="autoDocForm.repo_mode === 'MONOREPO' ? 'bg-[#0066b3] text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'"
                      >
                        <Layers class="w-3 h-3" />
                        <span>Monorepo</span>
                      </button>
                      <button
                        type="button"
                        :disabled="isAutoDocRunning"
                        @click="autoDocForm.repo_mode = 'MULTIREPO'; if (autoDocForm.repositories.length < 2) addAutoDocRepoRow()"
                        class="px-2.5 py-1 rounded-lg transition cursor-pointer inline-flex items-center gap-1"
                        :class="autoDocForm.repo_mode === 'MULTIREPO' ? 'bg-[#0066b3] text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'"
                      >
                        <GitBranch class="w-3 h-3" />
                        <span>Multi-Repo</span>
                      </button>
                    </div>
                  </div>
                </div>

                <!-- GITHUB INPUTS -->
                <div v-if="autoDocForm.source_type === 'github'" class="space-y-2.5">
                  <div class="hidden sm:grid sm:grid-cols-12 gap-2 text-[11px] font-semibold text-slate-600 px-0.5">
                    <div class="sm:col-span-4">Peran</div>
                    <div :class="autoDocForm.repo_mode === 'MULTIREPO' && autoDocForm.repositories.length > 1 ? 'sm:col-span-5' : 'sm:col-span-6'">
                      URL Repository GitHub *
                    </div>
                    <div class="sm:col-span-2">Branch</div>
                  </div>

                  <div
                    v-for="(repo, idx) in (autoDocForm.repo_mode === 'MONOREPO' ? autoDocForm.repositories.slice(0, 1) : autoDocForm.repositories)"
                    :key="idx"
                    class="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center"
                  >
                    <div class="sm:col-span-4">
                      <select
                        v-model="repo.repo_tag"
                        :disabled="isAutoDocRunning"
                        class="w-full h-10 px-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-800 outline-none focus:border-[#0066b3]"
                      >
                        <option v-for="tag in REPO_ROLE_TAGS" :key="tag" :value="tag">{{ tag }}</option>
                      </select>
                    </div>
                    <div
                      :class="
                        autoDocForm.repo_mode === 'MULTIREPO' && autoDocForm.repositories.length > 1
                          ? 'sm:col-span-5'
                          : 'sm:col-span-6'
                      "
                    >
                      <input
                        v-model="repo.repo_url"
                        :disabled="isAutoDocRunning"
                        type="url"
                        name="auto_doc_repo_url"
                        autocomplete="off"
                        placeholder="https://github.com/organisasi/nama-repo"
                        class="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs outline-none focus:border-[#0066b3]"
                      />
                    </div>
                    <div class="sm:col-span-2">
                      <input
                        v-model="repo.branch"
                        :disabled="isAutoDocRunning"
                        type="text"
                        name="auto_doc_repo_branch"
                        autocomplete="off"
                        placeholder="main"
                        class="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs outline-none focus:border-[#0066b3]"
                      />
                    </div>
                    <div
                      v-if="autoDocForm.repo_mode === 'MULTIREPO' && autoDocForm.repositories.length > 1"
                      class="sm:col-span-1 flex justify-end"
                    >
                      <button
                        type="button"
                        aria-label="Hapus baris repository"
                        :disabled="isAutoDocRunning"
                        @click="removeAutoDocRepoRow(idx)"
                        class="h-10 w-10 rounded-xl border border-red-200 text-slate-400 hover:text-red-600 hover:bg-red-50 grid place-items-center cursor-pointer transition"
                        title="Hapus baris repo"
                      >
                        <Trash2 class="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div v-if="autoDocForm.repo_mode === 'MULTIREPO'" class="pt-0.5">
                    <button
                      type="button"
                      :disabled="isAutoDocRunning"
                      @click="addAutoDocRepoRow"
                      class="inline-flex items-center gap-1.5 text-xs font-bold text-[#0066b3] hover:underline cursor-pointer"
                    >
                      <Plus class="w-3.5 h-3.5" />
                      <span>Tambah Repository</span>
                    </button>
                  </div>

                  <!-- Collapsible Advanced Repo Options -->
                  <div class="pt-1 border-t border-slate-100">
                    <button
                      type="button"
                      @click="showRepoAdvancedOptions = !showRepoAdvancedOptions"
                      class="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 py-1 cursor-pointer"
                    >
                      <ChevronUp v-if="showRepoAdvancedOptions" class="w-3.5 h-3.5" />
                      <ChevronDown v-else class="w-3.5 h-3.5" />
                      <span>Opsi Repo Lanjutan (Subfolder / Private Token)</span>
                      <span
                        v-if="autoDocForm.monorepo_subfolders.trim() || autoDocForm.github_token.trim()"
                        class="ml-1 rounded-md bg-blue-50 border border-blue-200 px-1.5 py-0.5 text-[10px] font-bold text-[#0066b3]"
                      >
                        Terisi
                      </span>
                    </button>

                    <div
                      v-if="showRepoAdvancedOptions"
                      class="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-3 items-end"
                    >
                      <div v-if="autoDocForm.repo_mode === 'MONOREPO'" class="flex flex-col justify-end">
                        <label class="block text-[11px] font-bold text-slate-700 mb-1">
                          Filter Subfolder <span class="font-normal text-slate-500">(Opsional, pisah koma)</span>
                        </label>
                        <input
                          v-model="autoDocForm.monorepo_subfolders"
                          :disabled="isAutoDocRunning"
                          type="text"
                          name="auto_doc_subfolders"
                          autocomplete="off"
                          placeholder="backend, frontend"
                          class="w-full h-9 px-3 rounded-xl border border-slate-200 text-xs outline-none focus:border-[#0066b3]"
                        />
                      </div>
                      <div
                        class="flex flex-col justify-end"
                        :class="autoDocForm.repo_mode === 'MONOREPO' ? '' : 'sm:col-span-2'"
                      >
                        <label class="block text-[11px] font-bold text-slate-700 mb-1">
                          GitHub Token <span class="font-normal text-slate-500">(Opsional, Private Repo)</span>
                        </label>
                        <input
                          v-model="autoDocForm.github_token"
                          :disabled="isAutoDocRunning"
                          type="password"
                          name="github_pat_token_optional"
                          autocomplete="new-password"
                          placeholder="ghp_xxxx"
                          class="w-full h-9 px-3 rounded-xl border border-slate-200 text-xs outline-none focus:border-[#0066b3]"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <!-- ZIP UPLOAD INPUTS -->
                <div v-else class="space-y-3">
                  <div>
                    <label class="block text-xs font-bold text-slate-700 mb-1">
                      Unggah Arsip (.zip) *
                    </label>
                    <input
                      type="file"
                      accept=".zip"
                      multiple
                      :disabled="isAutoDocRunning"
                      @change="handleAutoDocZipChange"
                      class="w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-[#0066b3] hover:file:bg-blue-100 cursor-pointer"
                    />
                    <p class="text-[11px] text-slate-500 mt-1">
                      Maks. 50 MB per file. <code>node_modules</code> &amp; <code>venv</code> otomatis diabaikan.
                    </p>
                  </div>

                  <div v-if="autoDocForm.zip_files.length > 0" class="space-y-2">
                    <div
                      v-for="(zf, zIdx) in autoDocForm.zip_files"
                      :key="zIdx"
                      class="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                    >
                      <div class="flex items-center gap-2 min-w-0 flex-1">
                        <select
                          v-model="zf.repo_tag"
                          :disabled="isAutoDocRunning"
                          class="h-8 px-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-800"
                        >
                          <option v-for="tag in REPO_ROLE_TAGS" :key="tag" :value="tag">{{ tag }}</option>
                        </select>
                        <span class="font-semibold text-slate-700 truncate">{{ zf.filename }}</span>
                      </div>
                      <button
                        type="button"
                        aria-label="Hapus berkas ZIP"
                        :disabled="isAutoDocRunning"
                        @click="removeAutoDocZipRow(zIdx)"
                        class="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 class="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <!-- 3. SINKRONISASI DATABASE KMS -->
              <div class="rounded-2xl border border-slate-200/90 bg-slate-50/60 p-3.5 space-y-2.5">
                <label class="flex items-center gap-2.5 cursor-pointer">
                  <input
                    v-model="autoDocForm.auto_fill_sections"
                    :disabled="isAutoDocRunning"
                    type="checkbox"
                    class="w-4 h-4 rounded text-[#0066b3] focus:ring-[#0066b3] border-slate-300"
                  />
                  <span class="text-xs font-bold text-slate-900">
                    Sinkronkan otomatis ke Seksi KMS (Section 1, 3-7 &amp; ERD)
                  </span>
                </label>

                <div v-if="autoDocForm.auto_fill_sections" class="flex flex-wrap items-center gap-2 pl-6">
                  <label
                    class="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs cursor-pointer transition"
                    :class="
                      autoDocForm.merge_mode === 'SMART_MERGE'
                        ? 'border-[#0066b3] bg-white font-semibold text-slate-900'
                        : 'border-slate-200 bg-white/70 text-slate-600'
                    "
                    title="Lengkapi bagian yang kosong tanpa menghapus data manual yang sudah ada"
                  >
                    <input
                      v-model="autoDocForm.merge_mode"
                      :disabled="isAutoDocRunning"
                      type="radio"
                      value="SMART_MERGE"
                      class="text-[#0066b3]"
                    />
                    <span>Smart Merge (Disarankan)</span>
                  </label>

                  <label
                    class="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs cursor-pointer transition"
                    :class="
                      autoDocForm.merge_mode === 'OVERWRITE'
                        ? 'border-[#c8102e] bg-red-50/40 font-semibold text-slate-900'
                        : 'border-slate-200 bg-white/70 text-slate-600'
                    "
                    title="Timpa seluruh isi Section 1, 4, 5, 6, dan 7 dengan hasil scan terbaru"
                  >
                    <input
                      v-model="autoDocForm.merge_mode"
                      :disabled="isAutoDocRunning"
                      type="radio"
                      value="OVERWRITE"
                      class="text-[#c8102e]"
                    />
                    <span>Overwrite (Timpa)</span>
                  </label>
                </div>

                <div class="pl-6">
                  <label class="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      v-model="autoDocForm.include_drawio_bundle"
                      :disabled="isAutoDocRunning"
                      type="checkbox"
                      class="w-3.5 h-3.5 rounded text-[#0066b3] border-slate-300"
                    />
                    <span>Lampirkan paket <code>.drawio.zip</code> ke Section 10</span>
                  </label>
                </div>
              </div>

              <!-- 4. PRASYARAT METADATA KMS -->
              <div
                ref="preCheckSectionRef"
                class="rounded-2xl border overflow-hidden"
                :class="autoDocPreCheck.allHardGatesOk ? 'border-slate-200/90 bg-slate-50/60' : 'border-red-200 bg-red-50/40'"
              >
                <button
                  type="button"
                  @click="showQuickFillAccordion = !showQuickFillAccordion"
                  class="w-full flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-left cursor-pointer hover:bg-slate-100/70 transition"
                >
                  <div class="flex items-center gap-2">
                    <ShieldCheck v-if="autoDocPreCheck.allHardGatesOk" class="w-4 h-4 text-emerald-600 shrink-0" />
                    <AlertTriangle v-else class="w-4 h-4 text-red-600 shrink-0" />
                    <span class="text-xs font-bold text-slate-900">Prasyarat Metadata KMS</span>
                  </div>

                  <div class="flex items-center gap-2">
                    <span
                      class="rounded-lg border px-2 py-0.5 text-[11px] font-bold"
                      :class="
                        autoDocPreCheck.allHardGatesOk
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-red-50 text-red-700 border-red-200'
                      "
                    >
                      {{ autoDocPreCheck.hardGatePassedCount }}/{{ autoDocPreCheck.hardGates.length }} Wajib
                    </span>
                    <span
                      v-if="autoDocPreCheck.missingSoftCount > 0"
                      class="rounded-lg border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800"
                    >
                      {{ autoDocPreCheck.missingSoftCount }} Opsional Kosong
                    </span>
                    <ChevronUp v-if="showQuickFillAccordion" class="w-4 h-4 text-slate-500" />
                    <ChevronDown v-else class="w-4 h-4 text-slate-500" />
                  </div>
                </button>

                <div
                  v-if="showQuickFillAccordion"
                  class="px-4 pb-4 pt-3 border-t border-slate-200/70 bg-white space-y-3.5"
                >
                  <div class="flex flex-wrap gap-1.5">
                    <span
                      v-for="gate in autoDocPreCheck.hardGates"
                      :key="gate.key"
                      class="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] max-w-full"
                      :class="
                        gate.ok
                          ? 'bg-slate-50 border-slate-200 text-slate-700'
                          : 'bg-red-50 border-red-200 text-red-800'
                      "
                    >
                      <CheckCircle2 v-if="gate.ok" class="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <XCircle v-else class="w-3.5 h-3.5 text-red-500 shrink-0" />
                      <span class="font-semibold shrink-0">{{ gate.label }}:</span>
                      <span class="truncate font-medium">{{ gate.value }}</span>
                    </span>
                  </div>

                  <p v-if="!autoDocPreCheck.allHardGatesOk" class="text-xs font-medium text-red-700">
                    Lengkapi pejabat proyek atau tambah minimal 1 Developer di bawah sebelum generate.
                  </p>

                  <div class="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                    <span class="text-xs font-bold text-[#0066b3]">
                      Isi Cepat Section 2 &amp; 9
                    </span>
                    <button
                      type="button"
                      :disabled="isSyncingTeam"
                      @click="emit('sync-team')"
                      class="text-[11px] font-bold text-[#0066b3] hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <RefreshCw class="w-3 h-3" :class="{ 'animate-spin': isSyncingTeam }" />
                      <span>Tarik Developer dari Anggota Aplikasi</span>
                    </button>
                  </div>

                  <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div>
                      <label class="block text-[11px] font-bold text-slate-700 mb-1">
                        Tambah Developer (Section 9)
                      </label>
                      <input
                        v-model="quickFillForm.developer_name"
                        type="text"
                        placeholder="Nama Developer"
                        class="w-full h-9 px-3 rounded-xl border border-slate-200 text-xs outline-none focus:border-[#0066b3]"
                      />
                    </div>
                    <div>
                      <label class="block text-[11px] font-bold text-slate-700 mb-1">
                        IT Solution Analyst
                      </label>
                      <input
                        v-model="quickFillForm.analyst_name"
                        type="text"
                        placeholder="Nama Solution Analyst"
                        class="w-full h-9 px-3 rounded-xl border border-slate-200 text-xs outline-none focus:border-[#0066b3]"
                      />
                    </div>
                    <div>
                      <label class="block text-[11px] font-bold text-slate-700 mb-1">
                        Design UI/UX
                      </label>
                      <input
                        v-model="quickFillForm.uiux_name"
                        type="text"
                        placeholder="Nama UI/UX Designer"
                        class="w-full h-9 px-3 rounded-xl border border-slate-200 text-xs outline-none focus:border-[#0066b3]"
                      />
                    </div>
                  </div>

                  <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div>
                      <label class="block text-[11px] font-bold text-slate-700 mb-1">No. Solution Design</label>
                      <input
                        v-model="quickFillForm.solution_design_no"
                        type="text"
                        placeholder="SD-2026-014"
                        class="w-full h-9 px-3 rounded-xl border border-slate-200 text-xs outline-none focus:border-[#0066b3]"
                      />
                    </div>
                    <div>
                      <label class="block text-[11px] font-bold text-slate-700 mb-1">Nomor RFC</label>
                      <input
                        v-model="quickFillForm.rfc_number"
                        type="text"
                        placeholder="RFC-2026-088"
                        class="w-full h-9 px-3 rounded-xl border border-slate-200 text-xs outline-none focus:border-[#0066b3]"
                      />
                    </div>
                    <div>
                      <label class="block text-[11px] font-bold text-slate-700 mb-1">No. Work Order (UAT)</label>
                      <input
                        v-model="quickFillForm.work_order_number"
                        type="text"
                        placeholder="WO-2026-451"
                        class="w-full h-9 px-3 rounded-xl border border-slate-200 text-xs outline-none focus:border-[#0066b3]"
                      />
                    </div>
                  </div>

                  <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div>
                      <label class="block text-[11px] font-bold text-slate-700 mb-1">Estimasi Pengguna</label>
                      <input
                        v-model="quickFillForm.total_users"
                        type="text"
                        placeholder="Contoh: 1.200 Pekerja"
                        class="w-full h-9 px-3 rounded-xl border border-slate-200 text-xs outline-none focus:border-[#0066b3]"
                      />
                    </div>
                    <div>
                      <label class="block text-[11px] font-bold text-slate-700 mb-1">Area Cakupan</label>
                      <input
                        v-model="quickFillForm.coverage_area"
                        type="text"
                        placeholder="Contoh: Nasional"
                        class="w-full h-9 px-3 rounded-xl border border-slate-200 text-xs outline-none focus:border-[#0066b3]"
                      />
                    </div>
                    <div>
                      <label class="block text-[11px] font-bold text-slate-700 mb-1">Value (Rp)</label>
                      <input
                        v-model="quickFillForm.value_rp"
                        type="text"
                        placeholder="Internal Cost / Rp ..."
                        class="w-full h-9 px-3 rounded-xl border border-slate-200 text-xs outline-none focus:border-[#0066b3]"
                      />
                    </div>
                  </div>

                  <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div>
                      <label class="block text-[11px] font-bold text-slate-700 mb-1">Penetration Test</label>
                      <input
                        v-model="quickFillForm.security_penetration_test"
                        type="text"
                        placeholder="Sudah / Terjadwal QA"
                        class="w-full h-9 px-3 rounded-xl border border-slate-200 text-xs outline-none focus:border-[#0066b3]"
                      />
                    </div>
                    <div>
                      <label class="block text-[11px] font-bold text-slate-700 mb-1">Secure Coding</label>
                      <input
                        v-model="quickFillForm.security_secure_coding"
                        type="text"
                        placeholder="OWASP ASVS L2"
                        class="w-full h-9 px-3 rounded-xl border border-slate-200 text-xs outline-none focus:border-[#0066b3]"
                      />
                    </div>
                    <div>
                      <label class="block text-[11px] font-bold text-slate-700 mb-1">Reverse Proxy</label>
                      <input
                        v-model="quickFillForm.security_reverse_proxy"
                        type="text"
                        placeholder="Nginx / Cloudflare WAF"
                        class="w-full h-9 px-3 rounded-xl border border-slate-200 text-xs outline-none focus:border-[#0066b3]"
                      />
                    </div>
                  </div>

                  <div class="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      :disabled="isSavingQuickFill"
                      @click="handleSaveQuickFillMetadata"
                      class="button button-primary text-xs h-8 px-3.5 rounded-xl flex items-center gap-1.5 cursor-pointer"
                    >
                      <Loader2 v-if="isSavingQuickFill" class="w-3.5 h-3.5 animate-spin" />
                      <span>{{ isSavingQuickFill ? 'Menyimpan...' : 'Simpan ke DB' }}</span>
                    </button>
                  </div>
                </div>
              </div>

              <!-- 5. LIVE PROGRESS STEPPER -->
              <div
                v-if="isAutoDocRunning || autoDocResult"
                class="rounded-2xl border p-4 space-y-3"
                :class="
                  autoDocResult
                    ? 'border-emerald-200 bg-emerald-50/60'
                    : 'border-blue-200 bg-blue-50/50'
                "
              >
                <div class="flex items-center justify-between">
                  <div class="flex items-center gap-2">
                    <Loader2 v-if="isAutoDocRunning" class="w-4 h-4 text-[#0066b3] animate-spin" />
                    <CheckCircle2 v-else class="w-4 h-4 text-emerald-600" />
                    <span class="text-xs font-bold text-slate-900">
                      {{
                        isAutoDocRunning
                          ? 'Sedang Memproses Source Code & Menyusun Dokumen...'
                          : 'Proses Auto-Generate & Sinkronisasi Database Selesai!'
                      }}
                    </span>
                  </div>
                  <span class="font-mono text-xs font-bold text-slate-600">
                    {{ autoDocElapsedSec }} detik
                  </span>
                </div>

                <div class="space-y-1.5 text-xs">
                  <div
                    v-for="(stage, sIdx) in autoDocStages"
                    :key="sIdx"
                    class="flex items-center gap-2"
                    :class="
                      sIdx === autoDocStages.length - 1 && isAutoDocRunning
                        ? 'text-[#0066b3] font-bold'
                        : 'text-slate-600'
                    "
                  >
                    <CheckCircle2
                      v-if="sIdx < autoDocStages.length - 1 || !isAutoDocRunning"
                      class="w-3.5 h-3.5 text-emerald-600 shrink-0"
                    />
                    <Loader2 v-else class="w-3.5 h-3.5 text-[#0066b3] animate-spin shrink-0" />
                    <span>{{ stage }}</span>
                  </div>
                </div>

                <div
                  v-if="autoDocResult"
                  class="pt-3 border-t border-emerald-200/80 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs"
                >
                  <div class="rounded-xl bg-white p-3 border border-emerald-200/60">
                    <p class="font-bold text-slate-800 mb-1">
                      Berkas Tersimpan di Section 10 ({{ autoDocResult.saved_documents?.length || 0 }} Berkas):
                    </p>
                    <ul class="space-y-1 text-[11px] text-slate-600">
                      <li v-for="doc in autoDocResult.saved_documents" :key="doc.id" class="truncate">
                        • <strong>[{{ doc.category }}]</strong> {{ doc.file_name }} (SHA-256 Terverifikasi)
                      </li>
                    </ul>
                  </div>

                  <div v-if="autoDocResult.sections_auto_fill" class="rounded-xl bg-white p-3 border border-emerald-200/60">
                    <p class="font-bold text-slate-800 mb-1">Ringkasan Auto-Fill Database KMS:</p>
                    <p class="text-[11px] text-slate-600 leading-relaxed">
                      • About: {{ autoDocResult.sections_auto_fill.about_updated ? 'Diperbarui' : 'Tetap' }} ·
                      Links: +{{ autoDocResult.sections_auto_fill.links_added }}<br />
                      • Roles: +{{ autoDocResult.sections_auto_fill.roles_added }} (+{{ autoDocResult.sections_auto_fill.use_case_diagrams_added }} Use Case PNG)<br />
                      • Features: +{{ autoDocResult.sections_auto_fill.features_added }} (+{{ autoDocResult.sections_auto_fill.flows_added }} Activity Flow PNG)<br />
                      • Architecture: +{{ autoDocResult.sections_auto_fill.architecture_diagrams_added }} Diagram (Arsitektur &amp; ERD) ·
                      Tech Stack: +{{ autoDocResult.sections_auto_fill.tech_stacks_added }}
                    </p>
                  </div>
                </div>
              </div>
            </template>
          </div>

          <!-- Inline Yellow Soft-Warning Confirmation Banner -->
          <div
            v-if="showSoftWarningConfirm && autoDocModalTab === 'source_code' && !isAutoDocRunning"
            class="mt-3 rounded-xl border border-amber-300 bg-amber-50 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0"
            role="alert"
          >
            <div class="flex items-start gap-2.5 min-w-0">
              <AlertTriangle class="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div class="text-xs text-amber-900 space-y-0.5">
                <p class="font-bold">
                  {{ autoDocPreCheck.missingSoftCount }} metadata opsional belum diisi:
                </p>
                <p class="text-amber-800">
                  {{ autoDocPreCheck.missingSoftLabels.join(', ') }}. Bagian kosong akan memakai placeholder manual.
                </p>
              </div>
            </div>
            <div class="flex items-center gap-2 shrink-0">
              <button
                type="button"
                @click="handleFocusPreCheckAccordion"
                class="min-h-[40px] sm:min-h-0 sm:h-8 px-3 rounded-xl border border-amber-300 bg-white hover:bg-amber-100/70 text-amber-900 text-xs font-semibold transition cursor-pointer"
              >
                Lengkapi Dulu
              </button>
              <button
                ref="confirmContinueBtnRef"
                type="button"
                @click="handleStartAutoGenerate(true)"
                class="min-h-[40px] sm:min-h-0 sm:h-8 px-3.5 rounded-xl bg-[#047857] hover:bg-[#065f46] text-white text-xs font-bold transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-1"
              >
                Ya, Lanjut Generate
              </button>
            </div>
          </div>

          <!-- Modal Footer -->
          <div class="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 shrink-0">
            <span class="text-[11px] text-slate-500">
              Logo Pertamina &amp; SHA-256 otomatis.
            </span>
            <div class="flex items-center gap-2">
              <button
                type="button"
                :disabled="isAutoDocRunning"
                @click="emit('close')"
                class="button button-secondary text-xs cursor-pointer"
              >
                {{ autoDocResult ? 'Tutup' : 'Batal' }}
              </button>
              <button
                v-if="!autoDocResult && autoDocModalTab === 'source_code' && !showSoftWarningConfirm"
                type="button"
                :disabled="isAutoDocRunning"
                @click="handleStartAutoGenerate(false)"
                class="inline-flex items-center gap-2 min-h-[44px] sm:min-h-0 sm:h-10 px-4 rounded-xl text-xs font-bold bg-[#047857] hover:bg-[#065f46] text-white transition cursor-pointer shadow-2xs disabled:opacity-50 whitespace-nowrap"
              >
                <Loader2 v-if="isAutoDocRunning" class="w-4 h-4 animate-spin" />
                <FileOutput v-else class="w-4 h-4" />
                <span>{{ isAutoDocRunning ? 'Memproses...' : 'Mulai Generate' }}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
