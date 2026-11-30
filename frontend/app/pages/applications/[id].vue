<script setup lang="ts">
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Layers,
  Send,
  PlusCircle,
  ShieldCheck,
  Clock,
  Sparkles,
  GitBranch,
  RefreshCw,
  ExternalLink,
  Users,
  CheckCircle2,
  AlertCircle,
  FileEdit,
  ShieldAlert,
  Pencil,
  Trash2,
  Plus,
  Upload,
  AlertTriangle,
  X,
  Loader2,
  UserPlus,
  ClipboardCheck,
  XCircle,
  Crown,
  Eye,
  Search,
  FileUp,
  FileOutput,
  FileDown,
} from 'lucide-vue-next'
import StatusBadge from '~/components/ui/StatusBadge.vue'
import EmptyState from '~/components/ui/EmptyState.vue'
import ImageUpload from '~/components/ui/ImageUpload.vue'
import { assetUrl } from '~/composables/useApi'
import {
  useFormValidation,
  validateRequired,
  validateMinMax,
  validateSemVer,
  validateUrl,
  validateFile,
  ALLOWED_IMAGE_MIMES,
  ALLOWED_DOCUMENT_MIMES,
  ALLOWED_DOCUMENT_EXTENSIONS,
  MAX_IMAGE_SIZE_MB,
  MAX_DOCUMENT_SIZE_MB,
} from '~/composables/useFormValidation'

// Import 10 Section Components
import AboutSection from '~/components/sections/AboutSection.vue'
import InformationSection from '~/components/sections/InformationSection.vue'
import LinksSection from '~/components/sections/LinksSection.vue'
import RolesSection from '~/components/sections/RolesSection.vue'
import FeaturesSection from '~/components/sections/FeaturesSection.vue'
import ArchitectureSection from '~/components/sections/ArchitectureSection.vue'
import TechStacksSection from '~/components/sections/TechStacksSection.vue'
import HistorySection from '~/components/sections/HistorySection.vue'
import TeamSection from '~/components/sections/TeamSection.vue'
import DocumentsSection from '~/components/sections/DocumentsSection.vue'
import MindmapSection from '~/components/sections/MindmapSection.vue'
import DetailSkeleton from '~/components/skeletons/DetailSkeleton.vue'
import VerificationSection from '~/components/sections/VerificationSection.vue'
import SoldesImportModal from '~/components/auto-doc/SoldesImportModal.vue'
import GenerateFromSectionsTab from '~/components/auto-doc/GenerateFromSectionsTab.vue'

const route = useRoute()
const { fetchApi } = useApi()
const { user, isSuperAdmin, hasPermission } = useAuth()
const { setApplicationBreadcrumb } = useBreadcrumbs()

const appId = computed(() => route.params.id as string)

const app = ref<any>(null)
const selectedVersionId = ref<string>('')
const sectionsData = ref<any>(null)
const userOptions = ref<any[]>([])

const isLoadingApp = ref(true)
const isLoadingSections = ref(false)
const isSubmitting = ref(false)
const isCloning = ref(false)
const showCloneModal = ref(false)
const cloneModalError = ref('')
const newVersionNumber = ref('1.1.0')
const newChangeNote = ref('')
const toast = useToast()
const errorMessage = ref('')
const successMessage = ref('')

watch(successMessage, (msg) => {
  if (msg) {
    toast.success('Berhasil', msg)
    successMessage.value = ''
  }
})

watch(errorMessage, (msg) => {
  if (msg && app.value) {
    toast.error('Terjadi Kesalahan', msg)
    errorMessage.value = ''
  }
})

// Current version & approval state refs (declared before tab computeds)
const currentVersion = computed(() => {
  if (!app.value?.all_versions?.length) return null
  return app.value.all_versions.find((v: any) => v.id === selectedVersionId.value) || app.value.all_versions[0]
})
const versionApprovalLogs = ref<any[]>([])
const pendingApprovalItem = ref<any>(null)

// Tabs
const hasCurrentCycleSignature = computed(() => {
  const status = currentVersion.value?.status
  if (status === 'PUBLISHED') return true
  if (status !== 'IN_REVIEW') return false

  if ((pendingApprovalItem.value?.approval_progress?.completed_tiers?.length ?? 0) > 0) {
    return true
  }

  for (const log of versionApprovalLogs.value) {
    if (log.action === 'REJECTED') break
    if (log.action === 'APPROVED') return true
  }
  return false
})

const canViewAudit = computed(() => {
  if (!hasCurrentCycleSignature.value) return false
  if (isSuperAdmin.value) return true
  return hasPermission('APPROVAL_VERIFY_INTEGRITY') || hasPermission('APPROVAL_VIEW_LOGS')
})

const activeTab = ref('about')
watch(canViewAudit, (allowed) => {
  if (!allowed && activeTab.value === 'verify') {
    activeTab.value = 'about'
  }
})
const tabs = computed(() => [
  { id: 'about', label: 'About' },
  { id: 'information', label: 'Information' },
  { id: 'links', label: 'Links' },
  { id: 'roles', label: 'Roles' },
  { id: 'features', label: 'Features' },
  { id: 'architecture', label: 'Architecture' },
  { id: 'tech_stacks', label: 'Tech Stacks' },
  { id: 'history', label: 'History' },
  { id: 'team', label: 'Team' },
  { id: 'documents', label: 'Documents' },
  { id: 'mindmap', label: 'Mindmap' },
  ...(canViewAudit.value ? [{ id: 'verify', label: 'Audit Kriptografi' }] : []),
])

watch(
  [() => app.value, () => activeTab.value, () => appId.value],
  ([appData, tabId, currentAppId]) => {
    setApplicationBreadcrumb({
      applicationId: appData?.id || currentAppId,
      applicationName: appData?.application_name,
      projectId: appData?.project_id || appData?.project?.id,
      projectName: appData?.project_name || appData?.project?.project_name,
      sectionLabel: formatSectionBreadcrumbLabel(tabId),
    })
  },
  { immediate: true }
)

// Current active version object
const isManageMembersOpen = ref(false)
const openManageMembersModal = () => {
  memberSearchQuery.value = ''
  isManageMembersOpen.value = true
}

const avatarMembers = computed(() => {
  const members = app.value?.members || []
  const picId = app.value?.pic?.id
  const sorted = [...members].sort((a: any, b: any) => {
    if (a.user_id === picId) return -1
    if (b.user_id === picId) return 1
    return 0
  })
  return sorted.slice(0, 5)
})

const previewMembers = computed(() => {
  const members = app.value?.members || []
  const picId = app.value?.pic?.id
  const sorted = [...members].sort((a: any, b: any) => {
    if (a.user_id === picId) return -1
    if (b.user_id === picId) return 1
    return 0
  })
  return sorted.slice(0, 4)
})

const mindmapSectionRef = ref<any>(null)
const handleRefreshMindmap = async () => {
  toast.info('Sinkronisasi Mindmap', 'Memperbarui diagram arsitektur dari 4 seksi sumber...')
  try {
    await mindmapSectionRef.value?.loadMindmap()
    toast.success('Mindmap Terkini', 'Graf virtual arsitektur berhasil diperbarui.')
  } catch (err: any) {
    toast.error('Gagal Sinkronisasi', err.message || 'Tidak dapat memuat mindmap.')
  }
}
const handleMindmapTabSelect = (tabId: string) => {
  activeTab.value = tabId
}
const handleMindmapVersionSelect = (vId: string) => {
  selectedVersionId.value = vId
}

// Permissions
const canEditApp = computed(() => {
  return isSuperAdmin.value || hasPermission('APPLICATION_UPDATE') || app.value?.pic?.id === user.value?.id
})

const canDeleteApp = computed(() => {
  return isSuperAdmin.value || hasPermission('APPLICATION_DELETE')
})

const isVersionEditable = computed(() => {
  if (!currentVersion.value) return false
  const status = currentVersion.value.status
  const isDraftOrRejected = status === 'DRAFT' || status === 'REJECTED'
  if (!isDraftOrRejected) return false
  return isSuperAdmin.value || app.value?.pic?.id === user.value?.id || hasPermission('DOC_SECTION_ABOUT_EDIT')
})

const canSubmit = computed(() => {
  if (!currentVersion.value) return false
  const status = currentVersion.value.status
  if (status !== 'DRAFT' && status !== 'REJECTED') return false
  if (app.value?.user_access?.can_submit_version !== undefined) {
    return Boolean(app.value.user_access.can_submit_version)
  }
  return isSuperAdmin.value || app.value?.pic?.id === user.value?.id
})

const canCreateNewVersion = computed(() => {
  if (!app.value?.all_versions?.length) return false
  const hasActivePipeline = app.value.all_versions.some(
    (v: any) => v.status === 'DRAFT' || v.status === 'IN_REVIEW'
  )
  if (hasActivePipeline) return false
  return isSuperAdmin.value || hasPermission('VERSION_CREATE')
})

const canDeleteDraftVersion = computed(() => {
  if (!currentVersion.value) return false
  const status = currentVersion.value.status
  if (status !== 'DRAFT' && status !== 'REJECTED') return false
  if (!app.value?.all_versions || app.value.all_versions.length <= 1) return false
  if (isSuperAdmin.value) return true
  return app.value?.pic?.id === user.value?.id || hasPermission('VERSION_DELETE')
})

const isDeleteDraftModalOpen = ref(false)
const isDeletingDraft = ref(false)
const deleteDraftError = ref('')

const handleConfirmDeleteDraft = async () => {
  if (!currentVersion.value) return
  isDeletingDraft.value = true
  deleteDraftError.value = ''
  try {
    const vNumber = currentVersion.value.version_number
    await fetchApi(`/applications/${appId.value}/versions/${currentVersion.value.id}`, {
      method: 'DELETE',
    })
    successMessage.value = `Draf versi v${vNumber} berhasil dibatalkan dan dihapus.`
    isDeleteDraftModalOpen.value = false

    const remainingVersions = app.value.all_versions.filter((v: any) => v.id !== currentVersion.value.id)
    const activeVer = remainingVersions.find((v: any) => v.is_active || v.status === 'PUBLISHED')
    selectedVersionId.value = activeVer ? activeVer.id : (remainingVersions[0]?.id || '')

    await loadApp()
  } catch (err: any) {
    deleteDraftError.value = err.message || 'Gagal menghapus draf versi.'
    toast.error('Gagal Menghapus Draf', deleteDraftError.value)
  } finally {
    isDeletingDraft.value = false
  }
}

// AI Knowledge Reindex
const isReindexingAi = ref(false)
const handleReindexAppAi = async () => {
  if (!app.value?.id) return
  isReindexingAi.value = true
  errorMessage.value = ''
  successMessage.value = ''
  try {
    const res = await fetchApi<any>(`/ai/reindex/${app.value.id}`, {
      method: 'POST',
    })
    successMessage.value = res.message || 'Pengetahuan aplikasi berhasil dijadwalkan untuk sinkronisasi AI.'
  } catch (err: any) {
    errorMessage.value = err.message || 'Gagal menjadwalkan sinkronisasi AI aplikasi.'
  } finally {
    isReindexingAi.value = false
  }
}

// -------------------------------------------------------------------
// CRUD: EDIT APPLICATION MODAL
// -------------------------------------------------------------------
const isEditAppOpen = ref(false)
const editAppIconFile = ref<File | null>(null)
const isSubmittingEditApp = ref(false)
const editAppError = ref('')
const editAppForm = reactive({
  application_name: '',
  application_type: 'WEB_APPLICATION',
  pic_id: '',
  approval_tier_target: 'TEAM_LEADER',
  development_status: 'DEVELOPMENT',
  description: '',
})

// Confirmation Modals
const isSubmitModalOpen = ref(false)
const submitModalError = ref('')
const isDeleteAppModalOpen = ref(false)
const isDeletingApp = ref(false)

const sectionCompleteness = computed(() => {
  const s = sectionsData.value || {}
  const about = s.about
  const info = s.information

  const hasAbout = Boolean(
    about?.overview?.trim() &&
    about?.objective?.trim() &&
    about?.target_user?.trim()
  )

  const hasInformation = Boolean(
    info && (
      info.status?.trim() ||
      info.first_developed ||
      info.last_updated ||
      info.total_users?.trim() ||
      info.developer?.trim()
    )
  )

  const listItems = [
    { key: 'about', tabId: 'about', label: 'About', isComplete: hasAbout, hint: 'Overview, Objective & Target User' },
    { key: 'information', tabId: 'information', label: 'Information', isComplete: hasInformation, hint: 'Minimal 1 field terisi' },
    { key: 'links', tabId: 'links', label: 'Links', isComplete: (s.links?.length || 0) > 0, hint: 'Minimal 1 tautan' },
    { key: 'roles', tabId: 'roles', label: 'Roles', isComplete: (s.roles?.length || 0) > 0, hint: 'Minimal 1 role' },
    { key: 'features', tabId: 'features', label: 'Features', isComplete: (s.features?.length || 0) > 0, hint: 'Minimal 1 fitur' },
    { key: 'architecture', tabId: 'architecture', label: 'Architecture', isComplete: (s.architecture?.length || 0) > 0 || (s.architecture_diagrams?.length || 0) > 0, hint: 'Minimal 1 layer atau diagram ERD/arsitektur' },
    { key: 'tech_stacks', tabId: 'tech_stacks', label: 'Tech Stacks', isComplete: (s.tech_stacks?.length || 0) > 0, hint: 'Minimal 1 teknologi' },
    { key: 'history', tabId: 'history', label: 'History', isComplete: (s.history?.length || 0) > 0, hint: 'Minimal 1 riwayat' },
    { key: 'team', tabId: 'team', label: 'Team', isComplete: (s.team?.length || 0) > 0, hint: 'Minimal 1 anggota tim' },
    { key: 'documents', tabId: 'documents', label: 'Documents', isComplete: (s.documents?.length || 0) > 0, hint: 'Minimal 1 dokumen' },
  ]

  return listItems
})

const completedSectionsCount = computed(() =>
  sectionCompleteness.value.filter((item) => item.isComplete).length
)

const isAllSectionsComplete = computed(() =>
  Boolean(sectionsData.value) && completedSectionsCount.value === sectionCompleteness.value.length
)

const goToIncompleteSection = (tabId: string) => {
  isSubmitModalOpen.value = false
  activeTab.value = tabId
}

// -------------------------------------------------------------------
// CRUD: SECTION EDIT MODAL (About, Information, Links, Tech Stacks, Arch)
// -------------------------------------------------------------------
const isEditSectionOpen = ref(false)
const isSubmittingSection = ref(false)
const sectionEditError = ref('')
const editingItemId = ref<string | null>(null)

const aboutForm = reactive({ overview: '', objective: '', target_user: '' })
const infoForm = reactive({
  status: 'ACTIVE',
  first_developed: '',
  total_users: '',
  developer: '',
  solution_design_no: '',
  rfc_number: '',
  work_order_number: '',
  document_classification: 'Internal',
  dev_system_type: 'NON ERP',
  business_relationship_no: '',
  business_it_solution_no: '',
  value_chain: '',
  application_landscape: '',
  business_requestor: '',
  business_user: '',
  value_rp: '',
  coverage_area: '',
  access_internal: 'YES',
  access_internal_remark: '',
  access_published_internet: 'NO',
  access_published_internet_remark: '',
  security_penetration_test: '',
  security_secure_coding: '',
  security_reverse_proxy: '',
})
const linkForm = reactive({ title: '', url: '', type: 'REPOSITORY' })
const techStackForm = reactive({ category: 'FRONTEND', stack_name: '', version: '', description: '' })
const archLayerForm = reactive({ layer_order: 1, layer_name: '', layer_type: 'Software Component', description: '', technologies: '' })
const roleForm = reactive({ role_name: '', access_level: '', description: '' })
const featureForm = reactive({ feature_name: '', description: '', build_date: '', role_ids: [] as string[] })
const historyForm = reactive({ title: '', description: '', history_date: '' })
const teamForm = reactive({ name: '', role: 'Developer', custom_role: '', contact: '' })

const PREMCO_TEAM_ROLES = [
  'Application Requestor',
  'Business Process Owner',
  'PIC',
  'Lead Coordinator',
  'IT Solution Analyst',
  'Developer',
  'Design UI/UX',
  'Lainnya',
]
const documentForm = reactive({
  document_name: '',
  category: 'FSD',
  version_number: '1.0.0',
  summary: '',
  file: null as File | null,
})

const sectionValidation = useFormValidation()
const editAppValidation = useFormValidation()
const cloneValidation = useFormValidation()
const appActionValidation = useFormValidation()
const flowValidation = useFormValidation()
const screenValidation = useFormValidation()

const handleDocumentFileChange = (e: Event) => {
  sectionValidation.clearFieldError('file')
  const target = e.target as HTMLInputElement
  if (target.files && target.files[0]) {
    const file = target.files[0]
    documentForm.file = file
    if (!documentForm.document_name) {
      documentForm.document_name = file.name.replace(/\.[^/.]+$/, '')
      sectionValidation.clearFieldError('document_name')
    }
    const fileErr = validateFile(file, {
      required: true,
      allowedTypes: ALLOWED_DOCUMENT_MIMES,
      allowedExtensions: ALLOWED_DOCUMENT_EXTENSIONS,
      maxSizeMb: MAX_DOCUMENT_SIZE_MB,
      label: 'Berkas dokumen',
    })
    if (fileErr) {
      sectionValidation.setFieldError('file', fileErr)
    }
  }
}

const sectionButtonLabel = computed(() => {
  switch (activeTab.value) {
    case 'about':
      return 'Edit Ringkasan'
    case 'information':
      return 'Edit Informasi'
    case 'links':
      return 'Tambah Tautan'
    case 'roles':
      return 'Tambah Peran (Role)'
    case 'features':
      return 'Tambah Fitur'
    case 'architecture':
      return 'Tambah Layer Arsitektur'
    case 'tech_stacks':
      return 'Tambah Stack Teknologi'
    case 'history':
      return 'Tambah Riwayat'
    case 'team':
      return 'Tambah Anggota Tim'
    case 'documents':
      return 'Unggah Dokumen'
    default:
      return 'Tambah Item'
  }
})

const sectionModalTitle = computed(() => {
  if (editingItemId.value) {
    switch (activeTab.value) {
      case 'about':
        return 'Edit Ringkasan (About)'
      case 'information':
        return 'Edit Informasi Umum'
      case 'links':
        return 'Edit Tautan Referensi'
      case 'roles':
        return 'Edit Peran Aplikasi (Role)'
      case 'features':
        return 'Edit Fitur Aplikasi'
      case 'architecture':
        return 'Edit Layer Arsitektur'
      case 'tech_stacks':
        return 'Edit Stack Teknologi'
      case 'history':
        return 'Edit Riwayat Pengembangan'
      case 'team':
        return 'Edit Anggota Tim Pengembang'
      default:
        return 'Edit Item Dokumentasi'
    }
  }

  switch (activeTab.value) {
    case 'about':
      return 'Edit Ringkasan (About)'
    case 'information':
      return 'Edit Informasi Umum'
    case 'links':
      return 'Tambah Tautan Referensi'
    case 'roles':
      return 'Tambah Peran Aplikasi (Role)'
    case 'features':
      return 'Tambah Fitur Aplikasi'
    case 'architecture':
      return 'Tambah Layer Arsitektur'
    case 'tech_stacks':
      return 'Tambah Stack Teknologi'
    case 'history':
      return 'Tambah Riwayat Pengembangan'
    case 'team':
      return 'Tambah Anggota Tim Pengembang'
    case 'documents':
      return 'Unggah Dokumen Teknis'
    default:
      return `Edit Seksi: ${tabs.value.find((t) => t.id === activeTab.value)?.label || ''}`
  }
})

// -------------------------------------------------------------------
// LOAD DATA
// -------------------------------------------------------------------
const loadUserOptions = async () => {
  if (userOptions.value.length) return
  try {
    const res = await fetchApi<any>('/users/options')
    userOptions.value = res.data || []
  } catch {
    userOptions.value = []
  }
}

const loadApp = async () => {
  isLoadingApp.value = true
  errorMessage.value = ''
  try {
    const res = await fetchApi<any>(`/applications/${appId.value}`)
    app.value = res.data

    if (app.value.all_versions?.length) {
      // Prioritaskan version_id atau version dari URL query jika ada
      const queryVersionId = (route.query.version_id || route.query.version) as string
      if (queryVersionId && app.value.all_versions.some((v: any) => v.id === queryVersionId)) {
        selectedVersionId.value = queryVersionId
      } else if (!selectedVersionId.value) {
        const active = app.value.all_versions.find((v: any) => v.is_active)
        selectedVersionId.value = active ? active.id : app.value.all_versions[0].id
      }

      // Prioritaskan tab dari URL query jika ada
      if (route.query.tab && typeof route.query.tab === 'string') {
        if (route.query.tab === 'members') {
          isManageMembersOpen.value = true
        } else {
          const validTab = tabs.value.find((t) => t.id === route.query.tab)
          if (validTab) {
            activeTab.value = validTab.id
          }
        }
      }

      await loadSections()
    }
  } catch (err: any) {
    if (err?.status === 403 || err?.status === 404) {
      showError({
        statusCode: err.status,
        statusMessage: err.status === 403 ? 'Akses Ditolak' : 'Aplikasi Tidak Ditemukan',
        message: err.message,
      })
      return
    }
    errorMessage.value = err.message || 'Gagal memuat detail aplikasi.'
  } finally {
    isLoadingApp.value = false
  }
}

// Watch query tab for deep-linked citation routing (e.g. from AI Assistant or Notifications)
watch(
  () => route.query.tab,
  (newTab) => {
    if (newTab && typeof newTab === 'string') {
      if (newTab === 'members') {
        isManageMembersOpen.value = true
      } else {
        const validTab = tabs.value.find((t) => t.id === newTab)
        if (validTab) {
          activeTab.value = validTab.id
        }
      }
    }
  }
)

// -------------------------------------------------------------------
// APPROVAL LOGS & ACTIONS IN APPLICATION DETAIL
// -------------------------------------------------------------------
const isLoadingApprovalState = ref(false)

const showAppActionModal = ref(false)
const appActionType = ref<'APPROVED' | 'REJECTED'>('APPROVED')
const appActionComments = ref('')
const isActingAppAction = ref(false)
const appActionError = ref('')

const openApproveAction = () => {
  appActionType.value = 'APPROVED'
  appActionComments.value = ''
  appActionError.value = ''
  appActionValidation.clearErrors()
  showAppActionModal.value = true
}

const openRejectAction = () => {
  appActionType.value = 'REJECTED'
  appActionComments.value = ''
  appActionError.value = ''
  appActionValidation.clearErrors()
  showAppActionModal.value = true
}

const handleProcessAppAction = async () => {
  if (!currentVersion.value) return
  appActionError.value = ''
  appActionValidation.clearErrors()

  const trimmedComments = appActionComments.value.trim()
  if (appActionType.value === 'REJECTED') {
    const commentErr = validateMinMax(appActionComments.value, 'Alasan penolakan', 5, undefined, true)
    if (commentErr) {
      appActionValidation.setFieldError('comments', commentErr)
      return
    }
  }

  isActingAppAction.value = true
  try {
    const res = await fetchApi<any>(
      `/approvals/${currentVersion.value.id}/action`,
      {
        method: 'POST',
        body: {
          action: appActionType.value,
          comments: trimmedComments || null,
        },
      }
    )
    successMessage.value = res.message || `Versi berhasil ${appActionType.value === 'APPROVED' ? 'disetujui' : 'ditolak'}.`
    showAppActionModal.value = false
    await loadApp()
  } catch (err: any) {
    appActionError.value = appActionValidation.applyServerValidationErrors(err) || 'Gagal memproses aksi persetujuan.'
  } finally {
    isActingAppAction.value = false
  }
}

const loadVersionApprovalState = async () => {
  if (!selectedVersionId.value) return
  isLoadingApprovalState.value = true
  versionApprovalLogs.value = []
  pendingApprovalItem.value = null

  try {
    const logsRes = await fetchApi<any>(`/approvals?version_id=${selectedVersionId.value}`)
    if (logsRes.success && logsRes.data) {
      versionApprovalLogs.value = logsRes.data
    }
  } catch {}

  try {
    if (currentVersion.value?.status === 'IN_REVIEW') {
      const pendingRes = await fetchApi<any>(`/approvals/pending?application_id=${appId.value}&mode=all_in_review`)
      if (pendingRes.success && pendingRes.data?.length) {
        const match = pendingRes.data.find((item: any) => item.version_id === selectedVersionId.value)
        if (match) {
          pendingApprovalItem.value = match
        }
      }
    }
  } catch {} finally {
    isLoadingApprovalState.value = false
  }
}

const canUserActOnAppItem = (item: any): boolean => {
  if (!item || !item.approval_progress) return false
  if (currentVersion.value?.status !== 'IN_REVIEW') return false

  // Must be marked can_act_now by backend
  if (!item.approval_progress.can_act_now) return false

  const currentTier = item.approval_progress.current_pending_tier
  if (!currentTier) return false

  // Strict explicit assignment verification (no role/Super Admin bypass)
  if (currentTier === 'PIC') {
    return (item.application?.pic_id || app.value?.pic?.id) === user.value?.id
  }
  if (currentTier === 'TEAM_LEADER') {
    return item.application?.team_leader_id === user.value?.id
  }
  if (currentTier === 'MANAGER') {
    return item.application?.manager_id === user.value?.id
  }
  if (currentTier === 'VP') {
    return item.application?.vp_id === user.value?.id
  }

  return false
}

const latestRejectionLog = computed(() => {
  return versionApprovalLogs.value.find((l: any) => l.action === 'REJECTED')
})

const ALL_TIERS = ['PIC', 'TEAM_LEADER', 'MANAGER', 'VP']
const getApplicableTiers = (targetTier?: string) => {
  if (!targetTier) return ALL_TIERS
  const targetIdx = ALL_TIERS.indexOf(targetTier)
  return targetIdx >= 0 ? ALL_TIERS.slice(0, targetIdx + 1) : ALL_TIERS
}

const loadSections = async () => {
  if (!selectedVersionId.value) return
  isLoadingSections.value = true
  try {
    const res = await fetchApi<any>(
      `/applications/${appId.value}/versions/${selectedVersionId.value}/sections`
    )
    sectionsData.value = res.data?.sections || {}
    await loadVersionApprovalState()
  } catch (err: any) {
    console.error('Gagal memuat sections:', err)
  } finally {
    isLoadingSections.value = false
  }
}

watch(selectedVersionId, () => {
  loadSections()
})

watch(
  () => route.query,
  (query) => {
    const targetVersionId = (query.version_id || query.version) as string
    if (targetVersionId && app.value?.all_versions?.some((v: any) => v.id === targetVersionId)) {
      if (selectedVersionId.value !== targetVersionId) {
        selectedVersionId.value = targetVersionId
      }
    }
    if (query.tab && typeof query.tab === 'string') {
      if (query.tab === 'members') {
        isManageMembersOpen.value = true
      } else {
        const validTab = tabs.value.find((t) => t.id === query.tab)
        if (validTab && activeTab.value !== validTab.id) {
          activeTab.value = validTab.id
        }
      }
    }
  }
)

// -------------------------------------------------------------------
// APPLICATION ACTIONS (Update / Delete)
// -------------------------------------------------------------------
const openEditAppModal = async () => {
  await loadUserOptions()
  editAppIconFile.value = null
  editAppForm.application_name = app.value?.application_name || ''
  editAppForm.application_type = app.value?.application_type || 'WEB_APPLICATION'
  editAppForm.pic_id = app.value?.pic?.id || ''
  editAppForm.approval_tier_target = app.value?.approval_tier_target || 'TEAM_LEADER'
  editAppForm.development_status = app.value?.development_status || 'DEVELOPMENT'
  editAppForm.description = app.value?.description || ''
  editAppError.value = ''
  editAppValidation.clearErrors()
  isEditAppOpen.value = true
}

const handleUpdateApp = async () => {
  editAppError.value = ''
  editAppValidation.clearErrors()

  const nameErr = validateMinMax(editAppForm.application_name, 'Nama aplikasi', 3, 150, true)
  if (nameErr) editAppValidation.setFieldError('application_name', nameErr)

  const typeErr = validateRequired(editAppForm.application_type, 'Tipe aplikasi')
  if (typeErr) editAppValidation.setFieldError('application_type', typeErr)

  const picErr = validateRequired(editAppForm.pic_id, 'PIC Utama')
  if (picErr) editAppValidation.setFieldError('pic_id', picErr)

  const tierErr = validateRequired(editAppForm.approval_tier_target, 'Target Approval Tier')
  if (tierErr) editAppValidation.setFieldError('approval_tier_target', tierErr)

  const statusErr = validateRequired(editAppForm.development_status, 'Status Pengembangan')
  if (statusErr) editAppValidation.setFieldError('development_status', statusErr)

  const iconErr = validateFile(editAppIconFile.value, {
    required: false,
    allowedTypes: ALLOWED_IMAGE_MIMES,
    maxSizeMb: MAX_IMAGE_SIZE_MB,
    label: 'Ikon aplikasi',
  })
  if (iconErr) editAppValidation.setFieldError('icon', iconErr)

  if (editAppValidation.hasErrors.value) {
    return
  }

  isSubmittingEditApp.value = true
  try {
    const formData = new FormData()
    formData.append('application_name', editAppForm.application_name.trim())
    formData.append('application_type', editAppForm.application_type)
    if (editAppForm.pic_id) {
      formData.append('pic_id', editAppForm.pic_id)
    }
    formData.append('approval_tier_target', editAppForm.approval_tier_target)
    formData.append('development_status', editAppForm.development_status)
    if (editAppForm.description?.trim()) {
      formData.append('description', editAppForm.description.trim())
    }
    if (editAppIconFile.value) {
      formData.append('icon', editAppIconFile.value)
    }

    await fetchApi<any>(`/applications/${appId.value}`, {
      method: 'PUT',
      body: formData,
    })
    successMessage.value = 'Metadata aplikasi dan ikon berhasil diperbarui.'
    isEditAppOpen.value = false
    await loadApp()
  } catch (err: any) {
    editAppError.value = editAppValidation.applyServerValidationErrors(err) || 'Gagal memperbarui aplikasi.'
  } finally {
    isSubmittingEditApp.value = false
  }
}

const handleConfirmDeleteApp = async () => {
  isDeletingApp.value = true
  try {
    await fetchApi<any>(`/applications/${appId.value}`, {
      method: 'DELETE',
    })
    isDeleteAppModalOpen.value = false
    await navigateTo(app.value?.project_id ? `/projects/${app.value.project_id}` : '/projects')
  } catch (err: any) {
    errorMessage.value = err.message || 'Gagal menghapus aplikasi. Aplikasi yang memiliki versi PUBLISHED tidak dapat dihapus.'
    isDeleteAppModalOpen.value = false
  } finally {
    isDeletingApp.value = false
  }
}

// -------------------------------------------------------------------
// SECTION EDITOR ACTIONS (Upsert Section Content)
// -------------------------------------------------------------------
const closeSectionEditorModal = () => {
  isEditSectionOpen.value = false
  editingItemId.value = null
  sectionEditError.value = ''
}

const openEditItemModal = (tab: string, item: any) => {
  activeTab.value = tab
  editingItemId.value = item.id
  sectionEditError.value = ''

  if (tab === 'links') {
    linkForm.title = item.label || ''
    linkForm.url = item.url || ''
    linkForm.type = item.link_type || 'REPOSITORY'
  } else if (tab === 'roles') {
    roleForm.role_name = item.role_name || ''
    roleForm.access_level = item.access_level || ''
    roleForm.description = item.description || ''
  } else if (tab === 'features') {
    featureForm.feature_name = item.feature_name || ''
    featureForm.description = item.description || ''
    featureForm.build_date = item.build_date ? item.build_date.split('T')[0] : ''
    featureForm.role_ids = item.roles?.map((r: any) => r.id) || []
  } else if (tab === 'architecture') {
    archLayerForm.layer_order = item.layer_order || 1
    archLayerForm.layer_name = item.layer_name || ''
    archLayerForm.layer_type = item.layer_type || 'Software Component'
    archLayerForm.description = item.description || ''
    archLayerForm.technologies = ''
  } else if (tab === 'tech_stacks') {
    techStackForm.category = item.category || 'FRONTEND'
    techStackForm.stack_name = item.technology_name || ''
    techStackForm.version = item.value || ''
    techStackForm.description = ''
  } else if (tab === 'history') {
    historyForm.title = item.title || ''
    historyForm.description = item.description || ''
    historyForm.history_date = item.history_date ? item.history_date.split('T')[0] : ''
  } else if (tab === 'team') {
    teamForm.name = item.name || ''
    const matchedRole = PREMCO_TEAM_ROLES.find(
      (r) => r !== 'Lainnya' && r.toLowerCase() === (item.role || '').trim().toLowerCase()
    )
    if (matchedRole) {
      teamForm.role = matchedRole
      teamForm.custom_role = ''
    } else {
      teamForm.role = 'Lainnya'
      teamForm.custom_role = item.role || ''
    }
    teamForm.contact = item.contact || ''
  }

  isEditSectionOpen.value = true
}

const openSectionEditor = () => {
  sectionEditError.value = ''
  sectionValidation.clearErrors()
  editingItemId.value = null
  const cur = sectionsData.value || {}

  if (activeTab.value === 'about') {
    aboutForm.overview = cur.about?.overview || ''
    aboutForm.objective = cur.about?.objective || ''
    aboutForm.target_user = cur.about?.target_user || ''
  } else if (activeTab.value === 'information') {
    const inf = cur.information || {}
    infoForm.status = inf.status || 'ACTIVE'
    infoForm.first_developed = inf.first_developed ? inf.first_developed.split('T')[0] : ''
    infoForm.total_users = inf.total_users || ''
    infoForm.developer = inf.developer || ''
    infoForm.solution_design_no = inf.solution_design_no || ''
    infoForm.rfc_number = inf.rfc_number || ''
    infoForm.work_order_number = inf.work_order_number || ''
    infoForm.document_classification = inf.document_classification || 'Internal'
    infoForm.dev_system_type = inf.dev_system_type || 'NON ERP'
    infoForm.business_relationship_no = inf.business_relationship_no || ''
    infoForm.business_it_solution_no = inf.business_it_solution_no || ''
    infoForm.value_chain = inf.value_chain || ''
    infoForm.application_landscape = inf.application_landscape || ''
    infoForm.business_requestor = inf.business_requestor || app.value?.division || ''
    infoForm.business_user = inf.business_user || ''
    infoForm.value_rp = inf.value_rp || ''
    infoForm.coverage_area = inf.coverage_area || ''
    infoForm.access_internal = inf.access_internal || 'YES'
    infoForm.access_internal_remark = inf.access_internal_remark || ''
    infoForm.access_published_internet = inf.access_published_internet || 'NO'
    infoForm.access_published_internet_remark = inf.access_published_internet_remark || ''
    infoForm.security_penetration_test = inf.security_penetration_test || ''
    infoForm.security_secure_coding = inf.security_secure_coding || ''
    infoForm.security_reverse_proxy = inf.security_reverse_proxy || ''
  } else if (activeTab.value === 'links') {
    linkForm.title = ''
    linkForm.url = ''
    linkForm.type = 'REPOSITORY'
  } else if (activeTab.value === 'tech_stacks') {
    techStackForm.category = 'FRONTEND'
    techStackForm.stack_name = ''
    techStackForm.version = ''
    techStackForm.description = ''
  } else if (activeTab.value === 'architecture') {
    archLayerForm.layer_order = (cur.architecture?.length || 0) + 1
    archLayerForm.layer_name = ''
    archLayerForm.layer_type = 'Software Component'
    archLayerForm.description = ''
    archLayerForm.technologies = ''
  } else if (activeTab.value === 'roles') {
    roleForm.role_name = ''
    roleForm.access_level = ''
    roleForm.description = ''
  } else if (activeTab.value === 'features') {
    featureForm.feature_name = ''
    featureForm.description = ''
    featureForm.build_date = ''
    featureForm.role_ids = []
  } else if (activeTab.value === 'history') {
    historyForm.title = ''
    historyForm.description = ''
    historyForm.history_date = new Date().toISOString().split('T')[0]
  } else if (activeTab.value === 'team') {
    teamForm.name = ''
    teamForm.role = 'Developer'
    teamForm.custom_role = ''
    teamForm.contact = ''
  } else if (activeTab.value === 'documents') {
    documentForm.document_name = ''
    documentForm.category = 'FSD'
    documentForm.version_number = '1.0.0'
    documentForm.summary = ''
    documentForm.file = null
  }

  isEditSectionOpen.value = true
}

const validateSectionForm = (): boolean => {
  sectionValidation.clearErrors()

  if (activeTab.value === 'about') {
    const ovErr = validateMinMax(aboutForm.overview, 'Ringkasan sistem (Overview)', 5, undefined, true)
    if (ovErr) sectionValidation.setFieldError('overview', ovErr)
    const objErr = validateMinMax(aboutForm.objective, 'Tujuan aplikasi (Objective)', 5, undefined, true)
    if (objErr) sectionValidation.setFieldError('objective', objErr)
    const tuErr = validateMinMax(aboutForm.target_user, 'Target pengguna', 3, undefined, true)
    if (tuErr) sectionValidation.setFieldError('target_user', tuErr)
  } else if (activeTab.value === 'information') {
    const statusErr = validateMinMax(infoForm.status, 'Status operasional', 1, 50, false)
    if (statusErr) sectionValidation.setFieldError('status', statusErr)
    const fdTrimmed = infoForm.first_developed.trim()
    if (fdTrimmed && !/^\d{4}(-\d{2}(-\d{2})?)?$/.test(fdTrimmed)) {
      sectionValidation.setFieldError('first_developed', 'Format harus YYYY atau YYYY-MM-DD.')
    }
    const tuErr = validateMinMax(infoForm.total_users, 'Estimasi total pengguna', 1, 50, false)
    if (tuErr) sectionValidation.setFieldError('total_users', tuErr)
    const devErr = validateMinMax(infoForm.developer, 'Pengembang / Vendor utama', 1, 150, false)
    if (devErr) sectionValidation.setFieldError('developer', devErr)
  } else if (activeTab.value === 'links') {
    const labelErr = validateMinMax(linkForm.title, 'Judul link', 2, 100, true)
    if (labelErr) sectionValidation.setFieldError('label', labelErr)
    const urlErr = validateUrl(linkForm.url, true) || (linkForm.url.trim().length > 255 ? 'URL maksimal 255 karakter.' : null)
    if (urlErr) sectionValidation.setFieldError('url', urlErr)
    const typeErr = validateMinMax(linkForm.type, 'Kategori link', 2, 50, true)
    if (typeErr) sectionValidation.setFieldError('link_type', typeErr)
  } else if (activeTab.value === 'architecture') {
    const orderNum = Number(archLayerForm.layer_order)
    if (!Number.isInteger(orderNum) || orderNum < 1) {
      sectionValidation.setFieldError('layer_order', 'Urutan layer minimal 1.')
    }
    const nameErr = validateMinMax(archLayerForm.layer_name, 'Nama layer arsitektur', 2, 100, true)
    if (nameErr) sectionValidation.setFieldError('layer_name', nameErr)
  } else if (activeTab.value === 'tech_stacks') {
    const catErr = validateMinMax(techStackForm.category, 'Kategori stack', 2, 100, true)
    if (catErr) sectionValidation.setFieldError('category', catErr)
    const techErr = validateMinMax(techStackForm.stack_name, 'Nama teknologi', 1, 100, true)
    if (techErr) sectionValidation.setFieldError('technology_name', techErr)
  } else if (activeTab.value === 'roles') {
    const roleErr = validateMinMax(roleForm.role_name, 'Nama peran', 2, 100, true)
    if (roleErr) sectionValidation.setFieldError('role_name', roleErr)
    const accErr = validateMinMax(roleForm.access_level, 'Level akses', 0, 100, false)
    if (accErr) sectionValidation.setFieldError('access_level', accErr)
  } else if (activeTab.value === 'features') {
    const featErr = validateMinMax(featureForm.feature_name, 'Nama fitur', 2, 150, true)
    if (featErr) sectionValidation.setFieldError('feature_name', featErr)
    const descErr = validateMinMax(featureForm.description, 'Deskripsi fitur', 3, undefined, true)
    if (descErr) sectionValidation.setFieldError('description', descErr)
  } else if (activeTab.value === 'history') {
    const titleErr = validateMinMax(historyForm.title, 'Judul riwayat', 2, 150, true)
    if (titleErr) sectionValidation.setFieldError('title', titleErr)
    const dateErr = validateRequired(historyForm.history_date, 'Tanggal riwayat')
    if (dateErr) sectionValidation.setFieldError('history_date', dateErr)
    const descErr = validateMinMax(historyForm.description, 'Deskripsi perubahan', 3, undefined, true)
    if (descErr) sectionValidation.setFieldError('description', descErr)
  } else if (activeTab.value === 'team') {
    const nameErr = validateMinMax(teamForm.name, 'Nama pengembang', 2, 150, true)
    if (nameErr) sectionValidation.setFieldError('name', nameErr)
    const effectiveRole = teamForm.role === 'Lainnya' ? teamForm.custom_role : teamForm.role
    const roleErr = validateMinMax(effectiveRole, 'Peran / Jabatan tim', 2, 100, true)
    if (roleErr) sectionValidation.setFieldError('role', roleErr)
    const contactErr = validateMinMax(teamForm.contact, 'Kontak / Email', 0, 150, false)
    if (contactErr) sectionValidation.setFieldError('contact', contactErr)
  } else if (activeTab.value === 'documents') {
    const fileErr = validateFile(documentForm.file, {
      required: true,
      allowedTypes: ALLOWED_DOCUMENT_MIMES,
      allowedExtensions: ALLOWED_DOCUMENT_EXTENSIONS,
      maxSizeMb: MAX_DOCUMENT_SIZE_MB,
      label: 'Berkas dokumen',
    })
    if (fileErr) sectionValidation.setFieldError('file', fileErr)
    const docNameErr = validateMinMax(documentForm.document_name, 'Nama dokumen', 2, 150, true)
    if (docNameErr) sectionValidation.setFieldError('document_name', docNameErr)
    const catErr = validateMinMax(documentForm.category, 'Kategori dokumen', 2, 100, true)
    if (catErr) sectionValidation.setFieldError('category', catErr)
    const verErr = validateMinMax(documentForm.version_number, 'Versi dokumen', 0, 30, false)
    if (verErr) sectionValidation.setFieldError('version_number', verErr)
  }

  return !sectionValidation.hasErrors.value
}

const handleSaveSection = async () => {
  sectionEditError.value = ''
  if (!validateSectionForm()) {
    return
  }

  isSubmittingSection.value = true

  const vId = selectedVersionId.value
  const basePath = `/applications/${appId.value}/versions/${vId}`

  try {
    if (activeTab.value === 'about') {
      await fetchApi<any>(`${basePath}/about`, {
        method: 'PUT',
        body: {
          overview: aboutForm.overview.trim(),
          objective: aboutForm.objective.trim(),
          target_user: aboutForm.target_user.trim(),
        },
      })
      successMessage.value = 'Dokumentasi About berhasil diperbarui.'
    } else if (activeTab.value === 'information') {
      let firstDevFormatted = infoForm.first_developed.trim()
      if (firstDevFormatted) {
        if (/^\d{4}$/.test(firstDevFormatted)) {
          firstDevFormatted = `${firstDevFormatted}-01-01`
        } else if (/^\d{4}-\d{2}$/.test(firstDevFormatted)) {
          firstDevFormatted = `${firstDevFormatted}-01`
        }
      }
      await fetchApi<any>(`${basePath}/information`, {
        method: 'PUT',
        body: {
          status: infoForm.status || null,
          first_developed: firstDevFormatted || null,
          total_users: infoForm.total_users.trim() || null,
          developer: infoForm.developer.trim() || null,
          solution_design_no: infoForm.solution_design_no.trim() || null,
          rfc_number: infoForm.rfc_number.trim() || null,
          work_order_number: infoForm.work_order_number.trim() || null,
          document_classification: infoForm.document_classification.trim() || null,
          dev_system_type: infoForm.dev_system_type || null,
          business_relationship_no: infoForm.business_relationship_no.trim() || null,
          business_it_solution_no: infoForm.business_it_solution_no.trim() || null,
          value_chain: infoForm.value_chain.trim() || null,
          application_landscape: infoForm.application_landscape.trim() || null,
          business_requestor: infoForm.business_requestor.trim() || null,
          business_user: infoForm.business_user.trim() || null,
          value_rp: infoForm.value_rp.trim() || null,
          coverage_area: infoForm.coverage_area.trim() || null,
          access_internal: infoForm.access_internal || null,
          access_internal_remark: infoForm.access_internal_remark.trim() || null,
          access_published_internet: infoForm.access_published_internet || null,
          access_published_internet_remark: infoForm.access_published_internet_remark.trim() || null,
          security_penetration_test: infoForm.security_penetration_test.trim() || null,
          security_secure_coding: infoForm.security_secure_coding.trim() || null,
          security_reverse_proxy: infoForm.security_reverse_proxy.trim() || null,
        },
      })
      successMessage.value = 'Informasi umum & metadata standar PREMCO berhasil disimpan.'
    } else if (activeTab.value === 'links') {
      if (editingItemId.value) {
        const existingList = sectionsData.value?.links || []
        const updatedList = existingList.map((item: any) => {
          if (item.id === editingItemId.value) {
            return {
              link_type: linkForm.type,
              label: linkForm.title.trim(),
              url: linkForm.url.trim(),
            }
          }
          return {
            link_type: item.link_type,
            label: item.label,
            url: item.url,
          }
        })
        await fetchApi<any>(`${basePath}/links`, {
          method: 'PUT',
          body: { items: updatedList },
        })
        successMessage.value = 'Tautan rujukan berhasil diperbarui.'
      } else {
        await fetchApi<any>(`${basePath}/links`, {
          method: 'POST',
          body: {
            link_type: linkForm.type,
            label: linkForm.title.trim(),
            url: linkForm.url.trim(),
          },
        })
        successMessage.value = 'Link rujukan baru berhasil ditambahkan.'
      }
    } else if (activeTab.value === 'tech_stacks') {
      if (editingItemId.value) {
        const existingList = sectionsData.value?.tech_stacks || []
        const updatedList = existingList.map((item: any) => {
          if (item.id === editingItemId.value) {
            return {
              category: techStackForm.category,
              technology_name: techStackForm.stack_name.trim(),
              value: techStackForm.version.trim() || undefined,
            }
          }
          return {
            category: item.category,
            technology_name: item.technology_name,
            value: item.value || undefined,
          }
        })
        await fetchApi<any>(`${basePath}/tech-stacks`, {
          method: 'PUT',
          body: { items: updatedList },
        })
        successMessage.value = 'Komponen stack teknologi berhasil diperbarui.'
      } else {
        await fetchApi<any>(`${basePath}/tech-stacks`, {
          method: 'POST',
          body: {
            category: techStackForm.category,
            technology_name: techStackForm.stack_name.trim(),
            value: techStackForm.version.trim() || undefined,
          },
        })
        successMessage.value = 'Komponen stack teknologi berhasil ditambahkan.'
      }
    } else if (activeTab.value === 'architecture') {
      if (editingItemId.value) {
        const existingList = sectionsData.value?.architecture || []
        const updatedList = existingList.map((item: any) => {
          if (item.id === editingItemId.value) {
            return {
              layer_order: Number(archLayerForm.layer_order) || 1,
              layer_name: archLayerForm.layer_name.trim(),
              layer_type: archLayerForm.layer_type?.trim() || 'Software Component',
              description: archLayerForm.description?.trim() || undefined,
            }
          }
          return {
            layer_order: Number(item.layer_order) || 1,
            layer_name: item.layer_name,
            layer_type: item.layer_type || 'Software Component',
            description: item.description || undefined,
          }
        })
        await fetchApi<any>(`${basePath}/architecture`, {
          method: 'PUT',
          body: { items: updatedList },
        })
        successMessage.value = 'Lapisan arsitektur berhasil diperbarui.'
      } else {
        await fetchApi<any>(`${basePath}/architecture`, {
          method: 'POST',
          body: {
            layer_order: Number(archLayerForm.layer_order) || 1,
            layer_name: archLayerForm.layer_name.trim(),
            layer_type: archLayerForm.layer_type?.trim() || 'Software Component',
            description: archLayerForm.description?.trim() || undefined,
          },
        })
        successMessage.value = 'Lapisan arsitektur sistem berhasil ditambahkan.'
      }
    } else if (activeTab.value === 'roles') {
      if (editingItemId.value) {
        const existingList = sectionsData.value?.roles || []
        const updatedList = existingList.map((item: any) => {
          if (item.id === editingItemId.value) {
            return {
              id: item.id,
              role_name: roleForm.role_name.trim(),
              access_level: roleForm.access_level.trim() || undefined,
              description: roleForm.description.trim() || undefined,
            }
          }
          return {
            id: item.id,
            role_name: item.role_name,
            access_level: item.access_level || undefined,
            description: item.description || undefined,
          }
        })
        await fetchApi<any>(`${basePath}/roles`, {
          method: 'PUT',
          body: { items: updatedList },
        })
        successMessage.value = 'Peran aplikasi berhasil diperbarui.'
      } else {
        await fetchApi<any>(`${basePath}/roles`, {
          method: 'POST',
          body: {
            role_name: roleForm.role_name.trim(),
            access_level: roleForm.access_level.trim() || undefined,
            description: roleForm.description.trim() || undefined,
          },
        })
        successMessage.value = 'Peran aplikasi baru berhasil ditambahkan.'
      }
    } else if (activeTab.value === 'features') {
      if (editingItemId.value) {
        await fetchApi<any>(`${basePath}/features/${editingItemId.value}`, {
          method: 'PUT',
          body: {
            feature_name: featureForm.feature_name.trim(),
            description: featureForm.description.trim(),
            build_date: featureForm.build_date || undefined,
            role_ids: featureForm.role_ids,
          },
        })
        successMessage.value = 'Fitur aplikasi berhasil diperbarui.'
      } else {
        await fetchApi<any>(`${basePath}/features`, {
          method: 'POST',
          body: {
            feature_name: featureForm.feature_name.trim(),
            description: featureForm.description.trim(),
            build_date: featureForm.build_date || undefined,
            role_ids: featureForm.role_ids.length ? featureForm.role_ids : undefined,
          },
        })
        successMessage.value = 'Fitur aplikasi baru berhasil ditambahkan.'
      }
    } else if (activeTab.value === 'history') {
      if (editingItemId.value) {
        const existingList = sectionsData.value?.history || []
        const updatedList = existingList.map((item: any) => {
          if (item.id === editingItemId.value) {
            return {
              history_date: historyForm.history_date,
              title: historyForm.title.trim(),
              description: historyForm.description.trim(),
            }
          }
          return {
            history_date: item.history_date ? item.history_date.split('T')[0] : item.history_date,
            title: item.title,
            description: item.description,
          }
        })
        await fetchApi<any>(`${basePath}/history`, {
          method: 'PUT',
          body: { items: updatedList },
        })
        successMessage.value = 'Riwayat pengembangan berhasil diperbarui.'
      } else {
        await fetchApi<any>(`${basePath}/history`, {
          method: 'POST',
          body: {
            title: historyForm.title.trim(),
            description: historyForm.description.trim(),
            history_date: historyForm.history_date,
          },
        })
        successMessage.value = 'Riwayat rilis aplikasi berhasil ditambahkan.'
      }
    } else if (activeTab.value === 'team') {
      const effectiveRole = (teamForm.role === 'Lainnya' ? teamForm.custom_role : teamForm.role).trim()
      if (editingItemId.value) {
        const existingList = sectionsData.value?.team || []
        const updatedList = existingList.map((item: any) => {
          if (item.id === editingItemId.value) {
            return {
              role: effectiveRole,
              name: teamForm.name.trim(),
              contact: teamForm.contact.trim() || undefined,
            }
          }
          return {
            role: item.role,
            name: item.name,
            contact: item.contact || undefined,
          }
        })
        await fetchApi<any>(`${basePath}/team`, {
          method: 'PUT',
          body: { items: updatedList },
        })
        successMessage.value = 'Anggota tim pengembang berhasil diperbarui.'
      } else {
        await fetchApi<any>(`${basePath}/team`, {
          method: 'POST',
          body: {
            name: teamForm.name.trim(),
            role: effectiveRole,
            contact: teamForm.contact.trim() || undefined,
          },
        })
        successMessage.value = 'Anggota tim pengembang berhasil ditambahkan.'
      }
    } else if (activeTab.value === 'documents') {
      if (!documentForm.file) {
        throw new Error('Berkas dokumen wajib dipilih.')
      }
      const formData = new FormData()
      formData.append('file', documentForm.file)
      formData.append('document_name', documentForm.document_name.trim())
      formData.append('category', documentForm.category)
      formData.append('version_number', documentForm.version_number.trim() || '1.0.0')
      if (documentForm.summary.trim()) {
        formData.append('summary', documentForm.summary.trim())
      }

      await fetchApi<any>(`${basePath}/documents`, {
        method: 'POST',
        body: formData,
      })
      successMessage.value = 'Dokumen teknis berhasil diunggah dengan verifikasi SHA-256.'
    }

    editingItemId.value = null
    isEditSectionOpen.value = false
    await loadSections()
  } catch (err: any) {
    sectionEditError.value = sectionValidation.applyServerValidationErrors(err) || 'Gagal menyimpan konten seksi dokumentasi.'
    toast.error('Gagal Menyimpan Seksi', sectionEditError.value)
  } finally {
    isSubmittingSection.value = false
  }
}

// -------------------------------------------------------------------
// SECTION ITEM DELETE (All 10 Sections + Flows + Screens)
// -------------------------------------------------------------------
const showDeleteSectionItemModal = ref(false)
const itemToDelete = ref<{
  type: 'link' | 'architecture' | 'role' | 'feature' | 'tech_stack' | 'history' | 'team' | 'document' | 'feature_flow' | 'feature_screen'
  id: string
  name: string
  description?: string
  featureId?: string
} | null>(null)
const isDeletingSectionItem = ref(false)
const deleteSectionItemError = ref('')

const openDeleteLinkModal = (link: any) => {
  itemToDelete.value = {
    type: 'link',
    id: link.id,
    name: link.label,
    description: link.url,
  }
  deleteSectionItemError.value = ''
  showDeleteSectionItemModal.value = true
}

const openDeleteArchModal = (layer: any) => {
  itemToDelete.value = {
    type: 'architecture',
    id: layer.id,
    name: `Layer ${layer.layer_order}: ${layer.layer_name}`,
    description: layer.description || layer.layer_type,
  }
  deleteSectionItemError.value = ''
  showDeleteSectionItemModal.value = true
}

const openDeleteRoleModal = (role: any) => {
  itemToDelete.value = {
    type: 'role',
    id: role.id,
    name: role.role_name,
    description: role.access_level || role.description,
  }
  deleteSectionItemError.value = ''
  showDeleteSectionItemModal.value = true
}

const isUploadingRoleUseCases = ref(false)
const isUploadingArchDiagrams = ref(false)

const handleUploadArchDiagrams = async (payload: { files: File[]; diagramType: string }) => {
  if (!appId.value || !selectedVersionId.value || !payload?.files?.length) return
  isUploadingArchDiagrams.value = true
  try {
    const formData = new FormData()
    formData.append('diagram_type', payload.diagramType || 'ERD')
    for (const file of payload.files) {
      formData.append('files', file)
    }
    await fetchApi<any>(
      `/applications/${appId.value}/versions/${selectedVersionId.value}/architecture-diagrams`,
      {
        method: 'POST',
        body: formData,
      }
    )
    await loadSections()
    toast.success('Berhasil', `${payload.files.length} diagram arsitektur / ERD berhasil diunggah.`)
  } catch (err: any) {
    toast.error(
      'Gagal Mengunggah Diagram',
      err?.data?.message || err?.message || 'Gagal mengunggah diagram arsitektur / ERD.'
    )
  } finally {
    isUploadingArchDiagrams.value = false
  }
}

const handleDeleteArchDiagram = async (diagram: any) => {
  if (!appId.value || !selectedVersionId.value || !diagram?.id) return
  isUploadingArchDiagrams.value = true
  try {
    await fetchApi<any>(
      `/applications/${appId.value}/versions/${selectedVersionId.value}/architecture-diagrams/${diagram.id}`,
      {
        method: 'DELETE',
      }
    )
    await loadSections()
    toast.success('Berhasil', 'Diagram arsitektur / ERD berhasil dihapus.')
  } catch (err: any) {
    toast.error(
      'Gagal Menghapus',
      err?.data?.message || err?.message || 'Gagal menghapus diagram arsitektur / ERD.'
    )
  } finally {
    isUploadingArchDiagrams.value = false
  }
}

// -------------------------------------------------------------------
// SECTION 9 TEAM AUTO-SYNC & AUTO-DOC GENERATOR (SDD & UAT)
// -------------------------------------------------------------------
const isSyncingTeamFromProject = ref(false)

const handleSyncTeamFromProjectAndMembers = async () => {
  if (!appId.value || !selectedVersionId.value || !app.value) return
  isSyncingTeamFromProject.value = true
  try {
    const existingList: Array<{ role: string; name: string; contact?: string }> = [
      ...(sectionsData.value?.team || []).map((t: any) => ({
        role: t.role,
        name: t.name,
        contact: t.contact || undefined,
      })),
    ]
    const hasEntry = (roleName: string, personName: string) =>
      existingList.some(
        (e) =>
          e.role.toLowerCase() === roleName.toLowerCase() &&
          e.name.trim().toLowerCase() === personName.trim().toLowerCase()
      )

    const proj = app.value.project || {}
    if (proj.vp?.name && !hasEntry('Application Requestor', proj.vp.name)) {
      existingList.push({ role: 'Application Requestor', name: proj.vp.name, contact: proj.vp.email || undefined })
    }
    if (proj.manager?.name && !hasEntry('Business Process Owner', proj.manager.name)) {
      existingList.push({ role: 'Business Process Owner', name: proj.manager.name, contact: proj.manager.email || undefined })
    }
    if (app.value.pic?.name && !hasEntry('PIC', app.value.pic.name)) {
      existingList.push({ role: 'PIC', name: app.value.pic.name, contact: app.value.pic.email || undefined })
    }
    if (proj.team_leader?.name && !hasEntry('Lead Coordinator', proj.team_leader.name)) {
      existingList.push({ role: 'Lead Coordinator', name: proj.team_leader.name, contact: proj.team_leader.email || undefined })
    }

    for (const m of app.value.members || []) {
      const mName = m.name || m.user?.name
      const mEmail = m.email || m.user?.email
      if (mName && !hasEntry('Developer', mName)) {
        existingList.push({ role: 'Developer', name: mName, contact: mEmail || undefined })
      }
    }

    await fetchApi<any>(`/applications/${appId.value}/versions/${selectedVersionId.value}/team`, {
      method: 'PUT',
      body: { items: existingList },
    })
    await loadSections()
    toast.success('Tim Tersinkronisasi', 'Pejabat proyek, PIC, dan anggota aplikasi berhasil disinkronkan ke Section 9 (Team).')
  } catch (err: any) {
    toast.error('Gagal Sinkronisasi Tim', err?.message || 'Tidak dapat menyinkronkan data tim.')
  } finally {
    isSyncingTeamFromProject.value = false
  }
}

const isSoldesImportModalOpen = ref(false)
const autoDocModalTab = ref<'sections' | 'source_code'>('sections')
const isAutoDocModalOpen = ref(false)
const isAutoDocRunning = ref(false)
const isSavingQuickFill = ref(false)
const showQuickFillAccordion = ref(false)
const showRepoAdvancedOptions = ref(false)
const showSoftWarningConfirm = ref(false)
const confirmContinueBtnRef = ref<HTMLButtonElement | null>(null)
const preCheckSectionRef = ref<HTMLElement | null>(null)
const autoDocError = ref('')
const autoDocJobId = ref('')
const autoDocProgressText = ref('')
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
  const proj = app.value?.project || {}
  const team: any[] = sectionsData.value?.team || []
  const info = sectionsData.value?.information || {}

  const hasRoleInTeam = (keywords: string[]) =>
    team.some((t) => keywords.some((k) => (t.role || '').toLowerCase().includes(k)))

  const findTeamRoleName = (keywords: string[]) => {
    const found = team.find((t) => keywords.some((k) => (t.role || '').toLowerCase().includes(k)))
    return found?.name?.trim() || ''
  }

  const picName = app.value?.pic?.name || findTeamRoleName(['pic'])
  const tlName = proj.team_leader?.name || findTeamRoleName(['lead coordinator', 'team leader', 'coordinator'])
  const mgrName = proj.manager?.name || findTeamRoleName(['business process owner', 'manager', 'bpo'])
  const vpName = proj.vp?.name || findTeamRoleName(['application requestor', 'requestor', 'vp'])

  const hasPic = Boolean(picName)
  const hasTeamLeader = Boolean(tlName || proj.team_leader_id)
  const hasManager = Boolean(mgrName || proj.manager_id)
  const hasVp = Boolean(vpName || proj.vp_id)
  const hasDeveloper =
    hasRoleInTeam(['developer', 'engineer', 'programmer', 'backend', 'frontend', 'fullstack', 'mobile']) ||
    (app.value?.members?.length || 0) > 0

  const hardGates = [
    { key: 'pic', label: 'PIC Utama Aplikasi', ok: hasPic, value: picName || 'Belum ditugaskan' },
    { key: 'tl', label: 'Team Leader / Lead Coordinator', ok: hasTeamLeader, value: tlName || 'Belum ditugaskan di Proyek' },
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

const handleJumpToTabFromModal = (tabId: string) => {
  isAutoDocModalOpen.value = false
  activeTab.value = tabId
}

const handleSectionsDocGenerated = async () => {
  await loadSections()
  await mindmapSectionRef.value?.loadMindmap?.()
}

const handleSoldesApplied = async () => {
  isSoldesImportModalOpen.value = false
  await loadSections()
  await mindmapSectionRef.value?.loadMindmap?.()
}

const openAutoDocModal = (initialTab: 'sections' | 'source_code' | Event = 'sections') => {
  const requested = initialTab === 'source_code' ? 'source_code' : 'sections'
  autoDocModalTab.value = isVersionEditable.value ? requested : 'sections'
  autoDocError.value = ''
  autoDocResult.value = null
  autoDocJobId.value = ''
  autoDocProgressText.value = ''
  autoDocStages.value = []
  autoDocElapsedSec.value = 0

  const info = sectionsData.value?.information || {}
  quickFillForm.developer_name = ''
  quickFillForm.analyst_name = ''
  quickFillForm.uiux_name = ''
  quickFillForm.solution_design_no = info.solution_design_no || ''
  quickFillForm.rfc_number = info.rfc_number || ''
  quickFillForm.work_order_number = info.work_order_number || ''
  quickFillForm.dev_system_type = info.dev_system_type || 'NON ERP'
  quickFillForm.business_requestor = info.business_requestor || app.value?.division || ''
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
  const repoLinks = (sectionsData.value?.links || []).filter(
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
  isAutoDocModalOpen.value = true
}

const handleFocusPreCheckAccordion = () => {
  showSoftWarningConfirm.value = false
  showQuickFillAccordion.value = true
  nextTick(() => {
    preCheckSectionRef.value?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  })
}

const handleSaveQuickFillMetadata = async () => {
  if (!appId.value || !selectedVersionId.value) return
  isSavingQuickFill.value = true
  autoDocError.value = ''
  const basePath = `/applications/${appId.value}/versions/${selectedVersionId.value}`
  try {
    // 1. Save Section 2 (Information)
    const curInfo = sectionsData.value?.information || {}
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

    // 2. Append any Quick-Fill Team roles to Section 9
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
    await loadSections()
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
  if (!appId.value || !selectedVersionId.value) return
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
  autoDocProgressText.value = autoDocStages.value[0]!
  autoDocElapsedSec.value = 0

  const startedAt = Date.now()
  const timer = setInterval(() => {
    autoDocElapsedSec.value = Math.round((Date.now() - startedAt) / 1000)
  }, 1000)

  const basePath = `/applications/${appId.value}/versions/${selectedVersionId.value}`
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

    // Poll job status every 2.5 seconds
    while (isAutoDocRunning.value) {
      await new Promise((r) => setTimeout(r, 2500))
      const pollRes = await fetchApi<any>(`${basePath}/documents/auto-generate/${jobId}`)
      const job = pollRes.data || {}

      if (job.progress && autoDocStages.value[autoDocStages.value.length - 1] !== job.progress) {
        autoDocStages.value.push(job.progress)
        autoDocProgressText.value = job.progress
      }

      if (job.status === 'failed') {
        throw new Error(job.error || 'Proses pembuatan dokumen gagal di layanan Auto-Doc.')
      }

      if (job.status === 'done') {
        autoDocResult.value = job
        await loadSections()
        await mindmapSectionRef.value?.loadMindmap?.()
        toast.success(
          'Auto-Generate Selesai',
          'Dokumen .docx (SHA-256) telah tersimpan di Section 10 dan seksi dokumentasi KMS telah disinkronkan!'
        )
        break
      }
    }
  } catch (err: any) {
    autoDocError.value = err?.data?.message || err?.message || 'Gagal menjalankan Auto-Generate dokumen.'
  } finally {
    clearInterval(timer)
    isAutoDocRunning.value = false
  }
}

const handleUploadRoleUseCases = async (files: File[]) => {
  if (!appId.value || !selectedVersionId.value || !files?.length) return
  isUploadingRoleUseCases.value = true
  try {
    const formData = new FormData()
    for (const file of files) {
      formData.append('files', file)
    }
    await fetchApi<any>(
      `/applications/${appId.value}/versions/${selectedVersionId.value}/role-usecases`,
      {
        method: 'POST',
        body: formData,
      }
    )
    await loadSections()
    toast.success('Berhasil', `${files.length} berkas use case berhasil diunggah.`)
  } catch (err: any) {
    toast.error(
      'Gagal Mengunggah',
      err?.data?.message || err?.message || 'Gagal mengunggah berkas use case.'
    )
  } finally {
    isUploadingRoleUseCases.value = false
  }
}

const handleDeleteRoleUseCase = async (attachment: any) => {
  if (!appId.value || !selectedVersionId.value || !attachment?.id) return
  isUploadingRoleUseCases.value = true
  try {
    await fetchApi<any>(
      `/applications/${appId.value}/versions/${selectedVersionId.value}/role-usecases/${attachment.id}`,
      {
        method: 'DELETE',
      }
    )
    await loadSections()
    toast.success('Berhasil', 'Lampiran use case berhasil dihapus.')
  } catch (err: any) {
    toast.error(
      'Gagal Menghapus',
      err?.data?.message || err?.message || 'Gagal menghapus lampiran use case.'
    )
  } finally {
    isUploadingRoleUseCases.value = false
  }
}

const openDeleteFeatureModal = (feature: any) => {
  itemToDelete.value = {
    type: 'feature',
    id: feature.id,
    name: feature.feature_name,
    description: feature.description,
  }
  deleteSectionItemError.value = ''
  showDeleteSectionItemModal.value = true
}

const openDeleteTechStackModal = (tech: any) => {
  itemToDelete.value = {
    type: 'tech_stack',
    id: tech.id,
    name: tech.technology_name,
    description: `${tech.category} - ${tech.value || ''}`,
  }
  deleteSectionItemError.value = ''
  showDeleteSectionItemModal.value = true
}

const openDeleteHistoryModal = (history: any) => {
  itemToDelete.value = {
    type: 'history',
    id: history.id,
    name: history.title,
    description: history.description,
  }
  deleteSectionItemError.value = ''
  showDeleteSectionItemModal.value = true
}

const openDeleteTeamModal = (member: any) => {
  itemToDelete.value = {
    type: 'team',
    id: member.id,
    name: member.name,
    description: `${member.role} (${member.contact || '-'})`,
  }
  deleteSectionItemError.value = ''
  showDeleteSectionItemModal.value = true
}

const openDeleteDocumentModal = (doc: any) => {
  itemToDelete.value = {
    type: 'document',
    id: doc.id,
    name: doc.document_name,
    description: doc.file_name,
  }
  deleteSectionItemError.value = ''
  showDeleteSectionItemModal.value = true
}

const openDeleteFlowModal = (payload: { feature: any; flow: any }) => {
  itemToDelete.value = {
    type: 'feature_flow',
    id: payload.flow.id,
    featureId: payload.feature.id,
    name: payload.flow.flow_name,
    description: `Diagram alur (${payload.flow.flow_type}) pada fitur ${payload.feature.feature_name}`,
  }
  deleteSectionItemError.value = ''
  showDeleteSectionItemModal.value = true
}

const openDeleteScreenModal = (payload: { feature: any; screen: any }) => {
  itemToDelete.value = {
    type: 'feature_screen',
    id: payload.screen.id,
    featureId: payload.feature.id,
    name: payload.screen.screen_name,
    description: `Mockup layar pada fitur ${payload.feature.feature_name}`,
  }
  deleteSectionItemError.value = ''
  showDeleteSectionItemModal.value = true
}

const handleConfirmDeleteSectionItem = async () => {
  if (!itemToDelete.value || !selectedVersionId.value) return
  isDeletingSectionItem.value = true
  deleteSectionItemError.value = ''

  const vId = selectedVersionId.value
  const basePath = `/applications/${appId.value}/versions/${vId}`

  try {
    if (itemToDelete.value.type === 'link') {
      await fetchApi<any>(`${basePath}/links/${itemToDelete.value.id}`, {
        method: 'DELETE',
      })
      successMessage.value = `Tautan "${itemToDelete.value.name}" berhasil dihapus.`
    } else if (itemToDelete.value.type === 'architecture') {
      await fetchApi<any>(`${basePath}/architecture/${itemToDelete.value.id}`, {
        method: 'DELETE',
      })
      successMessage.value = `Layer arsitektur "${itemToDelete.value.name}" berhasil dihapus.`
    } else if (itemToDelete.value.type === 'role') {
      await fetchApi<any>(`${basePath}/roles/${itemToDelete.value.id}`, {
        method: 'DELETE',
      })
      successMessage.value = `Peran "${itemToDelete.value.name}" berhasil dihapus.`
    } else if (itemToDelete.value.type === 'feature') {
      await fetchApi<any>(`${basePath}/features/${itemToDelete.value.id}`, {
        method: 'DELETE',
      })
      successMessage.value = `Fitur "${itemToDelete.value.name}" berhasil dihapus.`
    } else if (itemToDelete.value.type === 'tech_stack') {
      await fetchApi<any>(`${basePath}/tech-stacks/${itemToDelete.value.id}`, {
        method: 'DELETE',
      })
      successMessage.value = `Stack teknologi "${itemToDelete.value.name}" berhasil dihapus.`
    } else if (itemToDelete.value.type === 'history') {
      await fetchApi<any>(`${basePath}/history/${itemToDelete.value.id}`, {
        method: 'DELETE',
      })
      successMessage.value = `Riwayat "${itemToDelete.value.name}" berhasil dihapus.`
    } else if (itemToDelete.value.type === 'team') {
      await fetchApi<any>(`${basePath}/team/${itemToDelete.value.id}`, {
        method: 'DELETE',
      })
      successMessage.value = `Anggota tim "${itemToDelete.value.name}" berhasil dihapus.`
    } else if (itemToDelete.value.type === 'document') {
      await fetchApi<any>(`${basePath}/documents/${itemToDelete.value.id}`, {
        method: 'DELETE',
      })
      successMessage.value = `Berkas dokumen "${itemToDelete.value.name}" berhasil dihapus.`
    } else if (itemToDelete.value.type === 'feature_flow') {
      await fetchApi<any>(`${basePath}/features/${itemToDelete.value.featureId}/flows/${itemToDelete.value.id}`, {
        method: 'DELETE',
      })
      successMessage.value = `Diagram alur "${itemToDelete.value.name}" berhasil dihapus.`
    } else if (itemToDelete.value.type === 'feature_screen') {
      await fetchApi<any>(`${basePath}/features/${itemToDelete.value.featureId}/screens/${itemToDelete.value.id}`, {
        method: 'DELETE',
      })
      successMessage.value = `Mockup layar "${itemToDelete.value.name}" berhasil dihapus.`
    }

    showDeleteSectionItemModal.value = false
    itemToDelete.value = null
    await loadSections()
  } catch (err: any) {
    deleteSectionItemError.value = err.message || 'Gagal menghapus item dokumentasi.'
  } finally {
    isDeletingSectionItem.value = false
  }
}

const itemTypeLabel = (type?: string) => {
  switch (type) {
    case 'link': return 'Tautan'
    case 'architecture': return 'Layer Arsitektur'
    case 'role': return 'Peran Aplikasi'
    case 'feature': return 'Fitur Aplikasi'
    case 'tech_stack': return 'Stack Teknologi'
    case 'history': return 'Riwayat Milestone'
    case 'team': return 'Anggota Tim'
    case 'document': return 'Berkas Dokumen'
    case 'feature_flow': return 'Diagram Alur'
    case 'feature_screen': return 'Mockup Layar'
    default: return 'Item Dokumentasi'
  }
}

// -------------------------------------------------------------------
// CRUD: FEATURE FLOWS & SCREENS MODALS
// -------------------------------------------------------------------
const isAddFlowModalOpen = ref(false)
const selectedFeatureForFlow = ref<any>(null)
const isSubmittingFlow = ref(false)
const flowModalError = ref('')
const flowForm = reactive({
  flow_name: '',
  flow_type: 'BPMN',
  source_url: '',
  description: '',
  file: null as File | null,
})

const openAddFlowModal = (feature: any) => {
  selectedFeatureForFlow.value = feature
  flowForm.flow_name = ''
  flowForm.flow_type = 'BPMN'
  flowForm.source_url = ''
  flowForm.description = ''
  flowForm.file = null
  flowModalError.value = ''
  flowValidation.clearErrors()
  isAddFlowModalOpen.value = true
}

const handleFlowFileChange = (e: Event) => {
  flowValidation.clearFieldError('file')
  const target = e.target as HTMLInputElement
  if (target.files && target.files[0]) {
    const file = target.files[0]
    flowForm.file = file
    const fileErr = validateFile(file, {
      required: false,
      allowedTypes: ALLOWED_IMAGE_MIMES,
      maxSizeMb: MAX_IMAGE_SIZE_MB,
      label: 'Gambar diagram',
    })
    if (fileErr) flowValidation.setFieldError('file', fileErr)
  }
}

const handleSubmitFlow = async () => {
  flowModalError.value = ''
  flowValidation.clearErrors()

  const nameErr = validateMinMax(flowForm.flow_name, 'Nama alur proses', 2, 150, true)
  if (nameErr) flowValidation.setFieldError('flow_name', nameErr)

  const typeErr = validateMinMax(flowForm.flow_type, 'Tipe alur', 2, 50, true)
  if (typeErr) flowValidation.setFieldError('flow_type', typeErr)

  const urlErr = validateUrl(flowForm.source_url, false) || (flowForm.source_url.trim().length > 255 ? 'URL maksimal 255 karakter.' : null)
  if (urlErr) flowValidation.setFieldError('source_url', urlErr)

  const fileErr = validateFile(flowForm.file, {
    required: false,
    allowedTypes: ALLOWED_IMAGE_MIMES,
    maxSizeMb: MAX_IMAGE_SIZE_MB,
    label: 'Gambar diagram',
  })
  if (fileErr) flowValidation.setFieldError('file', fileErr)

  if (flowValidation.hasErrors.value) {
    return
  }
  if (!selectedFeatureForFlow.value || !selectedVersionId.value) return

  isSubmittingFlow.value = true
  try {
    const formData = new FormData()
    formData.append('flow_name', flowForm.flow_name.trim())
    formData.append('flow_type', flowForm.flow_type.trim())
    if (flowForm.source_url?.trim()) formData.append('source_url', flowForm.source_url.trim())
    if (flowForm.description?.trim()) formData.append('description', flowForm.description.trim())
    if (flowForm.file) formData.append('image', flowForm.file)

    const vId = selectedVersionId.value
    await fetchApi(`/applications/${appId.value}/versions/${vId}/features/${selectedFeatureForFlow.value.id}/flows`, {
      method: 'POST',
      body: formData,
    })
    successMessage.value = `Diagram alur "${flowForm.flow_name}" berhasil ditambahkan.`
    isAddFlowModalOpen.value = false
    await loadSections()
  } catch (err: any) {
    flowModalError.value = flowValidation.applyServerValidationErrors(err) || 'Gagal menambahkan diagram alur.'
  } finally {
    isSubmittingFlow.value = false
  }
}

// Screen Modal
const isAddScreenModalOpen = ref(false)
const selectedFeatureForScreen = ref<any>(null)
const isSubmittingScreen = ref(false)
const screenModalError = ref('')
const screenForm = reactive({
  screen_name: '',
  description: '',
  file: null as File | null,
})

const openAddScreenModal = (feature: any) => {
  selectedFeatureForScreen.value = feature
  screenForm.screen_name = ''
  screenForm.description = ''
  screenForm.file = null
  screenModalError.value = ''
  screenValidation.clearErrors()
  isAddScreenModalOpen.value = true
}

const handleScreenFileChange = (e: Event) => {
  screenValidation.clearFieldError('file')
  const target = e.target as HTMLInputElement
  if (target.files && target.files[0]) {
    const file = target.files[0]
    screenForm.file = file
    if (!screenForm.screen_name) {
      screenForm.screen_name = file.name.replace(/\.[^/.]+$/, '')
      screenValidation.clearFieldError('screen_name')
    }
    const fileErr = validateFile(file, {
      required: false,
      allowedTypes: ['image/jpeg', 'image/png', 'image/webp'],
      maxSizeMb: MAX_IMAGE_SIZE_MB,
      label: 'Mockup layar',
    })
    if (fileErr) screenValidation.setFieldError('file', fileErr)
  }
}

const handleSubmitScreen = async () => {
  screenModalError.value = ''
  screenValidation.clearErrors()

  const nameErr = validateMinMax(screenForm.screen_name, 'Nama tampilan layar', 2, 150, true)
  if (nameErr) screenValidation.setFieldError('screen_name', nameErr)

  const fileErr = validateFile(screenForm.file, {
    required: false,
    allowedTypes: ['image/jpeg', 'image/png', 'image/webp'],
    maxSizeMb: MAX_IMAGE_SIZE_MB,
    label: 'Mockup layar',
  })
  if (fileErr) screenValidation.setFieldError('file', fileErr)

  if (screenValidation.hasErrors.value) {
    return
  }
  if (!selectedFeatureForScreen.value || !selectedVersionId.value) return

  isSubmittingScreen.value = true
  try {
    const formData = new FormData()
    formData.append('screen_name', screenForm.screen_name.trim())
    if (screenForm.description?.trim()) formData.append('description', screenForm.description.trim())
    if (screenForm.file) formData.append('image', screenForm.file)

    const vId = selectedVersionId.value
    await fetchApi(`/applications/${appId.value}/versions/${vId}/features/${selectedFeatureForScreen.value.id}/screens`, {
      method: 'POST',
      body: formData,
    })
    successMessage.value = `Mockup layar "${screenForm.screen_name}" berhasil ditambahkan.`
    isAddScreenModalOpen.value = false
    await loadSections()
  } catch (err: any) {
    screenModalError.value = screenValidation.applyServerValidationErrors(err) || 'Gagal menambahkan mockup layar.'
  } finally {
    isSubmittingScreen.value = false
  }
}

// -------------------------------------------------------------------
// REVIEW & VERSIONING ACTIONS
// -------------------------------------------------------------------
const handleConfirmSubmitForReview = async () => {
  if (!currentVersion.value || !isAllSectionsComplete.value) return

  isSubmitting.value = true
  errorMessage.value = ''
  submitModalError.value = ''
  successMessage.value = ''
  try {
    const res = await fetchApi<any>(
      `/applications/${appId.value}/versions/${currentVersion.value.id}/submit`,
      { method: 'POST' }
    )
    isSubmitModalOpen.value = false
    successMessage.value = res.message || 'Versi berhasil diajukan untuk review.'
    await loadApp()
  } catch (err: any) {
    submitModalError.value = err.message || 'Gagal mengajukan review versi.'
    errorMessage.value = submitModalError.value
  } finally {
    isSubmitting.value = false
  }
}

const handleAddVersion = async () => {
  const versionTrimmed = newVersionNumber.value.trim()
  const noteTrimmed = newChangeNote.value.trim()
  cloneModalError.value = ''
  cloneValidation.clearErrors()

  const verErr = validateSemVer(newVersionNumber.value, true)
  if (verErr) cloneValidation.setFieldError('version_number', verErr)

  const noteErr = validateMinMax(newChangeNote.value, 'Catatan perubahan', 5, undefined, true)
  if (noteErr) cloneValidation.setFieldError('change_note', noteErr)

  if (cloneValidation.hasErrors.value) {
    return
  }

  isCloning.value = true
  errorMessage.value = ''
  successMessage.value = ''
  try {
    const res = await fetchApi<any>(`/applications/${appId.value}/versions`, {
      method: 'POST',
      body: {
        version_number: versionTrimmed,
        change_note: noteTrimmed,
      },
    })
    successMessage.value = res.message || 'Versi baru berhasil dibuat melalui deep-cloning.'
    showCloneModal.value = false
    cloneModalError.value = ''
    selectedVersionId.value = res.data?.id
    await loadApp()
  } catch (err: any) {
    cloneModalError.value = cloneValidation.applyServerValidationErrors(err) || 'Gagal membuat versi baru.'
  } finally {
    isCloning.value = false
  }
}


// -------------------------------------------------------------------
// APPLICATION MEMBERS MANAGEMENT (user_applications)
// -------------------------------------------------------------------
const memberSearchQuery = ref('')
const isAddAppMemberOpen = ref(false)
const isSubmittingMembers = ref(false)
const addMemberError = ref('')
const userSearchQuery = ref('')
const selectedUserIds = ref<string[]>([])

// Remove Member State
const showRemoveMemberModal = ref(false)
const memberToRemove = ref<any>(null)
const isRemovingMember = ref(false)
const removeMemberError = ref('')

// Member Detail Modal State
const showMemberDetailModal = ref(false)
const selectedMemberDetail = ref<any>(null)

// Computed: Permission to manage members
const canManageMembers = computed(() => {
  if (isSuperAdmin.value) return true
  if (hasPermission('APPLICATION_ASSIGN_USER')) return true
  if (app.value?.pic?.id && user.value?.id && app.value.pic.id === user.value.id) return true
  return Boolean(app.value?.user_access?.can_manage_members)
})

// Filtered members in Application Detail tab
const filteredMembers = computed(() => {
  const members = app.value?.members || []
  const q = memberSearchQuery.value.trim().toLowerCase()
  if (!q) return members
  return members.filter((m: any) => {
    return (
      (m.name || '').toLowerCase().includes(q) ||
      (m.email || '').toLowerCase().includes(q) ||
      (m.job_title || '').toLowerCase().includes(q) ||
      (m.role_name || '').toLowerCase().includes(q) ||
      (m.role_code || '').toLowerCase().includes(q)
    )
  })
})

// Current member user IDs set to prevent duplicate assignment
const currentMemberUserIds = computed(() => {
  return new Set((app.value?.members || []).map((m: any) => m.user_id))
})

// Available users to add (active users not yet in app.members)
const availableUsers = computed(() => {
  const list = userOptions.value.filter((u: any) => !currentMemberUserIds.value.has(u.id))
  const q = userSearchQuery.value.trim().toLowerCase()
  if (!q) return list
  return list.filter((u: any) => {
    return (
      (u.name || '').toLowerCase().includes(q) ||
      (u.email || '').toLowerCase().includes(q) ||
      (u.job_title || '').toLowerCase().includes(q) ||
      (u.role_name || '').toLowerCase().includes(q) ||
      (u.division || '').toLowerCase().includes(q)
    )
  })
})

const openAddAppMemberModal = async () => {
  await loadUserOptions()
  selectedUserIds.value = []
  userSearchQuery.value = ''
  addMemberError.value = ''
  isAddAppMemberOpen.value = true
}

const toggleUserSelection = (userId: string) => {
  const idx = selectedUserIds.value.indexOf(userId)
  if (idx > -1) {
    selectedUserIds.value.splice(idx, 1)
  } else {
    selectedUserIds.value.push(userId)
  }
}

const selectAllAvailableUsers = () => {
  selectedUserIds.value = availableUsers.value.map((u: any) => u.id)
}

const clearSelectedUsers = () => {
  selectedUserIds.value = []
}

const handleAssignMembers = async () => {
  addMemberError.value = ''
  if (!selectedUserIds.value.length) {
    addMemberError.value = 'Pilih minimal satu pengguna untuk ditambahkan.'
    return
  }

  isSubmittingMembers.value = true
  try {
    await fetchApi<any>(`/applications/${appId.value}/users`, {
      method: 'POST',
      body: { user_ids: selectedUserIds.value },
    })

    const count = selectedUserIds.value.length
    successMessage.value = `${count} personil berhasil ditambahkan sebagai anggota aplikasi.`
    isAddAppMemberOpen.value = false
    selectedUserIds.value = []
    await loadApp()
  } catch (err: any) {
    addMemberError.value = err.message || 'Gagal menambahkan anggota aplikasi.'
  } finally {
    isSubmittingMembers.value = false
  }
}

const openRemoveMemberModal = (member: any) => {
  memberToRemove.value = member
  removeMemberError.value = ''
  showRemoveMemberModal.value = true
}

const handleConfirmRemoveMember = async () => {
  if (!memberToRemove.value) return
  isRemovingMember.value = true
  removeMemberError.value = ''
  try {
    await fetchApi<any>(`/applications/${appId.value}/users/${memberToRemove.value.user_id}`, {
      method: 'DELETE',
    })

    successMessage.value = `${memberToRemove.value.name} berhasil dikeluarkan dari aplikasi.`
    showRemoveMemberModal.value = false
    memberToRemove.value = null
    await loadApp()
  } catch (err: any) {
    removeMemberError.value = err.message || 'Gagal menghapus anggota aplikasi.'
  } finally {
    isRemovingMember.value = false
  }
}

const openMemberDetailModal = (member: any) => {
  selectedMemberDetail.value = member
  showMemberDetailModal.value = true
}

const handleMakePic = async (member: any) => {
  if (!confirm(`Tetapkan ${member.name} sebagai PIC Utama aplikasi ini?`)) return
  try {
    await fetchApi<any>(`/applications/${appId.value}`, {
      method: 'PUT',
      body: { pic_id: member.user_id },
    })
    successMessage.value = `${member.name} kini ditetapkan sebagai PIC Utama aplikasi.`
    await loadApp()
  } catch (err: any) {
    errorMessage.value = err.message || 'Gagal memperbarui PIC aplikasi.'
  }
}

onMounted(loadApp)
</script>

<template>
  <div class="page pb-12">
    <!-- Breadcrumb back -->
    <div class="mb-4 flex items-center justify-between">
      <NuxtLink
        :to="app?.project_id ? `/projects/${app.project_id}` : '/projects'"
        class="inline-flex items-center gap-1 text-xs font-semibold text-[#0066b3] hover:underline"
      >
        <ChevronLeft class="h-3.5 w-3.5" /> Kembali ke Proyek
      </NuxtLink>

      <button
        type="button"
        @click="activeTab = 'mindmap'"
        class="inline-flex items-center gap-1.5 rounded-lg border border-purple-200 bg-purple-50 px-2.5 py-1 text-xs font-semibold text-purple-700 hover:bg-purple-100 transition cursor-pointer"
      >
        <GitBranch class="h-3.5 w-3.5" />
        <span>Buka Mindmap Aplikasi</span>
      </button>
    </div>

    <!-- Top Slim Loading Indicator during background app refresh -->
    <div v-if="isLoadingApp && app" class="h-1 w-full bg-blue-100/70 overflow-hidden relative rounded-full mb-4">
      <div class="h-full bg-[#0066b3] rounded-full animate-indeterminate"></div>
    </div>

    <!-- Loading Skeleton (Initial Load Only) -->
    <DetailSkeleton v-if="isLoadingApp && !app" />

    <!-- Error State -->
    <div v-else-if="errorMessage && !app" class="rounded-2xl border border-red-200 bg-white p-8 text-center text-red-600">
      <p class="text-sm font-semibold">{{ errorMessage }}</p>
      <button class="button button-secondary mt-4" @click="loadApp">Muat Ulang</button>
    </div>

    <template v-else-if="app">
      <!-- APPLICATION HERO HEADER (PREMCO Character) -->
      <div class="mb-5 flex flex-col gap-5 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs lg:flex-row lg:items-center">
        <!-- Logo Icon -->
        <img
          v-if="app.image_url"
          :src="assetUrl(app.image_url)!"
          :alt="app.application_name"
          class="h-16 w-16 shrink-0 rounded-2xl object-cover border border-slate-200/80 shadow-2xs"
        />
        <div v-else class="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-blue-50 text-xl font-black text-[#0066b3] border border-blue-100 shadow-2xs">
          {{ initials(app.application_name) }}
        </div>

        <!-- Info Main -->
        <div class="min-w-0 flex-1">
          <div class="flex flex-wrap items-center gap-2 mb-1.5">
            <span class="kicker mb-0">{{ app.division || 'IT Digital' }}</span>
            <span class="text-slate-300">•</span>
            <span class="text-sm font-semibold text-slate-500">{{ app.project_name }}</span>
            <span class="text-slate-300">•</span>
            <StatusBadge :status="app.development_status" />
          </div>

          <div class="flex items-center gap-3">
            <h1 class="text-[1.75rem] font-bold text-slate-900 leading-tight max-[1200px]:text-2xl max-[640px]:text-xl">
              {{ app.application_name }}
            </h1>
            <!-- Edit & Delete App Actions -->
            <div class="flex items-center gap-1.5">
              <button
                v-if="canEditApp"
                @click="openEditAppModal"
                class="h-9 w-9 rounded-xl border border-slate-200 bg-white text-slate-500 hover:text-[#0066b3] hover:bg-slate-50 transition shadow-2xs grid place-items-center"
                title="Edit Metadata Aplikasi"
              >
                <Pencil class="w-4 h-4" />
              </button>
              <button
                v-if="canDeleteApp"
                @click="isDeleteAppModalOpen = true"
                class="h-9 w-9 rounded-xl border border-red-200 bg-white text-slate-400 hover:text-red-600 hover:bg-red-50 transition cursor-pointer shadow-2xs grid place-items-center"
                title="Hapus Aplikasi"
              >
                <Trash2 class="w-4 h-4" />
              </button>
            </div>
          </div>

          <p class="mt-1 text-[0.95rem] text-slate-500 max-[640px]:text-sm leading-normal">
            {{ app.description || 'Belum ada deskripsi aplikasi.' }}
          </p>

          <div class="mt-3 flex flex-wrap items-center gap-4 text-sm text-slate-600">
            <span><strong>PIC:</strong> {{ app.pic?.name || 'Belum ditentukan' }}</span>
            <span><strong>Target Tier:</strong> {{ APPROVAL_TIER_LABELS[app.approval_tier_target] || app.approval_tier_target }}</span>
            <span><strong>Tipe:</strong> {{ APPLICATION_TYPE_LABELS[app.application_type] || app.application_type }}</span>
            <button
              type="button"
              @click="openManageMembersModal"
              class="inline-flex items-center gap-1.5 px-3 py-1 rounded-[30px] bg-blue-50/80 hover:bg-blue-100 text-[#0066b3] font-semibold text-xs border border-blue-200/60 transition cursor-pointer shadow-2xs"
              title="Buka Pengelolaan Anggota Aplikasi"
            >
              <Users class="w-3.5 h-3.5" />
              <span>{{ app.members?.length ?? app.members_count ?? 0 }} Anggota Aplikasi</span>
            </button>
            <button
              v-if="canEditApp && app.all_versions?.some((v: any) => v.status === 'PUBLISHED')"
              type="button"
              :disabled="isReindexingAi"
              @click="handleReindexAppAi"
              class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50/90 hover:bg-amber-100 text-amber-800 border border-amber-200/70 font-semibold transition cursor-pointer"
              title="Sinkronkan seluruh dokumentasi terpublikasi ke memori AI Assistant (RAG)"
            >
              <Sparkles class="w-3.5 h-3.5 text-amber-600" :class="{ 'animate-spin': isReindexingAi }" />
              <span>{{ isReindexingAi ? 'Sinkronisasi AI...' : 'Sinkronkan AI' }}</span>
            </button>
          </div>
        </div>

        <!-- Version Controller Box (PREMCO 2-Tier Style) -->
        <div class="flex flex-col gap-2.5 rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4 shrink-0 sm:min-w-[280px] shadow-2xs">
          <div class="flex items-center justify-between">
            <span class="text-xs font-bold uppercase tracking-wider text-slate-500">Pilih Versi</span>
            <StatusBadge v-if="currentVersion" :status="currentVersion.status" />
          </div>

          <select
            v-model="selectedVersionId"
            class="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm font-semibold text-slate-800 shadow-2xs outline-none focus:border-[#0066b3]"
          >
            <option
              v-for="v in app.all_versions"
              :key="v.id"
              :value="v.id"
            >
              v{{ v.version_number }} ({{ v.status }}){{ v.is_active ? ' • [Aktif]' : '' }}
            </option>
          </select>

          <!-- Submit Review Button -->
          <button
            v-if="canSubmit"
            :disabled="isSubmitting"
            @click="submitModalError = ''; isSubmitModalOpen = true"
            class="button button-primary w-full h-10 text-xs font-semibold shadow-2xs cursor-pointer"
          >
            <Send class="h-3.5 w-3.5" :class="{ 'animate-pulse': isSubmitting }" />
            <span>{{ isSubmitting ? 'Mengajukan...' : 'Submit for Review' }}</span>
          </button>

          <!-- Add New Version (Deep Clone) Button -->
          <button
            v-if="canCreateNewVersion"
            @click="cloneModalError = ''; showCloneModal = true"
            class="button button-secondary w-full h-10 text-xs font-semibold shadow-2xs"
          >
            <PlusCircle class="h-3.5 w-3.5 text-[#0066b3]" />
            <span>Add New Version</span>
          </button>

          <!-- Delete Draft Version Button -->
          <button
            v-if="canDeleteDraftVersion"
            type="button"
            :disabled="isDeletingDraft"
            @click="isDeleteDraftModalOpen = true"
            class="button button-secondary w-full text-xs text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200 cursor-pointer"
            title="Batalkan dan hapus draf versi ini"
          >
            <Trash2 class="h-3.5 w-3.5 text-red-500" />
            <span>Hapus Draf Versi</span>
          </button>
        </div>
      </div>

      <!-- VERSION STATUS NOTICE (PREMCO Character) -->
      <div
        v-if="currentVersion"
        class="mb-6 flex items-center justify-between rounded-2xl p-4 sm:p-5 border text-sm font-medium shadow-2xs"
        :class="{
          'bg-slate-50 border-slate-200 text-slate-700': currentVersion.status === 'DRAFT',
          'bg-amber-50 border-amber-200 text-amber-800': currentVersion.status === 'IN_REVIEW',
          'bg-emerald-50 border-emerald-200 text-emerald-800': currentVersion.status === 'PUBLISHED',
          'bg-red-50 border-red-200 text-red-800': currentVersion.status === 'REJECTED',
        }"
      >
        <div class="flex items-center gap-3.5">
          <div class="p-2.5 rounded-xl bg-white shadow-2xs border border-slate-200/60 shrink-0">
            <ShieldCheck v-if="currentVersion.status === 'PUBLISHED'" class="h-5 w-5 text-emerald-600" />
            <Clock v-else-if="currentVersion.status === 'IN_REVIEW'" class="h-5 w-5 text-amber-600" />
            <AlertCircle v-else-if="currentVersion.status === 'REJECTED'" class="h-5 w-5 text-red-600" />
            <FileEdit v-else class="h-5 w-5 text-[#0066b3]" />
          </div>
          <div>
            <p class="font-bold text-slate-900 text-sm">
              Versi {{ currentVersion.version_number }} — {{ currentVersion.status }}
            </p>
            <p class="mt-0.5 opacity-90 text-xs">
              <template v-if="currentVersion.status === 'PUBLISHED'">
                Versi resmi aktif terpublikasi dan berstatus permanen (Immutable).
              </template>
              <template v-else-if="currentVersion.status === 'IN_REVIEW'">
                Sedang dalam proses review persetujuan bertingkat. Seluruh konten terkunci dalam mode baca.
              </template>
              <template v-else-if="currentVersion.status === 'REJECTED'">
                Pengajuan ditolak. Silakan periksa catatan revisi dan lakukan submit ulang setelah diperbarui.
              </template>
              <template v-else>
                Tahap penyusunan draf. Konten dapat diedit oleh PIC dan pengembang sebelum diajukan.
              </template>
            </p>
          </div>
        </div>

        <span class="font-mono text-xs opacity-75">
          Dibuat {{ formatDate(currentVersion.created_at) }}
        </span>
      </div>

      <!-- REJECTION FEEDBACK ALERT BANNER (If rejected, show reason and reviewer) -->
      <div
        v-if="currentVersion.status === 'REJECTED'"
        class="mb-6 rounded-2xl border border-red-200 bg-red-50/80 p-5 shadow-2xs animate-in fade-in"
      >
        <div class="flex items-start gap-3">
          <XCircle class="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <div class="flex-1 min-w-0">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <h3 class="text-sm font-bold text-red-800">
                Pengajuan Versi v{{ currentVersion.version_number }} Ditolak pada Tahap {{ APPROVAL_TIER_LABELS[latestRejectionLog?.tier_level] || latestRejectionLog?.tier_level || 'Review' }}
              </h3>
              <span v-if="latestRejectionLog?.action_at" class="text-xs text-red-500 font-mono">
                {{ formatDate(latestRejectionLog.action_at, true) }}
              </span>
            </div>

            <div class="mt-2 p-3.5 rounded-xl bg-white/90 border border-red-100 text-xs text-red-950 font-medium">
              <span class="block text-xs text-red-500 uppercase font-bold tracking-wider mb-0.5">Catatan Revisi dari Peninjau:</span>
              <p class="leading-relaxed whitespace-pre-line">{{ latestRejectionLog?.comments || 'Catatan revisi tidak disertakan.' }}</p>
            </div>

            <div class="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
              <span v-if="latestRejectionLog?.approver">
                Ditinjau oleh: <strong>{{ latestRejectionLog.approver.name }}</strong> ({{ latestRejectionLog.approver.job_title || 'Reviewer' }})
              </span>
              <span class="text-xs text-red-600 font-semibold">
                Silakan ubah atau lengkapi seksi dokumentasi di bawah, lalu klik <strong>Submit for Review</strong>.
              </span>
            </div>
          </div>
        </div>
      </div>

      <!-- ACTIONABLE IN-PLACE APPROVAL BANNER (For authorized approver on current tier) -->
      <div
        v-if="currentVersion.status === 'IN_REVIEW' && pendingApprovalItem && canUserActOnAppItem(pendingApprovalItem)"
        class="mb-6 rounded-2xl border border-blue-200 bg-blue-50/80 p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-in fade-in"
      >
        <div class="flex items-center gap-3.5">
          <div class="grid h-12 w-12 place-items-center rounded-xl bg-[#0066b3] text-white shrink-0 shadow-2xs">
            <ClipboardCheck class="w-6 h-6" />
          </div>
          <div>
            <div class="flex items-center gap-2 mb-0.5">
              <span class="rounded-[30px] border border-blue-200 bg-blue-100 px-3 py-0.5 text-xs font-bold text-[#0066b3]">
                Giliran Persetujuan Anda
              </span>
              <span class="text-sm font-bold text-slate-800">
                Tahap: {{ APPROVAL_TIER_LABELS[pendingApprovalItem.approval_progress?.current_pending_tier] || pendingApprovalItem.approval_progress?.current_pending_tier }}
              </span>
            </div>
            <p class="text-xs text-slate-600">
              Anda memiliki wewenang pada tahap ini. Silakan periksa 10 seksi dokumentasi di bawah sebelum mengambil tindakan.
            </p>
          </div>
        </div>

        <div class="flex items-center gap-2 shrink-0 w-full sm:w-auto">
          <button
            @click="openApproveAction"
            class="button flex-1 sm:flex-none h-10 px-4 rounded-xl text-xs font-semibold !bg-emerald-600 hover:!bg-emerald-700 !text-white shadow-2xs"
          >
            <CheckCircle2 class="w-4 h-4" />
            <span>Setujui (Approve)</span>
          </button>
          <button
            @click="openRejectAction"
            class="button button-danger flex-1 sm:flex-none h-10 px-4 rounded-xl text-xs font-semibold shadow-2xs"
          >
            <XCircle class="w-4 h-4" />
            <span>Tolak (Reject)</span>
          </button>
        </div>
      </div>

      <!-- INFORMATIVE READ-ONLY BANNER (When waiting for another tier) -->
      <div
        v-else-if="currentVersion.status === 'IN_REVIEW' && pendingApprovalItem"
        class="mb-6 rounded-2xl border border-amber-200 bg-amber-50/80 p-4 shadow-xs flex items-center justify-between gap-4 animate-in fade-in"
      >
        <div class="flex items-center gap-3">
          <div class="grid h-10 w-10 place-items-center rounded-xl bg-amber-100 text-amber-700 shrink-0">
            <Clock class="w-5 h-5" />
          </div>
          <div>
            <div class="text-xs font-bold text-amber-900 mb-0.5">
              Dokumen Sedang Ditinjau (In Review)
            </div>
            <div class="text-xs text-amber-800">
              Menunggu persetujuan pada tahap <strong>{{ APPROVAL_TIER_LABELS[pendingApprovalItem.approval_progress?.current_pending_tier] || pendingApprovalItem.approval_progress?.current_pending_tier }}</strong>. Anda tidak memiliki kewenangan persetujuan pada tahap ini.
            </div>
          </div>
        </div>
      </div>

      <!-- ============================================================= -->
      <!-- SECTION: ANGGOTA APLIKASI (PREMCO Character) -->
      <!-- ============================================================= -->
      <div class="mb-6 rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-2xs">
        <!-- Header -->
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div class="flex items-start sm:items-center gap-3">
            <div class="w-11 h-11 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-[#0066b3] shrink-0 shadow-2xs">
              <Users class="w-5 h-5" />
            </div>
            <div>
              <div class="flex items-center gap-2">
                <h3 class="text-base font-bold text-slate-900">Anggota Aplikasi</h3>
                <span class="rounded-[30px] bg-blue-50 px-3 py-1 text-xs font-semibold text-[#0066b3] border border-blue-100">
                  {{ app.members?.length ?? app.members_count ?? 0 }} Personel
                </span>
              </div>
              <p class="text-xs text-slate-500 mt-0.5">
                Personel yang memiliki akses dan tanggung jawab pada aplikasi ini.
              </p>
            </div>
          </div>

          <!-- Actions: Kelola Anggota / Tambah -->
          <div class="flex items-center gap-2 shrink-0">
            <button
              v-if="canManageMembers"
              type="button"
              @click="openAddAppMemberModal"
              class="button button-secondary text-xs h-9 px-3.5 rounded-xl flex items-center gap-1.5 cursor-pointer shadow-2xs"
            >
              <UserPlus class="w-3.5 h-3.5 text-[#0066b3]" />
              <span>Tambah</span>
            </button>
            <button
              type="button"
              @click="openManageMembersModal"
              class="button button-primary text-xs h-9 px-3.5 rounded-xl flex items-center gap-1.5 cursor-pointer shadow-2xs"
            >
              <Users class="w-3.5 h-3.5" />
              <span>Kelola Anggota</span>
            </button>
          </div>
        </div>

        <!-- Body -->
        <div class="pt-4">
          <!-- Empty State if 0 members -->
          <div
            v-if="!app.members?.length"
            class="py-6 text-center text-xs text-slate-400 flex flex-col items-center justify-center gap-2"
          >
            <p>Belum ada personel pengembang yang ditugaskan pada aplikasi ini.</p>
            <button
              v-if="canManageMembers"
              type="button"
              @click="openAddAppMemberModal"
              class="button button-primary text-xs h-9 px-3.5 rounded-xl mt-1 cursor-pointer flex items-center gap-1.5 shadow-2xs"
            >
              <UserPlus class="w-3.5 h-3.5" />
              <span>Tambah Anggota Sekarang</span>
            </button>
          </div>

          <!-- Member Preview Grid & Avatar Stack -->
          <div v-else class="space-y-4">
            <!-- Summary Row: Avatar Stack + Quick Info -->
            <div class="flex flex-wrap items-center justify-between gap-3 bg-slate-50/70 p-3 rounded-xl border border-slate-100">
              <div class="flex items-center gap-3">
                <!-- Avatar Stack -->
                <div class="flex -space-x-2 overflow-hidden">
                  <div
                    v-for="m in avatarMembers"
                    :key="m.user_id"
                    class="inline-block h-8 w-8 rounded-full ring-2 ring-white text-[10px] font-bold grid place-items-center shadow-xs shrink-0"
                    :class="m.user_id === app.pic?.id ? 'bg-emerald-100 text-emerald-800 font-black' : 'bg-blue-100 text-[#0066b3]'"
                    :title="`${m.name} (${m.user_id === app.pic?.id ? 'PIC Utama' : m.job_title || 'Anggota'})`"
                  >
                    {{ initials(m.name) }}
                  </div>
                </div>

                <span class="text-xs text-slate-600 font-medium">
                  <strong class="text-slate-900">{{ app.members.length }}</strong> personel terdaftar dalam tim
                  <span v-if="app.members.length > avatarMembers.length" class="text-slate-400 font-normal">
                    (+{{ app.members.length - avatarMembers.length }} lainnya)
                  </span>
                </span>
              </div>

              <!-- Button Lihat Semua -->
              <button
                type="button"
                @click="openManageMembersModal"
                class="text-xs font-bold text-[#0066b3] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <span>Lihat Semua Anggota</span>
                <ChevronRight class="w-3.5 h-3.5" />
              </button>
            </div>

            <!-- Preview Cards Grid (Top 4 members including PIC) -->
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div
                v-for="member in previewMembers"
                :key="member.user_id"
                class="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-2xs hover:border-blue-300 transition flex flex-col justify-between gap-2.5"
              >
                <div class="flex items-start justify-between gap-2">
                  <div class="flex items-start gap-2.5 min-w-0 flex-1">
                    <div
                      class="w-9 h-9 rounded-xl grid place-items-center font-bold text-xs shrink-0"
                      :class="member.user_id === app.pic?.id ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-blue-50 text-[#0066b3] border border-blue-100'"
                    >
                      {{ initials(member.name) }}
                    </div>
                    <div class="min-w-0 flex-1">
                      <p class="font-bold text-sm text-slate-900 truncate" :title="member.name">
                        {{ member.name }}
                      </p>
                      <p class="text-xs text-slate-500 truncate" :title="member.job_title">
                        {{ member.job_title || '–' }}
                      </p>
                    </div>
                  </div>

                  <!-- Quick Remove Button (Non-PIC only) -->
                  <button
                    v-if="canManageMembers && member.user_id !== app.pic?.id"
                    type="button"
                    @click.stop="openRemoveMemberModal(member)"
                    class="p-1.5 rounded-lg text-slate-300 hover:text-red-600 hover:bg-red-50 transition cursor-pointer shrink-0"
                    title="Keluarkan personel dari aplikasi"
                  >
                    <Trash2 class="w-4 h-4" />
                  </button>
                </div>

                <div class="flex items-center justify-between gap-1 pt-2 border-t border-slate-100 text-xs">
                  <!-- Role KMS Badge -->
                  <span class="truncate rounded-[30px] border border-slate-200/80 bg-slate-50 px-2 py-0.5 font-semibold text-slate-600 text-[11px]">
                    {{ member.role_name || member.role_code }}
                  </span>

                  <!-- Status Tim Badge -->
                  <span
                    v-if="member.user_id === app.pic?.id"
                    class="inline-flex items-center gap-1 rounded-[30px] bg-emerald-50 px-2.5 py-0.5 font-bold text-emerald-700 border border-emerald-200 shrink-0 text-xs"
                  >
                    <Crown class="w-3 h-3" /> PIC
                  </span>
                  <span
                    v-else
                    class="rounded-[30px] bg-blue-50 px-2.5 py-0.5 font-semibold text-[#0066b3] border border-blue-100 shrink-0 text-xs"
                  >
                    Anggota
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- 10 DOCUMENTATION SECTIONS TABS (PREMCO Character) -->
      <div class="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xs">
        <!-- Version-Level Documentation Card Header (Outside Tabs) -->
        <div
          v-if="currentVersion"
          class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-4 sm:px-6 py-3.5 sm:py-4 bg-white border-b border-slate-200/80"
        >
          <div class="min-w-0">
            <h2 class="text-sm sm:text-base font-bold text-slate-900 truncate">
              Dokumentasi Versi v{{ currentVersion.version_number }}
            </h2>
            <p class="text-xs text-slate-600 mt-0.5">
              {{
                isVersionEditable
                  ? 'Kelola 10 seksi dokumentasi, impor dari SolDes, atau susun dokumen SDD & UAT.'
                  : 'Versi terkunci dalam mode baca. Anda tetap dapat mengekspor dokumen SDD & UAT.'
              }}
            </p>
          </div>

          <div class="flex flex-wrap items-center gap-2 w-full sm:w-auto shrink-0">
            <!-- Import from SolDes (Editable Versions Only) -->
            <button
              v-if="isVersionEditable"
              type="button"
              @click="isSoldesImportModalOpen = true"
              class="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-0 sm:h-9 px-3.5 rounded-xl text-xs font-semibold border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 transition cursor-pointer shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066b3]"
              title="Unggah berkas SolDes (.docx atau .pdf) untuk mengisi 10 Section KMS secara otomatis"
            >
              <FileUp class="w-4 h-4 text-[#0066b3] shrink-0" />
              <span>Import dari SolDes</span>
            </button>

            <!-- Generate / Export SDD & UAT (All Statuses) -->
            <button
              type="button"
              @click="openAutoDocModal('sections')"
              class="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-0 sm:h-9 px-3.5 rounded-xl text-xs font-semibold border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 transition cursor-pointer shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
              :title="
                isVersionEditable
                  ? 'Susun dokumen SDD & UAT (.docx PREMCO) dari 10 Section KMS atau Source Code Repo'
                  : 'Unduh dokumen SDD & UAT (.docx PREMCO) dari snapshot versi ini tanpa mengubah data'
              "
            >
              <FileOutput v-if="isVersionEditable" class="w-4 h-4 shrink-0" />
              <FileDown v-else class="w-4 h-4 shrink-0" />
              <span>{{ isVersionEditable ? 'Generate SDD / UAT' : 'Export SDD / UAT' }}</span>
            </button>
          </div>
        </div>

        <!-- Horizontal Tabs Nav (Elevated Folder-Tab UX) -->
        <div
          role="tablist"
          aria-label="Seksi Dokumentasi Aplikasi"
          class="flex items-end gap-1.5 border-b border-slate-200/90 bg-slate-100/85 overflow-x-auto scrollbar-none px-3 pt-3"
        >
          <button
            v-for="t in tabs"
            :key="t.id"
            type="button"
            role="tab"
            :aria-selected="activeTab === t.id"
            @click="activeTab = t.id"
            class="relative px-4 text-sm whitespace-nowrap rounded-t-xl transition-all duration-200 ease-out cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0066b3] motion-reduce:transition-none"
            :class="activeTab === t.id
              ? 'z-10 pt-3.5 pb-3 bg-white text-[#0066b3] font-bold border border-slate-200/90 border-b-0 shadow-[0_-6px_16px_-4px_rgba(7,43,94,0.10)]'
              : 'py-2 mb-1 text-slate-500 font-medium border border-transparent hover:text-slate-800 hover:bg-white/65'"
          >
            <span
              v-if="activeTab === t.id"
              class="pointer-events-none absolute inset-x-0 top-0 h-[3px] rounded-t-xl bg-[#0066b3]"
              aria-hidden="true"
            ></span>
            {{ t.label }}
          </button>
        </div>

        <!-- Section Action Toolbar (Edit Section Content / Add Member) -->
        <div class="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-3.5 bg-white border-b border-slate-200/80">
          <div class="flex items-center gap-2.5">
            <span class="text-sm font-bold text-slate-800">
              {{ activeTab === 'mindmap' ? 'Virtual Mindmap Arsitektur' : (activeTab === 'verify' ? 'Audit & Verifikasi Integritas Kriptografi' : tabs.find(t => t.id === activeTab)?.label) }}
            </span>
            <span v-if="activeTab === 'verify'" class="px-2.5 py-0.5 rounded-[30px] text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
              <ShieldCheck class="w-3.5 h-3.5 text-emerald-600" /> Kriptografi & Sidik Jari File
            </span>
            <span v-else-if="activeTab === 'mindmap'" class="px-2.5 py-0.5 rounded-[30px] text-xs font-semibold bg-purple-50 text-purple-700 border border-purple-200 flex items-center gap-1">
              <Sparkles class="w-3.5 h-3.5 text-purple-600" /> Agregasi Real-Time (4 Cabang)
            </span>
          </div>

          <!-- Section Action Buttons -->
          <div class="flex items-center gap-2 flex-wrap">
            <!-- Sync Team from Project Leaders & App Members (Section 9 Team) -->
            <button
              v-if="isVersionEditable && activeTab === 'team'"
              type="button"
              :disabled="isSyncingTeamFromProject"
              @click="handleSyncTeamFromProjectAndMembers"
              class="button button-secondary text-xs h-9 px-3.5 rounded-xl flex items-center gap-1.5 cursor-pointer shadow-2xs"
              title="Tarik otomatis VP, Manager, Team Leader, PIC, dan Anggota Aplikasi ke daftar Tim Section 9"
            >
              <RefreshCw class="w-3.5 h-3.5 text-[#0066b3]" :class="{ 'animate-spin': isSyncingTeamFromProject }" />
              <span>{{ isSyncingTeamFromProject ? 'Menyinkronkan...' : 'Sinkronkan Pejabat & Tim' }}</span>
            </button>

            <button
              v-if="isVersionEditable && activeTab !== 'mindmap' && activeTab !== 'verify' && activeTab !== 'roles'"
              @click="openSectionEditor"
              class="button button-primary text-xs h-9 px-4 rounded-xl flex items-center gap-1.5 cursor-pointer shadow-2xs"
            >
              <Pencil v-if="['about', 'information'].includes(activeTab)" class="w-3.5 h-3.5" />
              <Upload v-else-if="activeTab === 'documents'" class="w-3.5 h-3.5" />
              <Plus v-else class="w-3.5 h-3.5" />
              <span>{{ sectionButtonLabel }}</span>
            </button>
          </div>
        </div>

        <!-- Section Content Panel -->
        <div class="min-h-[380px] relative">
          <!-- VIRTUAL MINDMAP PANEL (v-show preserves mounted state for 0ms instant tab switching) -->
          <div v-show="activeTab === 'mindmap'">
            <MindmapSection
              ref="mindmapSectionRef"
              :appId="appId"
              :versionId="selectedVersionId"
              :versions="app?.all_versions || []"
              :appName="app?.application_name"
              :projectName="app?.project?.project_name"
              :divisionName="app?.project?.function?.name"
              :imageUrl="app?.image_url"
              @selectVersion="handleMindmapVersionSelect"
              @navigateToTab="handleMindmapTabSelect"
            />
          </div>

          <!-- CRYPTOGRAPHIC VERIFICATION PANEL -->
          <div v-if="canViewAudit && activeTab === 'verify'">
            <VerificationSection
              :appId="appId"
              :versionId="selectedVersionId"
              :versionNumber="currentVersion?.version_number"
              :status="currentVersion?.status"
            />
          </div>

          <!-- DOCUMENTATION SECTIONS -->
          <div v-show="activeTab !== 'mindmap' && activeTab !== 'verify'">
            <!-- Top subtle loading line indicator when reloading sections -->
            <div v-if="isLoadingSections" class="h-0.5 w-full bg-blue-100 overflow-hidden absolute top-0 left-0 z-10">
              <div class="h-full bg-[#0066b3] rounded-full animate-indeterminate"></div>
            </div>

            <!-- Initial Loading State (only if no data yet) -->
            <div v-if="isLoadingSections && !sectionsData" class="p-12 text-center text-xs text-slate-400">
              <RefreshCw class="h-6 w-6 animate-spin text-[#0066b3] mx-auto mb-2" />
              <p>Memuat seksi dokumentasi versi...</p>
            </div>

            <!-- Content Panel (Retains existing content smoothly during section refetch) -->
            <div v-else-if="sectionsData" class="transition-opacity duration-150" :class="{ 'opacity-60': isLoadingSections }">
              <div v-show="activeTab === 'about'"><AboutSection :about="sectionsData.about" :editable="isVersionEditable" @edit="openSectionEditor" /></div>
              <div v-show="activeTab === 'information'"><InformationSection :information="sectionsData.information" :editable="isVersionEditable" @edit="openSectionEditor" /></div>
              <div v-show="activeTab === 'links'"><LinksSection :links="sectionsData.links || []" :editable="isVersionEditable" @edit="(item) => openEditItemModal('links', item)" @delete="openDeleteLinkModal" /></div>
              <div v-show="activeTab === 'roles'">
                <RolesSection
                  :roles="sectionsData.roles || []"
                  :features="sectionsData.features || []"
                  :attachments="sectionsData.role_use_cases || []"
                  :uploading="isUploadingRoleUseCases"
                  :editable="isVersionEditable"
                  @add-role="openSectionEditor"
                  @edit="(item) => openEditItemModal('roles', item)"
                  @delete="openDeleteRoleModal"
                  @select-feature="activeTab = 'features'"
                  @upload-attachments="handleUploadRoleUseCases"
                  @delete-attachment="handleDeleteRoleUseCase"
                />
              </div>
              <div v-show="activeTab === 'features'"><FeaturesSection :features="sectionsData.features || []" :editable="isVersionEditable" @edit-feature="(item) => openEditItemModal('features', item)" @delete-feature="openDeleteFeatureModal" @add-flow="openAddFlowModal" @delete-flow="openDeleteFlowModal" @add-screen="openAddScreenModal" @delete-screen="openDeleteScreenModal" /></div>
              <div v-show="activeTab === 'architecture'">
                <ArchitectureSection
                  :architecture="sectionsData.architecture || []"
                  :diagrams="sectionsData.architecture_diagrams || []"
                  :uploading="isUploadingArchDiagrams"
                  :editable="isVersionEditable"
                  @add-layer="openSectionEditor"
                  @edit="(item) => openEditItemModal('architecture', item)"
                  @delete="openDeleteArchModal"
                  @upload-diagrams="handleUploadArchDiagrams"
                  @delete-diagram="handleDeleteArchDiagram"
                />
              </div>
              <div v-show="activeTab === 'tech_stacks'"><TechStacksSection :techStacks="sectionsData.tech_stacks || []" :editable="isVersionEditable" @edit="(item) => openEditItemModal('tech_stacks', item)" @delete="openDeleteTechStackModal" /></div>
              <div v-show="activeTab === 'history'"><HistorySection :history="sectionsData.history || []" :editable="isVersionEditable" @edit="(item) => openEditItemModal('history', item)" @delete="openDeleteHistoryModal" /></div>
              <div v-show="activeTab === 'team'"><TeamSection :team="sectionsData.team || []" :editable="isVersionEditable" @edit="(item) => openEditItemModal('team', item)" @delete="openDeleteTeamModal" /></div>
              <div v-show="activeTab === 'documents'">
                <DocumentsSection
                  :appId="appId"
                  :versionId="selectedVersionId"
                  :documents="sectionsData.documents || []"
                  :editable="isVersionEditable"
                  @delete="openDeleteDocumentModal"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </template>

    <!-- ============================================================= -->
    <!-- MODAL: EDIT METADATA APLIKASI (PUT /applications/:id) -->
    <!-- ============================================================= -->
    <Teleport to="body">
      <Transition name="kms-modal">
        <div
          v-if="isEditAppOpen"
          class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
          @click.self="isEditAppOpen = false"
        >
          <div class="kms-modal-panel w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl border border-slate-100 max-h-[90vh] overflow-y-auto">
          <div class="flex items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <h3 class="text-base font-bold text-slate-900">Edit Metadata Aplikasi</h3>
              <p class="text-xs text-slate-500 mt-0.5">Perbarui nama, PIC, status, dan target persetujuan.</p>
            </div>
            <button @click="isEditAppOpen = false" class="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition">
              <X class="w-4 h-4" />
            </button>
          </div>

          <div v-if="editAppError" class="mt-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
            {{ editAppError }}
          </div>

          <form novalidate @submit.prevent="handleUpdateApp" class="mt-4 space-y-4">
            <!-- Application Icon Upload (1:1 Square) -->
            <div>
              <ImageUpload
                v-model="editAppIconFile"
                :current-image-url="app?.image_url"
                type="icon"
                label="Ikon / Logo Aplikasi"
                hint="Format PNG, JPG, WebP, SVG • Rasio 1:1 • Maks. 10MB"
                @update:model-value="editAppValidation.clearFieldError('icon')"
              />
              <p v-if="editAppValidation.errors.icon" class="mt-1 text-[11px] font-medium text-red-600">
                {{ editAppValidation.errors.icon }}
              </p>
            </div>

            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">
                Nama Aplikasi <span class="text-red-500">*</span>
              </label>
              <input
                v-model="editAppForm.application_name"
                type="text"
                @input="editAppValidation.clearFieldError('application_name')"
                class="w-full h-10 px-3 rounded-xl border text-xs font-medium text-slate-800 outline-none focus:ring-2"
                :class="editAppValidation.errors.application_name ? 'border-red-400 focus:border-red-500 focus:ring-red-500/10' : 'border-slate-200 focus:border-[#0066b3] focus:ring-blue-500/10'"
              />
              <p v-if="editAppValidation.errors.application_name" class="mt-1 text-[11px] font-medium text-red-600">
                {{ editAppValidation.errors.application_name }}
              </p>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">Tipe Aplikasi <span class="text-red-500">*</span></label>
                <select
                  v-model="editAppForm.application_type"
                  @change="editAppValidation.clearFieldError('application_type')"
                  class="w-full h-10 px-3 rounded-xl border text-xs font-medium text-slate-800 outline-none focus:ring-2 bg-white"
                  :class="editAppValidation.errors.application_type ? 'border-red-400 focus:border-red-500 focus:ring-red-500/10' : 'border-slate-200 focus:border-[#0066b3] focus:ring-blue-500/10'"
                >
                  <option value="WEB_APPLICATION">Web Application</option>
                  <option value="MOBILE_APPLICATION">Mobile Application</option>
                  <option value="BACKEND_SERVICE">Backend Service / API</option>
                  <option value="INTEGRATION_SYSTEM">Integration System</option>
                </select>
                <p v-if="editAppValidation.errors.application_type" class="mt-1 text-[11px] font-medium text-red-600">
                  {{ editAppValidation.errors.application_type }}
                </p>
              </div>

              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">PIC Utama <span class="text-red-500">*</span></label>
                <select
                  v-model="editAppForm.pic_id"
                  @change="editAppValidation.clearFieldError('pic_id')"
                  class="w-full h-10 px-3 rounded-xl border text-xs font-medium text-slate-800 outline-none focus:ring-2 bg-white"
                  :class="editAppValidation.errors.pic_id ? 'border-red-400 focus:border-red-500 focus:ring-red-500/10' : 'border-slate-200 focus:border-[#0066b3] focus:ring-blue-500/10'"
                >
                  <option value="" disabled>Pilih PIC Utama</option>
                  <option v-for="u in userOptions" :key="u.id" :value="u.id">{{ u.name }} ({{ u.email }})</option>
                </select>
                <p v-if="editAppValidation.errors.pic_id" class="mt-1 text-[11px] font-medium text-red-600">
                  {{ editAppValidation.errors.pic_id }}
                </p>
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">Target Approval Tier <span class="text-red-500">*</span></label>
                <select
                  v-model="editAppForm.approval_tier_target"
                  @change="editAppValidation.clearFieldError('approval_tier_target')"
                  class="w-full h-10 px-3 rounded-xl border text-xs font-medium text-slate-800 outline-none focus:ring-2 bg-white"
                  :class="editAppValidation.errors.approval_tier_target ? 'border-red-400 focus:border-red-500 focus:ring-red-500/10' : 'border-slate-200 focus:border-[#0066b3] focus:ring-blue-500/10'"
                >
                  <option value="PIC">PIC</option>
                  <option value="TEAM_LEADER">Team Leader</option>
                  <option value="MANAGER">Manager</option>
                  <option value="VP">Vice President (VP)</option>
                </select>
                <p v-if="editAppValidation.errors.approval_tier_target" class="mt-1 text-[11px] font-medium text-red-600">
                  {{ editAppValidation.errors.approval_tier_target }}
                </p>
              </div>

              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">Status Pengembangan <span class="text-red-500">*</span></label>
                <select
                  v-model="editAppForm.development_status"
                  @change="editAppValidation.clearFieldError('development_status')"
                  class="w-full h-10 px-3 rounded-xl border text-xs font-medium text-slate-800 outline-none focus:ring-2 bg-white"
                  :class="editAppValidation.errors.development_status ? 'border-red-400 focus:border-red-500 focus:ring-red-500/10' : 'border-slate-200 focus:border-[#0066b3] focus:ring-blue-500/10'"
                >
                  <option value="DEVELOPMENT">DEVELOPMENT</option>
                  <option value="PRODUCTION">PRODUCTION</option>
                  <option value="MAINTENANCE">MAINTENANCE</option>
                  <option value="DEPRECATED">DEPRECATED</option>
                </select>
                <p v-if="editAppValidation.errors.development_status" class="mt-1 text-[11px] font-medium text-red-600">
                  {{ editAppValidation.errors.development_status }}
                </p>
              </div>
            </div>

            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Deskripsi Singkat</label>
              <textarea
                v-model="editAppForm.description"
                rows="3"
                class="w-full p-3 rounded-xl border border-slate-200 text-xs font-medium text-slate-800 outline-none focus:border-[#0066b3]"
              ></textarea>
            </div>

            <div class="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
              <button type="button" @click="isEditAppOpen = false" class="button button-secondary text-xs">Batal</button>
              <button type="submit" :disabled="isSubmittingEditApp" class="button button-primary text-xs flex items-center gap-2">
                <Loader2 v-if="isSubmittingEditApp" class="w-3.5 h-3.5 animate-spin" />
                <span>{{ isSubmittingEditApp ? 'Menyimpan...' : 'Simpan Perubahan' }}</span>
              </button>
            </div>
          </form>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- ============================================================= -->
    <!-- MODAL: SECTION CONTENT EDITOR -->
    <!-- ============================================================= -->
    <Teleport to="body">
      <Transition name="kms-modal">
        <div
          v-if="isEditSectionOpen"
          class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
          @click.self="closeSectionEditorModal"
        >
          <div class="kms-modal-panel w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl border border-slate-100 max-h-[90vh] overflow-y-auto">
          <div class="flex items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <h3 class="text-base font-bold text-slate-900">
                {{ sectionModalTitle }}
              </h3>
              <p class="text-xs text-slate-500 mt-0.5">Simpan perubahan langsung ke dalam draf versi ini.</p>
            </div>
            <button @click="closeSectionEditorModal" class="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer">
              <X class="w-4 h-4" />
            </button>
          </div>

          <div v-if="sectionEditError" class="mt-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
            {{ sectionEditError }}
          </div>

          <form novalidate @submit.prevent="handleSaveSection" class="mt-4 space-y-4">
            <!-- SECTION 1: ABOUT FORM -->
            <template v-if="activeTab === 'about'">
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">Ringkasan Sistem (Overview) *</label>
                <textarea
                  v-model="aboutForm.overview"
                  rows="4"
                  placeholder="Jelaskan gambaran umum sistem..."
                  @input="sectionValidation.clearFieldError('overview')"
                  class="w-full p-3 rounded-xl border text-xs outline-none focus:ring-2"
                  :class="sectionValidation.errors.overview ? 'border-red-400 focus:border-red-500 focus:ring-red-500/10' : 'border-slate-200 focus:border-[#0066b3] focus:ring-blue-500/10'"
                ></textarea>
                <p v-if="sectionValidation.errors.overview" class="mt-1 text-[11px] font-medium text-red-600">
                  {{ sectionValidation.errors.overview }}
                </p>
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">Tujuan Aplikasi (Objective) *</label>
                <textarea
                  v-model="aboutForm.objective"
                  rows="3"
                  placeholder="Jelaskan tujuan bisnis aplikasi..."
                  @input="sectionValidation.clearFieldError('objective')"
                  class="w-full p-3 rounded-xl border text-xs outline-none focus:ring-2"
                  :class="sectionValidation.errors.objective ? 'border-red-400 focus:border-red-500 focus:ring-red-500/10' : 'border-slate-200 focus:border-[#0066b3] focus:ring-blue-500/10'"
                ></textarea>
                <p v-if="sectionValidation.errors.objective" class="mt-1 text-[11px] font-medium text-red-600">
                  {{ sectionValidation.errors.objective }}
                </p>
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">Target Pengguna (Target User) *</label>
                <textarea
                  v-model="aboutForm.target_user"
                  rows="2"
                  placeholder="Contoh: Seluruh pekerja divisi IT, Auditor..."
                  @input="sectionValidation.clearFieldError('target_user')"
                  class="w-full p-3 rounded-xl border text-xs outline-none focus:ring-2"
                  :class="sectionValidation.errors.target_user ? 'border-red-400 focus:border-red-500 focus:ring-red-500/10' : 'border-slate-200 focus:border-[#0066b3] focus:ring-blue-500/10'"
                ></textarea>
                <p v-if="sectionValidation.errors.target_user" class="mt-1 text-[11px] font-medium text-red-600">
                  {{ sectionValidation.errors.target_user }}
                </p>
              </div>
            </template>

            <!-- SECTION 2: INFORMATION FORM -->
            <template v-else-if="activeTab === 'information'">
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label class="block text-xs font-bold text-slate-700 mb-1">Status Operasional</label>
                  <select
                    v-model="infoForm.status"
                    @change="sectionValidation.clearFieldError('status')"
                    class="w-full h-10 px-3 rounded-xl border text-xs bg-white outline-none focus:ring-2 border-slate-200 focus:border-[#0066b3]"
                  >
                    <option value="ACTIVE">ACTIVE</option>
                    <option value="INACTIVE">INACTIVE</option>
                    <option value="SUNSET">SUNSET</option>
                  </select>
                </div>
                <div>
                  <label class="block text-xs font-bold text-slate-700 mb-1">Tipe Sistem (Dev System Type)</label>
                  <select
                    v-model="infoForm.dev_system_type"
                    class="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs bg-white outline-none focus:border-[#0066b3]"
                  >
                    <option value="NON ERP">NON ERP</option>
                    <option value="ERP">ERP</option>
                  </select>
                </div>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label class="block text-xs font-bold text-slate-700 mb-1">Tahun / Tanggal Awal Pengembangan</label>
                  <input
                    v-model="infoForm.first_developed"
                    type="text"
                    placeholder="Contoh: 2026 atau 2026-01-01"
                    @input="sectionValidation.clearFieldError('first_developed')"
                    class="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs outline-none focus:border-[#0066b3]"
                  />
                  <p v-if="sectionValidation.errors.first_developed" class="mt-1 text-[11px] font-medium text-red-600">
                    {{ sectionValidation.errors.first_developed }}
                  </p>
                </div>
                <div>
                  <label class="block text-xs font-bold text-slate-700 mb-1">Estimasi Total Pengguna (Projected User)</label>
                  <input
                    v-model="infoForm.total_users"
                    type="text"
                    placeholder="Contoh: 1,500+ Pekerja"
                    class="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs outline-none focus:border-[#0066b3]"
                  />
                </div>
              </div>

              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">Pengembang / Profil Kolaborasi</label>
                <input
                  v-model="infoForm.developer"
                  type="text"
                  placeholder="Contoh: Internal IT Digital Pertamina"
                  class="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs outline-none focus:border-[#0066b3]"
                />
              </div>

              <!-- PREMCO Document Identity & Codification -->
              <div class="pt-3 border-t border-slate-100 space-y-3">
                <p class="text-xs font-bold uppercase tracking-wider text-[#0066b3]">
                  Identitas &amp; Kodifikasi Sampul PREMCO (Opsional)
                </p>
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label class="block text-xs font-semibold text-slate-700 mb-1">No. Solution Design</label>
                    <input
                      v-model="infoForm.solution_design_no"
                      type="text"
                      placeholder="SD-2026-014"
                      class="w-full h-9 px-3 rounded-xl border border-slate-200 text-xs outline-none focus:border-[#0066b3]"
                    />
                  </div>
                  <div>
                    <label class="block text-xs font-semibold text-slate-700 mb-1">Nomor RFC</label>
                    <input
                      v-model="infoForm.rfc_number"
                      type="text"
                      placeholder="RFC-2026-088"
                      class="w-full h-9 px-3 rounded-xl border border-slate-200 text-xs outline-none focus:border-[#0066b3]"
                    />
                  </div>
                  <div>
                    <label class="block text-xs font-semibold text-slate-700 mb-1">No. Work Order (UAT)</label>
                    <input
                      v-model="infoForm.work_order_number"
                      type="text"
                      placeholder="WO-2026-451"
                      class="w-full h-9 px-3 rounded-xl border border-slate-200 text-xs outline-none focus:border-[#0066b3]"
                    />
                  </div>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label class="block text-xs font-semibold text-slate-700 mb-1">No. Business Relationship</label>
                    <input
                      v-model="infoForm.business_relationship_no"
                      type="text"
                      placeholder="No. Kodifikasi BR"
                      class="w-full h-9 px-3 rounded-xl border border-slate-200 text-xs outline-none focus:border-[#0066b3]"
                    />
                  </div>
                  <div>
                    <label class="block text-xs font-semibold text-slate-700 mb-1">No. Business IT Solution</label>
                    <input
                      v-model="infoForm.business_it_solution_no"
                      type="text"
                      placeholder="No. Kodifikasi BITS"
                      class="w-full h-9 px-3 rounded-xl border border-slate-200 text-xs outline-none focus:border-[#0066b3]"
                    />
                  </div>
                  <div>
                    <label class="block text-xs font-semibold text-slate-700 mb-1">Proses Value Chain</label>
                    <input
                      v-model="infoForm.value_chain"
                      type="text"
                      placeholder="Kategori Value Chain"
                      class="w-full h-9 px-3 rounded-xl border border-slate-200 text-xs outline-none focus:border-[#0066b3]"
                    />
                  </div>
                  <div>
                    <label class="block text-xs font-semibold text-slate-700 mb-1">Application Landscape</label>
                    <input
                      v-model="infoForm.application_landscape"
                      type="text"
                      placeholder="Kategori Landscape Aplikasi"
                      class="w-full h-9 px-3 rounded-xl border border-slate-200 text-xs outline-none focus:border-[#0066b3]"
                    />
                  </div>
                </div>
              </div>

              <!-- PREMCO Demographics -->
              <div class="pt-3 border-t border-slate-100 space-y-3">
                <p class="text-xs font-bold uppercase tracking-wider text-[#0066b3]">
                  Demografi Aplikasi PREMCO (Opsional)
                </p>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label class="block text-xs font-semibold text-slate-700 mb-1">Business Requestor</label>
                    <input
                      v-model="infoForm.business_requestor"
                      type="text"
                      placeholder="Divisi Peminta"
                      class="w-full h-9 px-3 rounded-xl border border-slate-200 text-xs outline-none focus:border-[#0066b3]"
                    />
                  </div>
                  <div>
                    <label class="block text-xs font-semibold text-slate-700 mb-1">Business User</label>
                    <input
                      v-model="infoForm.business_user"
                      type="text"
                      placeholder="Pengguna Bisnis"
                      class="w-full h-9 px-3 rounded-xl border border-slate-200 text-xs outline-none focus:border-[#0066b3]"
                    />
                  </div>
                  <div>
                    <label class="block text-xs font-semibold text-slate-700 mb-1">Value (Rp)</label>
                    <input
                      v-model="infoForm.value_rp"
                      type="text"
                      placeholder="Contoh: Rp 450.000.000"
                      class="w-full h-9 px-3 rounded-xl border border-slate-200 text-xs outline-none focus:border-[#0066b3]"
                    />
                  </div>
                  <div>
                    <label class="block text-xs font-semibold text-slate-700 mb-1">Coverage Area</label>
                    <input
                      v-model="infoForm.coverage_area"
                      type="text"
                      placeholder="Contoh: Nasional / Kantor Pusat"
                      class="w-full h-9 px-3 rounded-xl border border-slate-200 text-xs outline-none focus:border-[#0066b3]"
                    />
                  </div>
                </div>
              </div>

              <!-- How to Access & Security Checklist -->
              <div class="pt-3 border-t border-slate-100 space-y-3">
                <p class="text-xs font-bold uppercase tracking-wider text-[#0066b3]">
                  How to Access &amp; Checklist Keamanan (Opsional)
                </p>
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div>
                    <label class="block text-xs font-semibold text-slate-700 mb-1">Akses Internal</label>
                    <select
                      v-model="infoForm.access_internal"
                      class="w-full h-9 px-3 rounded-xl border border-slate-200 text-xs bg-white outline-none focus:border-[#0066b3]"
                    >
                      <option value="YES">YES</option>
                      <option value="NO">NO</option>
                    </select>
                  </div>
                  <div class="sm:col-span-2">
                    <label class="block text-xs font-semibold text-slate-700 mb-1">Keterangan Akses Internal</label>
                    <input
                      v-model="infoForm.access_internal_remark"
                      type="text"
                      placeholder="Dapat diakses jaringan internal Pertamina"
                      class="w-full h-9 px-3 rounded-xl border border-slate-200 text-xs outline-none focus:border-[#0066b3]"
                    />
                  </div>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div>
                    <label class="block text-xs font-semibold text-slate-700 mb-1">Published to Internet</label>
                    <select
                      v-model="infoForm.access_published_internet"
                      class="w-full h-9 px-3 rounded-xl border border-slate-200 text-xs bg-white outline-none focus:border-[#0066b3]"
                    >
                      <option value="NO">NO</option>
                      <option value="YES">YES</option>
                    </select>
                  </div>
                  <div class="sm:col-span-2">
                    <label class="block text-xs font-semibold text-slate-700 mb-1">Keterangan Akses Internet</label>
                    <input
                      v-model="infoForm.access_published_internet_remark"
                      type="text"
                      placeholder="Tidak dibuka ke jaringan publik"
                      class="w-full h-9 px-3 rounded-xl border border-slate-200 text-xs outline-none focus:border-[#0066b3]"
                    />
                  </div>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div>
                    <label class="block text-xs font-semibold text-slate-700 mb-1">Penetration Test</label>
                    <input
                      v-model="infoForm.security_penetration_test"
                      type="text"
                      placeholder="Status Pentest"
                      class="w-full h-9 px-3 rounded-xl border border-slate-200 text-xs outline-none focus:border-[#0066b3]"
                    />
                  </div>
                  <div>
                    <label class="block text-xs font-semibold text-slate-700 mb-1">Secure Coding</label>
                    <input
                      v-model="infoForm.security_secure_coding"
                      type="text"
                      placeholder="OWASP ASVS / Top 10"
                      class="w-full h-9 px-3 rounded-xl border border-slate-200 text-xs outline-none focus:border-[#0066b3]"
                    />
                  </div>
                  <div>
                    <label class="block text-xs font-semibold text-slate-700 mb-1">Reverse Proxy</label>
                    <input
                      v-model="infoForm.security_reverse_proxy"
                      type="text"
                      placeholder="Nginx / WAF"
                      class="w-full h-9 px-3 rounded-xl border border-slate-200 text-xs outline-none focus:border-[#0066b3]"
                    />
                  </div>
                </div>
              </div>
            </template>

            <!-- SECTION 3: LINKS FORM -->
            <template v-else-if="activeTab === 'links'">
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">Judul Link *</label>
                <input
                  v-model="linkForm.title"
                  type="text"
                  placeholder="Contoh: Repository GitHub Backend"
                  @input="sectionValidation.clearFieldError('label')"
                  class="w-full h-10 px-3 rounded-xl border text-xs outline-none focus:ring-2"
                  :class="sectionValidation.errors.label ? 'border-red-400 focus:border-red-500 focus:ring-red-500/10' : 'border-slate-200 focus:border-[#0066b3] focus:ring-blue-500/10'"
                />
                <p v-if="sectionValidation.errors.label" class="mt-1 text-[11px] font-medium text-red-600">
                  {{ sectionValidation.errors.label }}
                </p>
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">URL Lengkap *</label>
                <input
                  v-model="linkForm.url"
                  type="url"
                  placeholder="https://github.com/..."
                  @input="sectionValidation.clearFieldError('url')"
                  class="w-full h-10 px-3 rounded-xl border text-xs outline-none focus:ring-2"
                  :class="sectionValidation.errors.url ? 'border-red-400 focus:border-red-500 focus:ring-red-500/10' : 'border-slate-200 focus:border-[#0066b3] focus:ring-blue-500/10'"
                />
                <p v-if="sectionValidation.errors.url" class="mt-1 text-[11px] font-medium text-red-600">
                  {{ sectionValidation.errors.url }}
                </p>
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">Kategori Link *</label>
                <select
                  v-model="linkForm.type"
                  @change="sectionValidation.clearFieldError('link_type')"
                  class="w-full h-10 px-3 rounded-xl border text-xs bg-white outline-none focus:ring-2"
                  :class="sectionValidation.errors.link_type ? 'border-red-400 focus:border-red-500 focus:ring-red-500/10' : 'border-slate-200 focus:border-[#0066b3] focus:ring-blue-500/10'"
                >
                  <option value="REPOSITORY">Repository Source Code</option>
                  <option value="SWAGGER">Dokumentasi API / Swagger</option>
                  <option value="STAGING">Staging Environment</option>
                  <option value="PRODUCTION">Production Environment</option>
                  <option value="FIGMA">Desain UI/UX Figma</option>
                  <option value="OTHER">Lainnya</option>
                </select>
                <p v-if="sectionValidation.errors.link_type" class="mt-1 text-[11px] font-medium text-red-600">
                  {{ sectionValidation.errors.link_type }}
                </p>
              </div>
            </template>

            <!-- SECTION 6: ARCHITECTURE FORM -->
            <template v-else-if="activeTab === 'architecture'">
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">Urutan Layer (Order) *</label>
                <input
                  v-model.number="archLayerForm.layer_order"
                  type="number"
                  min="1"
                  @input="sectionValidation.clearFieldError('layer_order')"
                  class="w-full h-10 px-3 rounded-xl border text-xs outline-none focus:ring-2"
                  :class="sectionValidation.errors.layer_order ? 'border-red-400 focus:border-red-500 focus:ring-red-500/10' : 'border-slate-200 focus:border-[#0066b3] focus:ring-blue-500/10'"
                />
                <p v-if="sectionValidation.errors.layer_order" class="mt-1 text-[11px] font-medium text-red-600">
                  {{ sectionValidation.errors.layer_order }}
                </p>
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">Nama Layer Arsitektur *</label>
                <input
                  v-model="archLayerForm.layer_name"
                  type="text"
                  placeholder="Contoh: Presentation Layer / Frontend"
                  @input="sectionValidation.clearFieldError('layer_name')"
                  class="w-full h-10 px-3 rounded-xl border text-xs outline-none focus:ring-2"
                  :class="sectionValidation.errors.layer_name ? 'border-red-400 focus:border-red-500 focus:ring-red-500/10' : 'border-slate-200 focus:border-[#0066b3] focus:ring-blue-500/10'"
                />
                <p v-if="sectionValidation.errors.layer_name" class="mt-1 text-[11px] font-medium text-red-600">
                  {{ sectionValidation.errors.layer_name }}
                </p>
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">Tipe / Kategori Layer *</label>
                <input
                  v-model="archLayerForm.layer_type"
                  type="text"
                  required
                  placeholder="Contoh: Software Component, Presentation Layer, Database, dll."
                  class="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs outline-none focus:border-[#0066b3]"
                />
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">Deskripsi Arsitektur</label>
                <textarea
                  v-model="archLayerForm.description"
                  rows="3"
                  placeholder="Jelaskan peran layer dalam arsitektur..."
                  class="w-full p-3 rounded-xl border border-slate-200 text-xs outline-none focus:border-[#0066b3]"
                ></textarea>
              </div>
            </template>

            <!-- SECTION 7: TECH STACKS FORM -->
            <template v-else-if="activeTab === 'tech_stacks'">
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">Kategori Stack *</label>
                <select
                  v-model="techStackForm.category"
                  @change="sectionValidation.clearFieldError('category')"
                  class="w-full h-10 px-3 rounded-xl border text-xs bg-white outline-none focus:ring-2"
                  :class="sectionValidation.errors.category ? 'border-red-400 focus:border-red-500 focus:ring-red-500/10' : 'border-slate-200 focus:border-[#0066b3] focus:ring-blue-500/10'"
                >
                  <option value="FRONTEND">Frontend Framework / Library</option>
                  <option value="BACKEND">Backend / Server Runtime</option>
                  <option value="DATABASE">Database / Storage</option>
                  <option value="DEVOPS">DevOps & CI/CD</option>
                  <option value="INFRASTRUCTURE">Infrastruktur & Cloud</option>
                </select>
                <p v-if="sectionValidation.errors.category" class="mt-1 text-[11px] font-medium text-red-600">
                  {{ sectionValidation.errors.category }}
                </p>
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">Nama Teknologi *</label>
                <input
                  v-model="techStackForm.stack_name"
                  type="text"
                  placeholder="Contoh: Vue.js, Node.js, MySQL..."
                  @input="sectionValidation.clearFieldError('technology_name')"
                  class="w-full h-10 px-3 rounded-xl border text-xs outline-none focus:ring-2"
                  :class="sectionValidation.errors.technology_name ? 'border-red-400 focus:border-red-500 focus:ring-red-500/10' : 'border-slate-200 focus:border-[#0066b3] focus:ring-blue-500/10'"
                />
                <p v-if="sectionValidation.errors.technology_name" class="mt-1 text-[11px] font-medium text-red-600">
                  {{ sectionValidation.errors.technology_name }}
                </p>
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">Versi Rilis</label>
                <input
                  v-model="techStackForm.version"
                  type="text"
                  placeholder="Contoh: v3.4.0 atau 8.0"
                  class="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs outline-none focus:border-[#0066b3]"
                />
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">Deskripsi / Peruntukan</label>
                <textarea
                  v-model="techStackForm.description"
                  rows="2"
                  placeholder="Jelaskan tujuan pemakaian teknologi ini..."
                  class="w-full p-3 rounded-xl border border-slate-200 text-xs outline-none focus:border-[#0066b3]"
                ></textarea>
              </div>
            </template>

            <!-- SECTION 4: ROLES FORM -->
            <template v-else-if="activeTab === 'roles'">
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">Nama Peran (Role) *</label>
                <input
                  v-model="roleForm.role_name"
                  type="text"
                  placeholder="Contoh: Admin Divisi, Operator Lapangan, Auditor"
                  @input="sectionValidation.clearFieldError('role_name')"
                  class="w-full h-10 px-3 rounded-xl border text-xs outline-none focus:ring-2"
                  :class="sectionValidation.errors.role_name ? 'border-red-400 focus:border-red-500 focus:ring-red-500/10' : 'border-slate-200 focus:border-[#0066b3] focus:ring-blue-500/10'"
                />
                <p v-if="sectionValidation.errors.role_name" class="mt-1 text-[11px] font-medium text-red-600">
                  {{ sectionValidation.errors.role_name }}
                </p>
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">Level Akses</label>
                <input
                  v-model="roleForm.access_level"
                  type="text"
                  placeholder="Contoh: Full Access, Read-Only, Approval Tier 1"
                  @input="sectionValidation.clearFieldError('access_level')"
                  class="w-full h-10 px-3 rounded-xl border text-xs outline-none focus:ring-2"
                  :class="sectionValidation.errors.access_level ? 'border-red-400 focus:border-red-500 focus:ring-red-500/10' : 'border-slate-200 focus:border-[#0066b3] focus:ring-blue-500/10'"
                />
                <p v-if="sectionValidation.errors.access_level" class="mt-1 text-[11px] font-medium text-red-600">
                  {{ sectionValidation.errors.access_level }}
                </p>
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">Deskripsi Hak Akses Peran</label>
                <textarea
                  v-model="roleForm.description"
                  rows="3"
                  placeholder="Jelaskan cakupan wewenang peran ini dalam aplikasi..."
                  class="w-full p-3 rounded-xl border border-slate-200 text-xs outline-none focus:border-[#0066b3]"
                ></textarea>
              </div>
            </template>

            <!-- SECTION 5: FEATURES FORM -->
            <template v-else-if="activeTab === 'features'">
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">Nama Fitur *</label>
                <input
                  v-model="featureForm.feature_name"
                  type="text"
                  placeholder="Contoh: Autentikasi SSO & 2FA, Dashboard Real-Time"
                  @input="sectionValidation.clearFieldError('feature_name')"
                  class="w-full h-10 px-3 rounded-xl border text-xs outline-none focus:ring-2"
                  :class="sectionValidation.errors.feature_name ? 'border-red-400 focus:border-red-500 focus:ring-red-500/10' : 'border-slate-200 focus:border-[#0066b3] focus:ring-blue-500/10'"
                />
                <p v-if="sectionValidation.errors.feature_name" class="mt-1 text-[11px] font-medium text-red-600">
                  {{ sectionValidation.errors.feature_name }}
                </p>
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">Deskripsi Fitur *</label>
                <textarea
                  v-model="featureForm.description"
                  rows="3"
                  placeholder="Jelaskan fungsi fitur dan alur bisnis singkat..."
                  @input="sectionValidation.clearFieldError('description')"
                  class="w-full p-3 rounded-xl border text-xs outline-none focus:ring-2"
                  :class="sectionValidation.errors.description ? 'border-red-400 focus:border-red-500 focus:ring-red-500/10' : 'border-slate-200 focus:border-[#0066b3] focus:ring-blue-500/10'"
                ></textarea>
                <p v-if="sectionValidation.errors.description" class="mt-1 text-[11px] font-medium text-red-600">
                  {{ sectionValidation.errors.description }}
                </p>
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">Tanggal Implementasi / Rilis</label>
                <input
                  v-model="featureForm.build_date"
                  type="date"
                  class="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs outline-none focus:border-[#0066b3]"
                />
              </div>
              <div v-if="sectionsData?.roles?.length">
                <label class="block text-xs font-bold text-slate-700 mb-1.5">Peran yang Memiliki Akses (Opsional)</label>
                <div class="space-y-1.5 max-h-32 overflow-y-auto p-2.5 rounded-xl border border-slate-200 bg-slate-50/50">
                  <label
                    v-for="r in sectionsData.roles"
                    :key="r.id"
                    class="flex items-center gap-2 text-xs text-slate-700 cursor-pointer hover:text-slate-900"
                  >
                    <input
                      type="checkbox"
                      :value="r.id"
                      v-model="featureForm.role_ids"
                      class="rounded border-slate-300 text-[#0066b3] focus:ring-[#0066b3]"
                    />
                    <span>{{ r.role_name }}</span>
                    <span v-if="r.access_level" class="text-[10px] text-slate-400">({{ r.access_level }})</span>
                  </label>
                </div>
              </div>
            </template>

            <!-- SECTION 8: HISTORY FORM -->
            <template v-else-if="activeTab === 'history'">
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">Judul Riwayat / Milestone *</label>
                <input
                  v-model="historyForm.title"
                  type="text"
                  placeholder="Contoh: Rilis Versi 1.2.0 - Peningkatan Modul Notifikasi"
                  @input="sectionValidation.clearFieldError('title')"
                  class="w-full h-10 px-3 rounded-xl border text-xs outline-none focus:ring-2"
                  :class="sectionValidation.errors.title ? 'border-red-400 focus:border-red-500 focus:ring-red-500/10' : 'border-slate-200 focus:border-[#0066b3] focus:ring-blue-500/10'"
                />
                <p v-if="sectionValidation.errors.title" class="mt-1 text-[11px] font-medium text-red-600">
                  {{ sectionValidation.errors.title }}
                </p>
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">Tanggal Riwayat *</label>
                <input
                  v-model="historyForm.history_date"
                  type="date"
                  @change="sectionValidation.clearFieldError('history_date')"
                  class="w-full h-10 px-3 rounded-xl border text-xs outline-none focus:ring-2"
                  :class="sectionValidation.errors.history_date ? 'border-red-400 focus:border-red-500 focus:ring-red-500/10' : 'border-slate-200 focus:border-[#0066b3] focus:ring-blue-500/10'"
                />
                <p v-if="sectionValidation.errors.history_date" class="mt-1 text-[11px] font-medium text-red-600">
                  {{ sectionValidation.errors.history_date }}
                </p>
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">Deskripsi Perubahan *</label>
                <textarea
                  v-model="historyForm.description"
                  rows="3"
                  placeholder="Rincian catatan rilis, bug fix, atau fitur baru yang disertakan..."
                  @input="sectionValidation.clearFieldError('description')"
                  class="w-full p-3 rounded-xl border text-xs outline-none focus:ring-2"
                  :class="sectionValidation.errors.description ? 'border-red-400 focus:border-red-500 focus:ring-red-500/10' : 'border-slate-200 focus:border-[#0066b3] focus:ring-blue-500/10'"
                ></textarea>
                <p v-if="sectionValidation.errors.description" class="mt-1 text-[11px] font-medium text-red-600">
                  {{ sectionValidation.errors.description }}
                </p>
              </div>
            </template>

            <!-- SECTION 9: TEAM FORM -->
            <template v-else-if="activeTab === 'team'">
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">Nama Personel Tim *</label>
                <input
                  v-model="teamForm.name"
                  type="text"
                  placeholder="Contoh: Ahmad Rizki, S.Kom"
                  @input="sectionValidation.clearFieldError('name')"
                  class="w-full h-10 px-3 rounded-xl border text-xs outline-none focus:ring-2"
                  :class="sectionValidation.errors.name ? 'border-red-400 focus:border-red-500 focus:ring-red-500/10' : 'border-slate-200 focus:border-[#0066b3] focus:ring-blue-500/10'"
                />
                <p v-if="sectionValidation.errors.name" class="mt-1 text-[11px] font-medium text-red-600">
                  {{ sectionValidation.errors.name }}
                </p>
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">Jabatan Standar Tim Project (PREMCO) *</label>
                <select
                  v-model="teamForm.role"
                  @change="sectionValidation.clearFieldError('role')"
                  class="w-full h-10 px-3 rounded-xl border text-xs bg-white outline-none focus:ring-2 border-slate-200 focus:border-[#0066b3]"
                >
                  <option v-for="r in PREMCO_TEAM_ROLES" :key="r" :value="r">
                    {{ r }}
                  </option>
                </select>
                <input
                  v-if="teamForm.role === 'Lainnya'"
                  v-model="teamForm.custom_role"
                  type="text"
                  placeholder="Masukkan nama jabatan lainnya..."
                  @input="sectionValidation.clearFieldError('role')"
                  class="mt-2 w-full h-10 px-3 rounded-xl border border-slate-200 text-xs outline-none focus:border-[#0066b3]"
                />
                <p v-if="sectionValidation.errors.role" class="mt-1 text-[11px] font-medium text-red-600">
                  {{ sectionValidation.errors.role }}
                </p>
                <p class="mt-1 text-[11px] text-slate-400">
                  Jabatan standar ini otomatis dipetakan ke tabel Tim Project pada halaman sampul SDD &amp; UAT PREMCO.
                </p>
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">Kontak / Email</label>
                <input
                  v-model="teamForm.contact"
                  type="text"
                  placeholder="Contoh: ahmad.rizki@pertamina.com atau +628123456789"
                  @input="sectionValidation.clearFieldError('contact')"
                  class="w-full h-10 px-3 rounded-xl border text-xs outline-none focus:ring-2"
                  :class="sectionValidation.errors.contact ? 'border-red-400 focus:border-red-500 focus:ring-red-500/10' : 'border-slate-200 focus:border-[#0066b3] focus:ring-blue-500/10'"
                />
                <p v-if="sectionValidation.errors.contact" class="mt-1 text-[11px] font-medium text-red-600">
                  {{ sectionValidation.errors.contact }}
                </p>
              </div>
            </template>

            <!-- SECTION 10: DOCUMENTS FORM -->
            <template v-else-if="activeTab === 'documents'">
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">Berkas Dokumen (PDF, DOC, XLS, ZIP, PNG, JPG) *</label>
                <input
                  type="file"
                  accept=".pdf,.doc,.docx,.xls,.xlsx,.zip,.png,.jpg,.jpeg"
                  @change="handleDocumentFileChange"
                  class="w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-[#0066b3] hover:file:bg-blue-100 cursor-pointer"
                />
                <p v-if="sectionValidation.errors.file" class="mt-1 text-[11px] font-medium text-red-600">
                  {{ sectionValidation.errors.file }}
                </p>
                <p class="text-[10px] text-slate-400 mt-1">Ukuran maksimal berkas 25MB. Sidik jari kriptografi SHA-256 akan otomatis dihitung secara streaming.</p>
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">Nama Dokumen *</label>
                <input
                  v-model="documentForm.document_name"
                  type="text"
                  placeholder="Contoh: Dokumen FSD Sistem KMS"
                  @input="sectionValidation.clearFieldError('document_name')"
                  class="w-full h-10 px-3 rounded-xl border text-xs outline-none focus:ring-2"
                  :class="sectionValidation.errors.document_name ? 'border-red-400 focus:border-red-500 focus:ring-red-500/10' : 'border-slate-200 focus:border-[#0066b3] focus:ring-blue-500/10'"
                />
                <p v-if="sectionValidation.errors.document_name" class="mt-1 text-[11px] font-medium text-red-600">
                  {{ sectionValidation.errors.document_name }}
                </p>
              </div>
              <div class="grid grid-cols-2 gap-3">
                <div>
                  <label class="block text-xs font-bold text-slate-700 mb-1">Kategori Dokumen *</label>
                  <select
                    v-model="documentForm.category"
                    @change="sectionValidation.clearFieldError('category')"
                    class="w-full h-10 px-3 rounded-xl border text-xs bg-white outline-none focus:ring-2"
                    :class="sectionValidation.errors.category ? 'border-red-400 focus:border-red-500 focus:ring-red-500/10' : 'border-slate-200 focus:border-[#0066b3] focus:ring-blue-500/10'"
                  >
                    <option value="FSD">FSD (Functional Spec)</option>
                    <option value="BRD">BRD (Business Req)</option>
                    <option value="ARCHITECTURE">Arsitektur Sistem</option>
                    <option value="UAT">UAT (User Acceptance)</option>
                    <option value="SOP">SOP / Tata Kelola</option>
                    <option value="USER_MANUAL">User Manual / Guide</option>
                    <option value="OTHER">Lainnya</option>
                  </select>
                  <p v-if="sectionValidation.errors.category" class="mt-1 text-[11px] font-medium text-red-600">
                    {{ sectionValidation.errors.category }}
                  </p>
                </div>
                <div>
                  <label class="block text-xs font-bold text-slate-700 mb-1">Versi Dokumen</label>
                  <input
                    v-model="documentForm.version_number"
                    type="text"
                    placeholder="1.0.0"
                    @input="sectionValidation.clearFieldError('version_number')"
                    class="w-full h-10 px-3 rounded-xl border text-xs outline-none focus:ring-2"
                    :class="sectionValidation.errors.version_number ? 'border-red-400 focus:border-red-500 focus:ring-red-500/10' : 'border-slate-200 focus:border-[#0066b3] focus:ring-blue-500/10'"
                  />
                  <p v-if="sectionValidation.errors.version_number" class="mt-1 text-[11px] font-medium text-red-600">
                    {{ sectionValidation.errors.version_number }}
                  </p>
                </div>
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">Ringkasan Dokumen (Opsional)</label>
                <textarea
                  v-model="documentForm.summary"
                  rows="2"
                  placeholder="Jelaskan ringkasan isi dokumen teknis ini..."
                  class="w-full p-3 rounded-xl border border-slate-200 text-xs outline-none focus:border-[#0066b3]"
                ></textarea>
              </div>
            </template>

            <div class="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
              <button type="button" @click="closeSectionEditorModal" class="button button-secondary text-xs cursor-pointer">Batal</button>
              <button type="submit" :disabled="isSubmittingSection" class="button button-primary text-xs flex items-center gap-2 cursor-pointer shadow-2xs">
                <Loader2 v-if="isSubmittingSection" class="w-3.5 h-3.5 animate-spin" />
                <span>{{ isSubmittingSection ? 'Menyimpan...' : (activeTab === 'documents' ? 'Unggah Dokumen' : (editingItemId || ['about', 'information'].includes(activeTab) ? 'Simpan Perubahan' : 'Tambahkan Item')) }}</span>
              </button>
            </div>
          </form>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- Deep-Clone / Add New Version Modal -->
    <Teleport to="body">
      <Transition name="kms-modal">
        <div
          v-if="showCloneModal"
          class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
          @click.self="showCloneModal = false"
        >
          <div class="kms-modal-panel w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-100">
          <h3 class="text-base font-bold text-slate-800">Buat Versi Baru (Deep-Cloning)</h3>
          <p class="mt-1 text-xs text-slate-500">
            Seluruh 10 seksi dokumentasi dan file dari versi aktif saat ini akan di-kloning secara otomatis ke dalam versi draf baru.
          </p>

          <div
            v-if="cloneModalError"
            class="mt-3 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs leading-relaxed"
          >
            {{ cloneModalError }}
          </div>

          <form novalidate @submit.prevent="handleAddVersion" class="mt-4 space-y-4">
            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Nomor Versi (SemVer)</label>
              <input
                v-model="newVersionNumber"
                type="text"
                placeholder="Contoh: 1.1.0 atau 2.0.0"
                @input="cloneValidation.clearFieldError('version_number')"
                class="w-full rounded-xl border px-3.5 py-2 text-xs font-mono outline-none focus:ring-2"
                :class="cloneValidation.errors.version_number ? 'border-red-400 focus:border-red-500 focus:ring-red-500/10' : 'border-slate-200 focus:border-[#0066b3] focus:ring-blue-500/10'"
              />
              <p v-if="cloneValidation.errors.version_number" class="mt-1 text-[11px] font-medium text-red-600">
                {{ cloneValidation.errors.version_number }}
              </p>
            </div>

            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">
                Catatan Perubahan (Change Note) <span class="text-slate-400 font-normal">(min. 5 karakter)</span>
              </label>
              <textarea
                v-model="newChangeNote"
                rows="3"
                placeholder="Jelaskan ringkasan perubahan di versi ini (minimal 5 karakter)..."
                @input="cloneValidation.clearFieldError('change_note')"
                class="w-full rounded-xl border p-3 text-xs outline-none focus:ring-2"
                :class="cloneValidation.errors.change_note ? 'border-red-400 focus:border-red-500 focus:ring-red-500/10' : 'border-slate-200 focus:border-[#0066b3] focus:ring-blue-500/10'"
              ></textarea>
              <p v-if="cloneValidation.errors.change_note" class="mt-1 text-[11px] font-medium text-red-600">
                {{ cloneValidation.errors.change_note }}
              </p>
            </div>

            <div class="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                class="button button-secondary text-xs"
                @click="showCloneModal = false"
              >
                Batal
              </button>
              <button
                type="submit"
                :disabled="isCloning"
                class="button button-primary text-xs"
              >
                {{ isCloning ? 'Menduplikasi...' : 'Kloning & Buat Draf' }}
              </button>
            </div>
          </form>
          </div>
        </div>
      </Transition>
    </Teleport>
    <!-- ============================================================= -->
    <!-- MODAL: CONFIRM SUBMIT FOR REVIEW -->
    <!-- ============================================================= -->
    <Teleport to="body">
      <Transition name="kms-modal">
        <div
          v-if="isSubmitModalOpen"
          class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
          @click.self="isSubmitModalOpen = false"
        >
          <div class="kms-modal-panel w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl border border-slate-100 max-h-[90vh] overflow-y-auto">
          <!-- Icon + Header -->
          <div class="flex items-start gap-4">
            <div class="w-12 h-12 rounded-2xl bg-blue-50 text-[#0066b3] border border-blue-100 flex items-center justify-center shrink-0">
              <Send class="w-6 h-6 text-[#0066b3]" />
            </div>
            <div>
              <h3 class="text-base font-bold text-slate-900">Ajukan Peninjauan Persetujuan</h3>
              <p class="text-xs text-slate-500 mt-1 leading-relaxed">
                Pastikan seluruh 10 seksi dokumentasi telah dilengkapi sebelum mengajukan versi ke tahap peninjauan.
              </p>
            </div>
          </div>

          <!-- Metadata Context Card -->
          <div class="mt-4 p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2 text-xs">
            <div class="flex justify-between items-center">
              <span class="text-slate-500 font-medium">Aplikasi:</span>
              <span class="font-bold text-slate-800">{{ app?.application_name }}</span>
            </div>
            <div class="flex justify-between items-center">
              <span class="text-slate-500 font-medium">Versi Diajukan:</span>
              <span class="font-bold text-[#0066b3]">v{{ currentVersion?.version_number }} ({{ currentVersion?.status }})</span>
            </div>
            <div class="flex justify-between items-center">
              <span class="text-slate-500 font-medium">Target Approval:</span>
              <span class="font-semibold text-slate-700">{{ APPROVAL_TIER_LABELS[app?.approval_tier_target] || app?.approval_tier_target }}</span>
            </div>
          </div>

          <!-- 10-Section Completeness Checklist -->
          <div class="mt-4">
            <div class="flex items-center justify-between mb-2">
              <span class="text-xs font-bold text-slate-700">Kelengkapan Dokumentasi</span>
              <span
                class="text-[11px] font-bold px-2 py-0.5 rounded-md border"
                :class="isAllSectionsComplete
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-amber-50 text-amber-700 border-amber-200'"
              >
                {{ completedSectionsCount }} / {{ sectionCompleteness.length }} Lengkap
              </span>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              <button
                v-for="item in sectionCompleteness"
                :key="item.key"
                type="button"
                @click="!item.isComplete && goToIncompleteSection(item.tabId)"
                class="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-left transition text-xs"
                :class="item.isComplete
                  ? 'bg-emerald-50/50 border-emerald-200/70 text-slate-700 cursor-default'
                  : 'bg-red-50/60 border-red-200 text-red-800 hover:bg-red-100/70 cursor-pointer'"
                :title="item.isComplete ? `${item.label} sudah lengkap` : `Klik untuk melengkapi ${item.label}`"
              >
                <div class="flex items-center gap-2 min-w-0">
                  <CheckCircle2 v-if="item.isComplete" class="w-4 h-4 text-emerald-600 shrink-0" />
                  <XCircle v-else class="w-4 h-4 text-red-500 shrink-0" />
                  <div class="min-w-0">
                    <div class="font-semibold truncate">{{ item.label }}</div>
                    <div v-if="!item.isComplete" class="text-[10px] text-red-600 truncate">{{ item.hint }}</div>
                  </div>
                </div>
                <ChevronRight v-if="!item.isComplete" class="w-3.5 h-3.5 text-red-400 shrink-0" />
              </button>
            </div>
          </div>

          <!-- Incomplete / Ready Notice -->
          <div
            v-if="!isAllSectionsComplete"
            class="mt-3 p-3 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-800 leading-relaxed flex items-start gap-2"
          >
            <AlertTriangle class="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <span>Masih ada <strong>{{ sectionCompleteness.length - completedSectionsCount }} seksi</strong> yang belum lengkap. Klik seksi bertanda merah di atas untuk langsung melengkapinya.</span>
          </div>
          <div
            v-else
            class="mt-3 p-3 rounded-xl bg-blue-50/70 border border-blue-100 text-[11px] text-[#0066b3] leading-relaxed flex items-start gap-2"
          >
            <ShieldCheck class="w-4 h-4 text-[#0066b3] shrink-0 mt-0.5" />
            <span>Setelah diajukan, status versi akan beralih ke <strong>IN_REVIEW</strong> dan seluruh seksi dokumentasi akan terkunci otomatis (<em>read-only</em>) hingga disetujui.</span>
          </div>

          <div
            v-if="submitModalError"
            class="mt-3 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 leading-relaxed flex items-start gap-2"
          >
            <XCircle class="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
            <span>{{ submitModalError }}</span>
          </div>

          <!-- Action Buttons -->
          <div class="mt-6 flex items-center justify-end gap-2.5">
            <button
              type="button"
              :disabled="isSubmitting"
              @click="isSubmitModalOpen = false"
              class="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-600 transition cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              :disabled="isSubmitting || !isAllSectionsComplete || isLoadingSections"
              @click="handleConfirmSubmitForReview"
              class="px-4 py-2 rounded-xl bg-[#0066b3] hover:bg-[#005494] text-white text-xs font-bold shadow-md shadow-blue-600/20 transition cursor-pointer flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <svg v-if="isSubmitting" class="animate-spin h-3.5 w-3.5 text-white" viewBox="0 0 24 24" fill="none">
                <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path>
              </svg>
              <span>{{ isSubmitting ? 'Memproses Pengajuan...' : 'Ya, Ajukan Versi' }}</span>
            </button>
          </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- ============================================================= -->
    <!-- MODAL: CONFIRM DELETE APPLICATION -->
    <!-- ============================================================= -->
    <Teleport to="body">
      <Transition name="kms-modal">
        <div
          v-if="isDeleteAppModalOpen"
          class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
          @click.self="isDeleteAppModalOpen = false"
        >
          <div class="kms-modal-panel w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-100">
          <div class="flex items-start gap-4">
            <div class="w-12 h-12 rounded-2xl bg-red-50 text-red-600 border border-red-100 flex items-center justify-center shrink-0">
              <Trash2 class="w-6 h-6 text-red-600" />
            </div>
            <div>
              <h3 class="text-base font-bold text-slate-900">Hapus Aplikasi</h3>
              <p class="text-xs text-slate-500 mt-1 leading-relaxed">
                Apakah Anda yakin ingin menghapus aplikasi <strong class="text-slate-800">"{{ app?.application_name }}"</strong>? Tindakan ini akan menghapus seluruh data draf dan riwayat dokumentasi aplikasi ini.
              </p>
            </div>
          </div>

          <div class="mt-6 flex items-center justify-end gap-2.5">
            <button
              type="button"
              :disabled="isDeletingApp"
              @click="isDeleteAppModalOpen = false"
              class="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-600 transition cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              :disabled="isDeletingApp"
              @click="handleConfirmDeleteApp"
              class="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold shadow-md shadow-red-600/20 transition cursor-pointer flex items-center gap-2 disabled:opacity-60"
            >
              <svg v-if="isDeletingApp" class="animate-spin h-3.5 w-3.5 text-white" viewBox="0 0 24 24" fill="none">
                <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path>
              </svg>
              <span>{{ isDeletingApp ? 'Menghapus...' : 'Ya, Hapus Aplikasi' }}</span>
            </button>
          </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- ============================================================= -->
    <!-- MODAL: CONFIRM DELETE DRAFT VERSION -->
    <!-- ============================================================= -->
    <Teleport to="body">
      <Transition name="kms-modal">
        <div
          v-if="isDeleteDraftModalOpen"
          class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
          @click.self="isDeleteDraftModalOpen = false"
        >
          <div class="kms-modal-panel w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-100">
          <div class="flex items-start gap-4">
            <div class="w-12 h-12 rounded-2xl bg-red-50 text-red-600 border border-red-100 flex items-center justify-center shrink-0">
              <Trash2 class="w-6 h-6 text-red-600" />
            </div>
            <div>
              <h3 class="text-base font-bold text-slate-900">Batalkan & Hapus Draf Versi</h3>
              <p class="text-xs text-slate-500 mt-1 leading-relaxed">
                Apakah Anda yakin ingin membatalkan dan menghapus draf versi <strong class="text-slate-800">v{{ currentVersion?.version_number }}</strong>? Seluruh draf dokumentasi, unggahan berkas sementara, dan perubahan pada versi ini akan dihapus secara permanen.
              </p>
            </div>
          </div>

          <div v-if="deleteDraftError" class="mt-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
            {{ deleteDraftError }}
          </div>

          <div class="mt-6 flex items-center justify-end gap-2.5">
            <button
              type="button"
              :disabled="isDeletingDraft"
              @click="isDeleteDraftModalOpen = false"
              class="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-600 transition cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              :disabled="isDeletingDraft"
              @click="handleConfirmDeleteDraft"
              class="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold shadow-md shadow-red-600/20 transition cursor-pointer flex items-center gap-2 disabled:opacity-60"
            >
              <svg v-if="isDeletingDraft" class="animate-spin h-3.5 w-3.5 text-white" viewBox="0 0 24 24" fill="none">
                <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path>
              </svg>
              <span>{{ isDeletingDraft ? 'Menghapus Draf...' : 'Ya, Hapus Draf Versi' }}</span>
            </button>
          </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- IN-PLACE APPROVAL CONFIRMATION MODAL -->
    <Teleport to="body">
      <Transition name="kms-modal">
        <div
          v-if="showAppActionModal"
          class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
          @click.self="showAppActionModal = false"
        >
          <div class="kms-modal-panel w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-100">
          <div class="flex items-center gap-3 mb-3">
            <div
              class="grid h-10 w-10 place-items-center rounded-xl font-bold"
              :class="appActionType === 'APPROVED' ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-600'"
            >
              <CheckCircle2 v-if="appActionType === 'APPROVED'" class="h-5 w-5" />
              <XCircle v-else class="h-5 w-5" />
            </div>
            <div>
              <h3 class="text-sm font-bold text-slate-800">
                {{ appActionType === 'APPROVED' ? 'Konfirmasi Persetujuan Dokumen' : 'Tolak & Kembalikan ke Draf' }}
              </h3>
              <p class="text-xs text-slate-500 font-mono">
                {{ app?.application_name }} v{{ currentVersion?.version_number }}
              </p>
            </div>
          </div>

          <!-- Inline Modal Error Alert -->
          <div
            v-if="appActionError"
            class="mb-3 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium flex items-start gap-2"
          >
            <AlertCircle class="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <span>{{ appActionError }}</span>
          </div>

          <form novalidate @submit.prevent="handleProcessAppAction" class="space-y-4">
            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">
                Catatan Review {{ appActionType === 'REJECTED' ? '(Wajib Diisi minimal 5 karakter)' : '(Opsional)' }}
              </label>
              <textarea
                v-model="appActionComments"
                rows="3"
                :placeholder="appActionType === 'APPROVED' ? 'Tambahkan catatan jika diperlukan...' : 'Tuliskan alasan penolakan dan poin revisi (min. 5 karakter)...'"
                @input="appActionValidation.clearFieldError('comments')"
                class="w-full rounded-xl border p-3 text-xs outline-none focus:ring-2"
                :class="appActionValidation.errors.comments ? 'border-red-400 focus:border-red-500 focus:ring-red-500/10' : 'border-slate-200 focus:border-[#0066b3] focus:ring-blue-500/10'"
              ></textarea>
              <p v-if="appActionValidation.errors.comments" class="mt-1 text-[11px] font-medium text-red-600">
                {{ appActionValidation.errors.comments }}
              </p>
            </div>

            <div class="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                class="button button-secondary text-xs"
                @click="showAppActionModal = false"
              >
                Batal
              </button>
              <button
                type="submit"
                :disabled="isActingAppAction"
                class="button text-xs font-bold text-white flex items-center gap-1.5"
                :class="appActionType === 'APPROVED' ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-red-600 hover:bg-red-700'"
              >
                <CheckCircle2 v-if="appActionType === 'APPROVED'" class="w-3.5 h-3.5" />
                <XCircle v-else class="w-3.5 h-3.5" />
                <span>{{ isActingAppAction ? 'Memproses...' : appActionType === 'APPROVED' ? 'Tandatangani & Setujui' : 'Tolak Versi' }}</span>
              </button>
            </div>
          </form>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- ============================================================= -->
    
    <!-- ============================================================= -->
    <!-- MODAL: KELOLA ANGGOTA APLIKASI -->
    <!-- ============================================================= -->
    <Teleport to="body">
      <Transition name="kms-modal">
        <div
          v-if="isManageMembersOpen"
          class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
          @click.self="isManageMembersOpen = false"
        >
          <div class="kms-modal-panel w-full max-w-4xl rounded-2xl bg-white p-6 shadow-2xl border border-slate-100 max-h-[90vh] flex flex-col">
          <!-- Modal Header -->
          <div class="flex items-center justify-between pb-4 border-b border-slate-100 shrink-0">
            <div class="flex items-center gap-3">
              <div class="w-10 h-10 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-[#0066b3] shrink-0">
                <Users class="w-5 h-5" />
              </div>
              <div>
                <h3 class="text-base font-bold text-slate-900">Kelola Anggota Aplikasi</h3>
                <p class="text-xs text-slate-500 mt-0.5">
                  Daftar personel, hak akses peran KMS, dan penugasan PIC untuk <strong>{{ app.application_name }}</strong>.
                </p>
              </div>
            </div>
            <button
              @click="isManageMembersOpen = false"
              class="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer"
            >
              <X class="w-5 h-5" />
            </button>
          </div>

          <!-- Search & Action Toolbar -->
          <div class="pt-4 pb-3 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 shrink-0">
            <div class="relative flex-1 max-w-md">
              <Search class="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                v-model="memberSearchQuery"
                type="text"
                placeholder="Cari nama, email, jabatan, atau peran..."
                class="w-full h-10 pl-10 pr-8 rounded-xl border border-slate-200 bg-[#f8fafc] text-xs font-medium text-slate-800 placeholder:text-slate-400 outline-none transition focus:border-[#0066b3] focus:bg-white focus:ring-2 focus:ring-blue-500/10"
              />
              <button
                v-if="memberSearchQuery"
                @click="memberSearchQuery = ''"
                class="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X class="w-3.5 h-3.5" />
              </button>
            </div>

            <div class="flex items-center gap-2.5">
              <span class="text-xs text-slate-500 font-medium">
                <strong>{{ filteredMembers.length }}</strong> dari <strong>{{ app.members?.length || 0 }}</strong> personel
              </span>
              <button
                v-if="canManageMembers"
                @click="openAddAppMemberModal"
                class="button button-primary text-xs py-2 px-3.5 flex items-center gap-1.5 shrink-0 cursor-pointer shadow-xs"
              >
                <UserPlus class="w-3.5 h-3.5" />
                <span>Tambah Anggota</span>
              </button>
            </div>
          </div>

          <!-- Modal Body (Table Scrollable) -->
          <div class="flex-1 overflow-y-auto min-h-0 pt-2 pb-4">
            <!-- Empty State for Members -->
            <EmptyState
              v-if="!filteredMembers.length"
              :icon="Users"
              :title="memberSearchQuery ? 'Tidak ada personel yang sesuai' : 'Belum ada anggota tim terdaftar'"
              :description="memberSearchQuery ? 'Coba ubah kata kunci pencarian Anda.' : 'Aplikasi ini belum memiliki personel pengembang. Tambahkan anggota tim untuk mulai berkolaborasi.'"
            >
              <template v-if="!memberSearchQuery && canManageMembers" #action>
                <button
                  @click="openAddAppMemberModal"
                  class="button button-primary text-xs flex items-center gap-2 mt-2"
                >
                  <UserPlus class="w-4 h-4" />
                  <span>Tambah Anggota Sekarang</span>
                </button>
              </template>
            </EmptyState>

            <!-- Table of Members (PREMCO Zebra Striped Table) -->
            <div v-else class="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xs">
              <table class="w-full text-left border-collapse">
                <thead>
                  <tr class="border-b border-slate-200 bg-white text-sm font-semibold text-slate-900 whitespace-nowrap">
                    <th class="py-3.5 px-4">Personel</th>
                    <th class="py-3.5 px-4">Jabatan</th>
                    <th class="py-3.5 px-4">Peran KMS</th>
                    <th class="py-3.5 px-4">Status Tim</th>
                    <th class="py-3.5 px-4">Ditugaskan Pada</th>
                    <th class="py-3.5 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody class="text-sm text-slate-800">
                  <tr
                    v-for="(member, index) in filteredMembers"
                    :key="member.user_id"
                    class="transition"
                    :class="index % 2 === 0 ? 'bg-slate-50/60 hover:bg-blue-50/40' : 'bg-white hover:bg-blue-50/40'"
                  >
                    <!-- Personil Info -->
                    <td class="py-3.5 px-4">
                      <div class="flex items-center gap-3">
                        <div
                          class="w-9 h-9 rounded-xl grid place-items-center font-bold text-xs shrink-0 shadow-2xs"
                          :class="member.user_id === app.pic?.id ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-blue-50 text-[#0066b3] border border-blue-100'"
                        >
                          {{ initials(member.name) }}
                        </div>
                        <div class="min-w-0">
                          <p class="font-bold text-slate-900 truncate">{{ member.name }}</p>
                          <p class="text-xs text-slate-500 truncate">{{ member.email }}</p>
                        </div>
                      </div>
                    </td>

                    <!-- Jabatan -->
                    <td class="py-3.5 px-4">
                      <span class="font-medium text-slate-700">{{ member.job_title || '–' }}</span>
                    </td>

                    <!-- Role KMS -->
                    <td class="py-3.5 px-4">
                      <span class="inline-flex items-center gap-1 px-3 py-0.5 rounded-[30px] text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200 shadow-2xs">
                        {{ member.role_name || member.role_code }}
                      </span>
                    </td>

                    <!-- Status Tim / PIC -->
                    <td class="py-3.5 px-4">
                      <span
                        v-if="member.user_id === app.pic?.id"
                        class="inline-flex items-center gap-1.5 px-3 py-1 rounded-[30px] text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 shadow-2xs"
                      >
                        <Crown class="w-3.5 h-3.5 text-emerald-600" />
                        PIC Utama
                      </span>
                      <span
                        v-else
                        class="inline-flex items-center gap-1.5 px-3 py-1 rounded-[30px] text-xs font-semibold bg-blue-50 text-[#0066b3] border border-blue-100 shadow-2xs"
                      >
                        Anggota Tim
                      </span>
                    </td>

                    <!-- Tanggal Ditugaskan -->
                    <td class="py-3.5 px-4 text-slate-500 text-xs">
                      {{ formatDate(member.assigned_at, true) }}
                    </td>

                    <!-- Aksi -->
                    <td class="py-3.5 px-4 text-right">
                      <div class="flex items-center justify-end gap-1.5">
                        <!-- Detail Button -->
                        <button
                          type="button"
                          @click="openMemberDetailModal(member)"
                          class="h-8 w-8 rounded-lg border border-slate-200 bg-white text-slate-400 hover:text-[#0066b3] hover:bg-blue-50 transition cursor-pointer shadow-2xs grid place-items-center"
                          title="Lihat Detail Personel"
                        >
                          <Eye class="w-4 h-4" />
                        </button>

                        <!-- Jadikan PIC Utama (jika user punya hak edit dan member belum jadi PIC) -->
                        <button
                          v-if="canEditApp && member.user_id !== app.pic?.id"
                          type="button"
                          @click="handleMakePic(member)"
                          class="h-8 w-8 rounded-lg border border-emerald-200 bg-white text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 transition cursor-pointer shadow-2xs grid place-items-center"
                          title="Tetapkan sebagai PIC Utama"
                        >
                          <Crown class="w-4 h-4" />
                        </button>

                        <!-- Hapus dari Aplikasi Button -->
                        <button
                          v-if="canManageMembers && member.user_id !== app.pic?.id"
                          type="button"
                          @click="openRemoveMemberModal(member)"
                          class="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl text-xs font-semibold text-red-600 hover:text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 transition cursor-pointer shadow-2xs"
                          title="Keluarkan personel dari aplikasi"
                        >
                          <Trash2 class="w-3.5 h-3.5" />
                          <span>Hapus</span>
                        </button>
                        <span
                          v-else-if="member.user_id === app.pic?.id"
                          class="inline-flex items-center gap-1 px-2.5 py-1 rounded-[30px] text-xs font-medium text-slate-400 bg-slate-100 border border-slate-200"
                          title="PIC Utama tidak dapat dihapus. Alihkan PIC terlebih dahulu."
                        >
                          Terkunci (PIC)
                        </span>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <!-- Modal Footer -->
          <div class="pt-4 border-t border-slate-100 flex items-center justify-between gap-3 shrink-0">
            <span class="text-xs text-slate-500">
              * Personel bertanda <strong>PIC Utama</strong> bertanggung jawab atas siklus persetujuan dan pengajuan versi aplikasi.
            </span>
            <button
              type="button"
              @click="isManageMembersOpen = false"
              class="button button-secondary text-xs px-4 py-2 cursor-pointer"
            >
              Tutup
            </button>
          </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- MODAL: TAMBAH ANGGOTA APLIKASI (POST /applications/:appId/users) -->
    <!-- ============================================================= -->
    <Teleport to="body">
      <Transition name="kms-modal">
        <div
          v-if="isAddAppMemberOpen"
          class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
          @click.self="isAddAppMemberOpen = false"
        >
          <div class="kms-modal-panel w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl border border-slate-100 max-h-[90vh] flex flex-col">
          <!-- Modal Header -->
          <div class="flex items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <h3 class="text-base font-bold text-slate-900">Tambah Anggota Aplikasi</h3>
              <p class="text-xs text-slate-500 mt-0.5">Tugaskan personil sebagai pengembang atau kontributor aplikasi.</p>
            </div>
            <button @click="isAddAppMemberOpen = false" class="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition">
              <X class="w-4 h-4" />
            </button>
          </div>

          <!-- Error Banner -->
          <div v-if="addMemberError" class="mt-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
            {{ addMemberError }}
          </div>

          <!-- User Search Filter -->
          <div class="mt-4 relative">
            <Search class="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              v-model="userSearchQuery"
              type="text"
              placeholder="Cari personil berdasarkan nama, email, atau jabatan..."
              class="w-full h-10 pl-9 pr-8 rounded-xl border border-slate-200 bg-[#f8fafc] text-xs font-medium text-slate-800 outline-none focus:border-[#0066b3] focus:bg-white"
            />
            <button
              v-if="userSearchQuery"
              @click="userSearchQuery = ''"
              class="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              <X class="w-3.5 h-3.5" />
            </button>
          </div>

          <!-- Quick Select All / Deselect Controls -->
          <div class="mt-3 flex items-center justify-between text-xs text-slate-500">
            <span>Tersedia: <strong>{{ availableUsers.length }}</strong> personil</span>
            <div class="flex items-center gap-2">
              <button
                type="button"
                v-if="availableUsers.length > 0"
                @click="selectAllAvailableUsers"
                class="text-[11px] font-semibold text-[#0066b3] hover:underline cursor-pointer"
              >
                Pilih Semua
              </button>
              <button
                type="button"
                v-if="selectedUserIds.length > 0"
                @click="clearSelectedUsers"
                class="text-[11px] font-semibold text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                Batal Pilih
              </button>
            </div>
          </div>

          <!-- Selectable User List -->
          <div class="mt-2 flex-1 overflow-y-auto max-h-72 border border-slate-200 rounded-xl divide-y divide-slate-100 bg-white">
            <div
              v-if="!availableUsers.length"
              class="p-6 text-center text-xs text-slate-400"
            >
              {{ userSearchQuery ? 'Tidak ada personil yang sesuai pencarian.' : 'Seluruh personil yang tersedia sudah terdaftar sebagai anggota.' }}
            </div>
            <div
              v-for="u in availableUsers"
              :key="u.id"
              @click="toggleUserSelection(u.id)"
              class="p-3 px-4 flex items-center justify-between gap-3 hover:bg-blue-50/40 transition cursor-pointer"
              :class="{ 'bg-blue-50/70': selectedUserIds.includes(u.id) }"
            >
              <div class="flex items-center gap-3 min-w-0">
                <input
                  type="checkbox"
                  :checked="selectedUserIds.includes(u.id)"
                  class="w-4 h-4 rounded text-[#0066b3] focus:ring-blue-500 border-slate-300 pointer-events-none"
                />
                <div class="w-8 h-8 rounded-lg bg-blue-50 text-[#0066b3] font-bold text-xs grid place-items-center shrink-0">
                  {{ initials(u.name) }}
                </div>
                <div class="min-w-0">
                  <p class="text-xs font-bold text-slate-800 truncate">{{ u.name }}</p>
                  <p class="text-[11px] text-slate-500 truncate">{{ u.email }} • {{ u.job_title || 'Staf' }}</p>
                </div>
              </div>
              <span class="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-600 shrink-0">
                {{ u.role_name || u.role_code }}
              </span>
            </div>
          </div>

          <!-- Modal Footer -->
          <div class="flex items-center justify-between pt-4 mt-4 border-t border-slate-100">
            <span class="text-xs font-semibold text-slate-600">
              <strong>{{ selectedUserIds.length }}</strong> personil dipilih
            </span>
            <div class="flex items-center gap-2">
              <button
                type="button"
                @click="isAddAppMemberOpen = false"
                class="button button-secondary text-xs"
              >
                Batal
              </button>
              <button
                type="button"
                :disabled="!selectedUserIds.length || isSubmittingMembers"
                @click="handleAssignMembers"
                class="button button-primary text-xs flex items-center gap-2 disabled:opacity-50"
              >
                <Loader2 v-if="isSubmittingMembers" class="w-3.5 h-3.5 animate-spin" />
                <span>{{ isSubmittingMembers ? 'Menambahkan...' : `Tambahkan (${selectedUserIds.length})` }}</span>
              </button>
            </div>
          </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- ============================================================= -->
    <!-- MODAL: HAPUS ANGGOTA APLIKASI (DELETE /applications/:appId/users/:userId) -->
    <!-- ============================================================= -->
    <Teleport to="body">
      <Transition name="kms-modal">
        <div
          v-if="showRemoveMemberModal && memberToRemove"
          class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
          @click.self="showRemoveMemberModal = false"
        >
          <div class="kms-modal-panel w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-100">
          <div class="flex items-center gap-3 text-red-600 mb-3">
            <div class="h-10 w-10 rounded-full bg-red-100 flex items-center justify-center shrink-0">
              <AlertCircle class="h-5 w-5" />
            </div>
            <div>
              <h3 class="text-base font-bold text-slate-800">Keluarkan Anggota?</h3>
              <p class="text-xs text-slate-500">Cabut penugasan personil dari aplikasi ini.</p>
            </div>
          </div>

          <div v-if="removeMemberError" class="mb-3 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
            {{ removeMemberError }}
          </div>

          <div class="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700 mb-4 space-y-1.5">
            <div class="flex justify-between">
              <span class="text-slate-400">Nama Personil:</span>
              <strong class="text-slate-800">{{ memberToRemove.name }}</strong>
            </div>
            <div class="flex justify-between">
              <span class="text-slate-400">Email:</span>
              <span class="text-slate-600">{{ memberToRemove.email }}</span>
            </div>
            <div class="flex justify-between">
              <span class="text-slate-400">Jabatan:</span>
              <span class="text-slate-600">{{ memberToRemove.job_title || '–' }}</span>
            </div>
            <div class="flex justify-between">
              <span class="text-slate-400">Peran Sistem:</span>
              <span class="font-mono font-bold text-[#0066b3]">{{ memberToRemove.role_name || memberToRemove.role_code }}</span>
            </div>
          </div>

          <p class="text-xs text-slate-500 mb-4 leading-relaxed">
            Akun pengguna tidak akan dihapus dari sistem. Pengguna hanya tidak lagi memiliki akses penugasan khusus pada aplikasi <strong>{{ app.application_name }}</strong>.
          </p>

          <div class="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              class="button button-secondary text-xs"
              @click="showRemoveMemberModal = false"
            >
              Batal
            </button>
            <button
              type="button"
              :disabled="isRemovingMember"
              @click="handleConfirmRemoveMember"
              class="button button-danger text-xs disabled:opacity-50"
            >
              <Trash2 class="h-3.5 w-3.5" :class="{ 'animate-spin': isRemovingMember }" />
              <span>{{ isRemovingMember ? 'Mengeluarkan...' : 'Ya, Keluarkan Personil' }}</span>
            </button>
          </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- ============================================================= -->
    <!-- MODAL: DETAIL ANGGOTA APLIKASI -->
    <!-- ============================================================= -->
    <Teleport to="body">
      <Transition name="kms-modal">
        <div
          v-if="showMemberDetailModal && selectedMemberDetail"
          class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
          @click.self="showMemberDetailModal = false"
        >
          <div class="kms-modal-panel w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-100">
          <div class="flex items-center justify-between pb-3 border-b border-slate-100">
            <h3 class="text-base font-bold text-slate-900">Informasi Anggota Tim</h3>
            <button @click="showMemberDetailModal = false" class="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition">
              <X class="w-4 h-4" />
            </button>
          </div>

          <div class="mt-4 flex items-center gap-4 p-4 rounded-xl bg-blue-50/50 border border-blue-100">
            <div class="w-12 h-12 rounded-2xl bg-[#0066b3] text-white font-bold text-base grid place-items-center shrink-0">
              {{ initials(selectedMemberDetail.name) }}
            </div>
            <div class="min-w-0">
              <h4 class="text-sm font-bold text-slate-900 truncate">{{ selectedMemberDetail.name }}</h4>
              <p class="text-xs text-slate-500 truncate">{{ selectedMemberDetail.email }}</p>
              <span
                v-if="selectedMemberDetail.user_id === app.pic?.id"
                class="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800"
              >
                <Crown class="w-3 h-3 text-emerald-700" /> PIC Utama Aplikasi
              </span>
              <span
                v-else
                class="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded text-[10px] font-medium bg-blue-100 text-[#0066b3]"
              >
                Anggota Tim Aplikasi
              </span>
            </div>
          </div>

          <div class="mt-4 space-y-2 text-xs">
            <div class="flex justify-between py-1.5 border-b border-slate-100">
              <span class="text-slate-400 font-medium">Jabatan:</span>
              <span class="text-slate-800 font-semibold">{{ selectedMemberDetail.job_title || '–' }}</span>
            </div>
            <div class="flex justify-between py-1.5 border-b border-slate-100">
              <span class="text-slate-400 font-medium">Peran Akun KMS:</span>
              <span class="font-mono font-bold text-[#0066b3]">{{ selectedMemberDetail.role_name || selectedMemberDetail.role_code }}</span>
            </div>
            <div class="flex justify-between py-1.5 border-b border-slate-100">
              <span class="text-slate-400 font-medium">Aplikasi:</span>
              <span class="text-slate-800 font-semibold">{{ app.application_name }}</span>
            </div>
            <div class="flex justify-between py-1.5">
              <span class="text-slate-400 font-medium">Ditugaskan Pada:</span>
              <span class="text-slate-700">{{ formatDate(selectedMemberDetail.assigned_at, true) }}</span>
            </div>
          </div>

          <div class="flex items-center justify-between pt-4 mt-4 border-t border-slate-100">
            <button
              v-if="canManageMembers && selectedMemberDetail.user_id !== app.pic?.id"
              type="button"
              class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-red-600 hover:text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 transition cursor-pointer"
              @click="showMemberDetailModal = false; openRemoveMemberModal(selectedMemberDetail)"
            >
              <Trash2 class="w-3.5 h-3.5" />
              <span>Keluarkan dari Aplikasi</span>
            </button>
            <div v-else></div>
            <button
              type="button"
              class="button button-secondary text-xs"
              @click="showMemberDetailModal = false"
            >
              Tutup
            </button>
          </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- ============================================================= -->
    <!-- MODAL: HAPUS ITEM DOKUMENTASI (LINKS / ARCHITECTURE) -->
    <!-- ============================================================= -->
    <Teleport to="body">
      <Transition name="kms-modal">
        <div
          v-if="showDeleteSectionItemModal && itemToDelete"
          class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
          @click.self="showDeleteSectionItemModal = false"
        >
          <div class="kms-modal-panel w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl border border-slate-100">
          <div class="flex items-center gap-3 mb-4">
            <div class="w-10 h-10 rounded-xl bg-red-50 text-red-600 grid place-items-center shrink-0">
              <AlertTriangle class="w-5 h-5" />
            </div>
            <div>
              <h3 class="text-base font-bold text-slate-800">
                Hapus {{ itemTypeLabel(itemToDelete.type) }}?
              </h3>
              <p class="text-xs text-slate-500">Item ini akan dihapus dari versi draft aktif.</p>
            </div>
          </div>

          <div v-if="deleteSectionItemError" class="mb-3 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
            {{ deleteSectionItemError }}
          </div>

          <div class="p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs space-y-1 mb-5">
            <div class="flex justify-between items-start gap-2">
              <span class="text-slate-500 font-medium shrink-0">Item:</span>
              <strong class="text-slate-800 text-right truncate">{{ itemToDelete.name }}</strong>
            </div>
            <div v-if="itemToDelete.description" class="flex justify-between items-start gap-2">
              <span class="text-slate-500 font-medium shrink-0">Keterangan:</span>
              <span class="text-slate-600 text-right truncate">{{ itemToDelete.description }}</span>
            </div>
          </div>

          <div class="flex items-center justify-end gap-2">
            <button
              type="button"
              class="button button-secondary text-xs"
              :disabled="isDeletingSectionItem"
              @click="showDeleteSectionItemModal = false"
            >
              Batal
            </button>
            <button
              type="button"
              class="button button-danger text-xs flex items-center gap-1.5"
              :disabled="isDeletingSectionItem"
              @click="handleConfirmDeleteSectionItem"
            >
              <Trash2 class="h-3.5 w-3.5" :class="{ 'animate-spin': isDeletingSectionItem }" />
              <span>{{ isDeletingSectionItem ? 'Menghapus...' : 'Ya, Hapus Item' }}</span>
            </button>
          </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- ============================================================= -->
    <!-- MODAL: TAMBAH DIAGRAM ALUR (FLOW) -->
    <!-- ============================================================= -->
    <Teleport to="body">
      <Transition name="kms-modal">
        <div
          v-if="isAddFlowModalOpen && selectedFeatureForFlow"
          class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
          @click.self="isAddFlowModalOpen = false"
        >
          <div class="kms-modal-panel w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-100 max-h-[90vh] overflow-y-auto">
          <div class="flex items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <h3 class="text-base font-bold text-slate-900">Tambah Diagram Alur Proses</h3>
              <p class="text-xs text-slate-500 mt-0.5">Fitur: {{ selectedFeatureForFlow.feature_name }}</p>
            </div>
            <button @click="isAddFlowModalOpen = false" class="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer">
              <X class="w-4 h-4" />
            </button>
          </div>

          <div v-if="flowModalError" class="mt-3 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
            {{ flowModalError }}
          </div>

          <form novalidate @submit.prevent="handleSubmitFlow" class="mt-4 space-y-3.5">
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Nama Alur Proses *</label>
              <input
                v-model="flowForm.flow_name"
                type="text"
                placeholder="Contoh: Alur Persetujuan Dokumen"
                @input="flowValidation.clearFieldError('flow_name')"
                class="w-full h-10 px-3 rounded-xl border text-xs outline-none focus:ring-2"
                :class="flowValidation.errors.flow_name ? 'border-red-400 focus:border-red-500 focus:ring-red-500/10' : 'border-slate-200 focus:border-[#0066b3] focus:ring-blue-500/10'"
              />
              <p v-if="flowValidation.errors.flow_name" class="mt-1 text-[11px] font-medium text-red-600">
                {{ flowValidation.errors.flow_name }}
              </p>
            </div>

            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Tipe / Notasi Alur *</label>
              <select
                v-model="flowForm.flow_type"
                @change="flowValidation.clearFieldError('flow_type')"
                class="w-full h-10 px-3 rounded-xl border text-xs bg-white outline-none focus:ring-2"
                :class="flowValidation.errors.flow_type ? 'border-red-400 focus:border-red-500 focus:ring-red-500/10' : 'border-slate-200 focus:border-[#0066b3] focus:ring-blue-500/10'"
              >
                <option value="BPMN">BPMN (Business Process Model)</option>
                <option value="UML_SEQUENCE">UML Sequence Diagram</option>
                <option value="DFD">DFD (Data Flow Diagram)</option>
                <option value="USER_JOURNEY">User Journey Map</option>
                <option value="FLOWCHART">Standard Flowchart</option>
                <option value="ARCHITECTURE">System Architecture Flow</option>
                <option value="OTHER">Lainnya</option>
              </select>
              <p v-if="flowValidation.errors.flow_type" class="mt-1 text-[11px] font-medium text-red-600">
                {{ flowValidation.errors.flow_type }}
              </p>
            </div>

            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">URL Sumber Eksternal (Opsional)</label>
              <input
                v-model="flowForm.source_url"
                type="url"
                placeholder="https://www.figma.com/board/... atau Miro URL"
                @input="flowValidation.clearFieldError('source_url')"
                class="w-full h-10 px-3 rounded-xl border text-xs outline-none focus:ring-2"
                :class="flowValidation.errors.source_url ? 'border-red-400 focus:border-red-500 focus:ring-red-500/10' : 'border-slate-200 focus:border-[#0066b3] focus:ring-blue-500/10'"
              />
              <p v-if="flowValidation.errors.source_url" class="mt-1 text-[11px] font-medium text-red-600">
                {{ flowValidation.errors.source_url }}
              </p>
            </div>

            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Deskripsi Singkat (Opsional)</label>
              <textarea
                v-model="flowForm.description"
                rows="2"
                placeholder="Jelaskan tahapan utama pada alur proses ini..."
                class="w-full p-3 rounded-xl border border-slate-200 text-xs outline-none focus:border-[#0066b3] resize-none"
              ></textarea>
            </div>

            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Unggah Berkas Gambar Diagram</label>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                @change="handleFlowFileChange"
                class="w-full text-xs text-slate-500 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-[#0066b3] hover:file:bg-blue-100 cursor-pointer"
              />
              <p class="text-[10px] text-slate-400 mt-1">Format: PNG, JPG, WEBP, SVG (Maks. 10MB)</p>
              <p v-if="flowValidation.errors.file" class="mt-1 text-[11px] font-medium text-red-600">
                {{ flowValidation.errors.file }}
              </p>
            </div>

            <div class="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                class="button button-secondary text-xs cursor-pointer"
                @click="isAddFlowModalOpen = false"
              >
                Batal
              </button>
              <button
                type="submit"
                :disabled="isSubmittingFlow"
                class="button button-primary text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Loader2 v-if="isSubmittingFlow" class="w-3.5 h-3.5 animate-spin" />
                <span>{{ isSubmittingFlow ? 'Menyimpan...' : 'Simpan Diagram Alur' }}</span>
              </button>
            </div>
          </form>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- ============================================================= -->
    <!-- MODAL: TAMBAH MOCKUP LAYAR (SCREEN) -->
    <!-- ============================================================= -->
    <Teleport to="body">
      <Transition name="kms-modal">
        <div
          v-if="isAddScreenModalOpen && selectedFeatureForScreen"
          class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
          @click.self="isAddScreenModalOpen = false"
        >
          <div class="kms-modal-panel w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-100 max-h-[90vh] overflow-y-auto">
          <div class="flex items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <h3 class="text-base font-bold text-slate-900">Tambah Mockup Layar</h3>
              <p class="text-xs text-slate-500 mt-0.5">Fitur: {{ selectedFeatureForScreen.feature_name }}</p>
            </div>
            <button @click="isAddScreenModalOpen = false" class="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer">
              <X class="w-4 h-4" />
            </button>
          </div>

          <div v-if="screenModalError" class="mt-3 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
            {{ screenModalError }}
          </div>

          <form novalidate @submit.prevent="handleSubmitScreen" class="mt-4 space-y-3.5">
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Nama Tampilan Layar *</label>
              <input
                v-model="screenForm.screen_name"
                type="text"
                placeholder="Contoh: Formulir Pendaftaran Permohonan"
                @input="screenValidation.clearFieldError('screen_name')"
                class="w-full h-10 px-3 rounded-xl border text-xs outline-none focus:ring-2"
                :class="screenValidation.errors.screen_name ? 'border-red-400 focus:border-red-500 focus:ring-red-500/10' : 'border-slate-200 focus:border-[#0066b3] focus:ring-blue-500/10'"
              />
              <p v-if="screenValidation.errors.screen_name" class="mt-1 text-[11px] font-medium text-red-600">
                {{ screenValidation.errors.screen_name }}
              </p>
            </div>

            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Deskripsi Tampilan (Opsional)</label>
              <textarea
                v-model="screenForm.description"
                rows="2"
                placeholder="Jelaskan komponen utama dan interaksi pengguna pada layar ini..."
                class="w-full p-3 rounded-xl border border-slate-200 text-xs outline-none focus:border-[#0066b3] resize-none"
              ></textarea>
            </div>

            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Unggah Tangkapan Layar (Mockup)</label>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                @change="handleScreenFileChange"
                class="w-full text-xs text-slate-500 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-[#0066b3] hover:file:bg-blue-100 cursor-pointer"
              />
              <p class="text-[10px] text-slate-400 mt-1">Format: PNG, JPG, WEBP (Maks. 10MB)</p>
              <p v-if="screenValidation.errors.file" class="mt-1 text-[11px] font-medium text-red-600">
                {{ screenValidation.errors.file }}
              </p>
            </div>

            <div class="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                class="button button-secondary text-xs cursor-pointer"
                @click="isAddScreenModalOpen = false"
              >
                Batal
              </button>
              <button
                type="submit"
                :disabled="isSubmittingScreen"
                class="button button-primary text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Loader2 v-if="isSubmittingScreen" class="w-3.5 h-3.5 animate-spin" />
                <span>{{ isSubmittingScreen ? 'Menyimpan...' : 'Simpan Mockup Layar' }}</span>
              </button>
            </div>
          </form>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- ============================================================= -->
    <!-- MODAL: AUTO-GENERATE SDD & UAT DARI SOURCE CODE REPOSITORY -->
    <!-- ============================================================= -->
    <Teleport to="body">
      <Transition name="kms-modal">
        <div
          v-if="isAutoDocModalOpen"
          class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
          @click.self="!isAutoDocRunning && (isAutoDocModalOpen = false)"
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
              @click="isAutoDocModalOpen = false"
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
              :version-id="selectedVersionId"
              :application-name="app?.application_name || ''"
              :version-number="currentVersion?.version_number || '1.0.0'"
              :version-status="currentVersion?.status || 'DRAFT'"
              :is-version-editable="isVersionEditable"
              :sections-data="sectionsData || {}"
              :hard-gates="autoDocPreCheck.hardGates"
              :all-hard-gates-ok="autoDocPreCheck.allHardGatesOk"
              @jump-to-tab="handleJumpToTabFromModal"
              @generated="handleSectionsDocGenerated"
            />

            <!-- TAB 2: DARI SOURCE CODE REPOSITORY -->
            <template v-else>
            <!-- Error Alert -->
            <div
              v-if="autoDocError"
              class="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium flex items-start gap-2.5"
            >
              <AlertCircle class="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <div class="flex-1">{{ autoDocError }}</div>
            </div>

            <!-- 1. OUTPUT & TEMPLATE (COMPACT) -->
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

            <!-- 2. SUMBER KODE & ARSITEKTUR REPOSITORY (COMPACT) -->
            <div class="rounded-2xl border border-slate-200/90 bg-white p-4 space-y-3">
              <div class="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                <h4 class="text-xs font-bold text-slate-900">Sumber Kode</h4>

                <div class="flex flex-wrap items-center gap-2">
                  <!-- Switch A: GitHub vs ZIP -->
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

                  <!-- Switch B: Monorepo vs Multi-Repo -->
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

            <!-- 3. SINKRONISASI DATABASE KMS (COMPACT) -->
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

            <!-- 4. PRASYARAT METADATA KMS (SINGLE ACCORDION DI BAWAH FORM) -->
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

              <!-- Accordion Body: Compact Hard-Gate Chips + Direct Quick-Fill Form -->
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
                    :disabled="isSyncingTeamFromProject"
                    @click="handleSyncTeamFromProjectAndMembers"
                    class="text-[11px] font-bold text-[#0066b3] hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw class="w-3 h-3" :class="{ 'animate-spin': isSyncingTeamFromProject }" />
                    <span>Tarik Developer dari Anggota Aplikasi</span>
                  </button>
                </div>

                <!-- Team Quick-Fill -->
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

                <!-- Document Identity & Demographics Quick-Fill -->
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

              <!-- Completion Summary -->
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

          <!-- Inline Yellow Soft-Warning Confirmation Banner (Before Generate) -->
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
                @click="isAutoDocModalOpen = false"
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
                <span>
                  {{
                    isAutoDocRunning
                      ? 'Memproses...'
                      : 'Mulai Generate'
                  }}
                </span>
              </button>
            </div>
          </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- MODAL: IMPORT DARI DOKUMEN SOLDES (.docx / .pdf) -->
    <SoldesImportModal
      :open="isSoldesImportModalOpen"
      :app-id="appId"
      :version-id="selectedVersionId"
      :application-name="app?.application_name || ''"
      :version-number="currentVersion?.version_number || '1.0.0'"
      :existing-feature-names="(sectionsData?.features || []).map((f: any) => f.feature_name)"
      @close="isSoldesImportModalOpen = false"
      @applied="handleSoldesApplied"
    />

  </div>
</template>
