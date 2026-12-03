<script setup lang="ts">
import {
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
  ArrowLeftRight,
} from 'lucide-vue-next'
import StatusBadge from '~/components/ui/StatusBadge.vue'
import EmptyState from '~/components/ui/EmptyState.vue'
import ImageUpload from '~/components/ui/ImageUpload.vue'
import ConfirmModal from '~/components/ui/ConfirmModal.vue'
import { assetUrl } from '~/composables/useApi'
import {
  useFormValidation,
  validateRequired,
  validateMinMax,
  validateSemVer,
  validateUrl,
  validateFile,
  ALLOWED_IMAGE_MIMES,
  MAX_IMAGE_SIZE_MB,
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
import VersionDiffBanner from '~/components/sections/VersionDiffBanner.vue'
import MindmapSection from '~/components/sections/MindmapSection.vue'
import DetailSkeleton from '~/components/skeletons/DetailSkeleton.vue'
import VerificationSection from '~/components/sections/VerificationSection.vue'
import type { AppMemberItem } from '~/components/applications/AppMembersModal.vue'

const route = useRoute()
const { fetchApi } = useApi()
const { user, isSuperAdmin, hasPermission } = useAuth()
const { setApplicationBreadcrumb } = useBreadcrumbs()

const appId = computed(() => route.params.id as string)

const app = ref<any>(null)
const selectedVersionId = ref<string>('')
const compareVersionId = ref<string>('')
const versionDiff = ref<any>(null)
const isLoadingDiff = ref(false)
let diffReqSeq = 0

const comparableVersions = computed(() => {
  return (app.value?.all_versions || []).filter((v: any) => v.id !== selectedVersionId.value)
})

const getTabDiffCount = (tabId: string): number => {
  const s = versionDiff.value?.summary?.by_section?.[tabId]
  if (!s) return 0
  return (s.added || 0) + (s.modified || 0) + (s.removed || 0)
}

const loadVersionDiff = async () => {
  if (!appId.value || !selectedVersionId.value || !compareVersionId.value) {
    versionDiff.value = null
    return
  }
  if (compareVersionId.value === selectedVersionId.value) {
    compareVersionId.value = ''
    versionDiff.value = null
    return
  }

  const seq = ++diffReqSeq
  isLoadingDiff.value = true
  try {
    const res = await fetchApi<any>(
      `/applications/${appId.value}/versions/compare?base=${encodeURIComponent(compareVersionId.value)}&target=${encodeURIComponent(selectedVersionId.value)}`
    )
    if (seq === diffReqSeq) {
      versionDiff.value = res.data || null
    }
  } catch (err: any) {
    if (seq === diffReqSeq) {
      versionDiff.value = null
      toast.error('Gagal Membandingkan Versi', err?.message || 'Tidak dapat menghitung perbedaan antar versi.')
    }
  } finally {
    if (seq === diffReqSeq) {
      isLoadingDiff.value = false
    }
  }
}

const swapCompareVersions = () => {
  if (!compareVersionId.value || !selectedVersionId.value) return
  const prevTarget = selectedVersionId.value
  selectedVersionId.value = compareVersionId.value
  compareVersionId.value = prevTarget
}

watch([selectedVersionId, compareVersionId], ([target, base]) => {
  if (!base || !target) {
    versionDiff.value = null
    return
  }
  if (base === target) {
    compareVersionId.value = ''
    versionDiff.value = null
    return
  }
  loadVersionDiff()
})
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
const membersInitialSubModal = ref<'add' | null>(null)
const membersInitialRemoveTarget = ref<AppMemberItem | null>(null)

const openManageMembersModal = () => {
  membersInitialSubModal.value = null
  membersInitialRemoveTarget.value = null
  isManageMembersOpen.value = true
}

const openAddAppMemberModal = () => {
  membersInitialSubModal.value = 'add'
  membersInitialRemoveTarget.value = null
  isManageMembersOpen.value = true
}

const openRemoveMemberModal = (member: AppMemberItem) => {
  membersInitialSubModal.value = null
  membersInitialRemoveTarget.value = member
  isManageMembersOpen.value = true
}

const closeManageMembersModal = () => {
  isManageMembersOpen.value = false
  membersInitialSubModal.value = null
  membersInitialRemoveTarget.value = null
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
  approval_tier_target: 'PIC_PROJECT',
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
const editingSectionItem = ref<Record<string, any> | null>(null)
const editAppValidation = useFormValidation()
const cloneValidation = useFormValidation()
const appActionValidation = useFormValidation()
const flowValidation = useFormValidation()
const screenValidation = useFormValidation()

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
      const prevVersionId = selectedVersionId.value
      // Prioritaskan version_id atau version dari URL query jika ada
      const queryVersionId = (route.query.version_id || route.query.version) as string
      if (queryVersionId && app.value.all_versions.some((v: any) => v.id === queryVersionId)) {
        selectedVersionId.value = queryVersionId
      } else if (!selectedVersionId.value || !app.value.all_versions.some((v: any) => v.id === selectedVersionId.value)) {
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

      // Only fetch sections directly if selectedVersionId didn't change (otherwise watcher handles it)
      if (selectedVersionId.value === prevVersionId) {
        await loadSections()
      }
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

// Watch route.params.id so navigating /applications/A -> /applications/B reloads cleanly
watch(
  () => route.params.id,
  (newId, oldId) => {
    if (newId && newId !== oldId) {
      selectedVersionId.value = ''
      loadApp()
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

const {
  isCheckingIntegrity,
  tamperWarning,
  resetIntegrityCheck,
  checkIntegrityForTier,
  setTamperWarningFromError,
} = useApprovalIntegrityCheck()

const openApproveAction = () => {
  appActionType.value = 'APPROVED'
  appActionComments.value = ''
  appActionError.value = ''
  appActionValidation.clearErrors()
  showAppActionModal.value = true
  checkIntegrityForTier(
    currentVersion.value?.id,
    pendingApprovalItem.value?.approval_progress?.current_pending_tier
  )
}

const openRejectAction = () => {
  appActionType.value = 'REJECTED'
  appActionComments.value = ''
  appActionError.value = ''
  appActionValidation.clearErrors()
  resetIntegrityCheck()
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
    if (appActionType.value === 'APPROVED' && setTamperWarningFromError(err)) {
      appActionError.value = ''
    } else {
      appActionError.value = appActionValidation.applyServerValidationErrors(err) || 'Gagal memproses aksi persetujuan.'
    }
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
  if (currentTier === 'PIC_PROJECT') {
    return item.application?.pic_project_id === user.value?.id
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

const ALL_TIERS = ['PIC', 'PIC_PROJECT', 'MANAGER', 'VP']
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
  editAppForm.approval_tier_target = app.value?.approval_tier_target || 'PIC_PROJECT'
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

// Section Editor open/edit triggers (modal lives in SectionEditorModal.vue)
const openEditItemModal = (tab: string, item: Record<string, any>) => {
  activeTab.value = tab
  editingSectionItem.value = item
  isEditSectionOpen.value = true
}

const openSectionEditor = () => {
  editingSectionItem.value = null
  isEditSectionOpen.value = true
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

const openDeleteSectionItem = (target: NonNullable<typeof itemToDelete.value>) => {
  itemToDelete.value = target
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
    if (proj.pic_project?.name && !hasEntry('Lead Coordinator', proj.pic_project.name)) {
      existingList.push({ role: 'Lead Coordinator', name: proj.pic_project.name, contact: proj.pic_project.email || undefined })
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
  autoDocModalTab.value = initialTab === 'source_code' ? 'source_code' : 'sections'
  isAutoDocModalOpen.value = true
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

const handleConfirmDeleteSectionItem = async () => {
  if (!itemToDelete.value || !selectedVersionId.value) return
  isDeletingSectionItem.value = true
  deleteSectionItemError.value = ''

  const vId = selectedVersionId.value
  const basePath = `/applications/${appId.value}/versions/${vId}`

  const DELETE_TARGET: Record<string, { path: (i: any) => string; label: string }> = {
    link: { path: (i) => `links/${i.id}`, label: 'Tautan' },
    architecture: { path: (i) => `architecture/${i.id}`, label: 'Layer arsitektur' },
    role: { path: (i) => `roles/${i.id}`, label: 'Peran' },
    feature: { path: (i) => `features/${i.id}`, label: 'Fitur' },
    tech_stack: { path: (i) => `tech-stacks/${i.id}`, label: 'Stack teknologi' },
    history: { path: (i) => `history/${i.id}`, label: 'Riwayat' },
    team: { path: (i) => `team/${i.id}`, label: 'Anggota tim' },
    document: { path: (i) => `documents/${i.id}`, label: 'Berkas dokumen' },
    feature_flow: { path: (i) => `features/${i.featureId}/flows/${i.id}`, label: 'Activity Diagram' },
    feature_screen: { path: (i) => `features/${i.featureId}/screens/${i.id}`, label: 'Mockup layar' },
  }

  try {
    const target = DELETE_TARGET[itemToDelete.value.type]
    if (target) {
      await fetchApi<any>(`${basePath}/${target.path(itemToDelete.value)}`, { method: 'DELETE' })
      successMessage.value = `${target.label} "${itemToDelete.value.name}" berhasil dihapus.`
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
    case 'feature_flow': return 'Activity Diagram'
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
    successMessage.value = `Activity Diagram "${flowForm.flow_name}" berhasil ditambahkan.`
    isAddFlowModalOpen.value = false
    await loadSections()
  } catch (err: any) {
    flowModalError.value = flowValidation.applyServerValidationErrors(err) || 'Gagal menambahkan Activity Diagram.'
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
const canManageMembers = computed(() => {
  if (isSuperAdmin.value) return true
  if (hasPermission('APPLICATION_ASSIGN_USER')) return true
  if (app.value?.pic?.id && user.value?.id && app.value.pic.id === user.value.id) return true
  return Boolean(app.value?.user_access?.can_manage_members)
})

const { setPageTourContext, clearPageTourContext, useAutoTourOnReady } = useProductTour()
const appTourContext = computed(() => ({
  appUserAccess: app.value?.user_access ?? null,
  versionStatus: currentVersion.value?.status ?? null,
  isVersionEditable: isVersionEditable.value,
  canSubmit: canSubmit.value,
  canCreateNewVersion: canCreateNewVersion.value,
}))

watch(
  appTourContext,
  (ctx) => {
    setPageTourContext(ctx)
  },
  { immediate: true, deep: true }
)

useAutoTourOnReady('application-detail', () => !isLoadingApp.value && Boolean(app.value), () => appTourContext.value)

onMounted(loadApp)
onUnmounted(clearPageTourContext)
</script>

<template>
  <div class="page pb-12">
    <!-- Quick Mindmap Shortcut -->
    <div class="mb-4 flex items-center justify-end">
      <button
        type="button"
        data-tour="app-mindmap-btn"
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
              data-tour="app-members-btn"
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
        <div data-tour="app-version-panel" class="flex flex-col gap-2.5 rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4 shrink-0 sm:min-w-[280px] shadow-2xs">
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

          <!-- Compare Version Select Box (Highlight Diff vs Base Version) -->
          <div v-if="comparableVersions.length > 0" class="pt-1 border-t border-slate-200/70 space-y-1.5">
            <span class="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Bandingkan Dengan
            </span>
            <div class="flex items-center gap-1.5">
              <select
                v-model="compareVersionId"
                aria-label="Pilih versi pembanding"
                class="h-9 flex-1 min-w-0 rounded-xl border border-slate-200 bg-white px-2.5 font-mono text-xs font-semibold text-slate-700 shadow-2xs outline-none focus:border-[#0066b3]"
              >
                <option value="">Tidak dibandingkan</option>
                <option
                  v-for="v in comparableVersions"
                  :key="v.id"
                  :value="v.id"
                >
                  v{{ v.version_number }} ({{ v.status }})
                </option>
              </select>
              <button
                v-if="compareVersionId"
                type="button"
                @click="swapCompareVersions"
                class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:border-[#0066b3] hover:text-[#0066b3] transition cursor-pointer"
                title="Tukar versi pembanding dan target"
                aria-label="Tukar versi pembanding dan target"
              >
                <ArrowLeftRight class="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <!-- Submit Review Button -->
          <button
            v-if="canSubmit"
            data-tour="app-submit-btn"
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
            data-tour="app-clone-btn"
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
                    class="h-8 w-8 rounded-full ring-2 ring-white text-[10px] font-bold grid place-items-center shadow-xs shrink-0"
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
              data-tour="app-soldes-btn"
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
              data-tour="app-autodoc-btn"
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
          data-tour="app-sections-tabs"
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
            class="relative inline-flex items-center gap-1.5 px-4 py-2.5 text-sm whitespace-nowrap rounded-t-xl transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0066b3] motion-reduce:transition-none"
            :class="activeTab === t.id
              ? 'z-10 bg-white text-[#0066b3] font-bold border border-slate-200/90 border-b-0 shadow-[0_-4px_12px_-4px_rgba(7,43,94,0.08)]'
              : 'text-slate-500 font-medium border border-transparent hover:text-slate-800 hover:bg-white/65'"
          >
            <span
              v-if="activeTab === t.id"
              class="pointer-events-none absolute inset-x-0 top-0 h-[3px] rounded-t-xl bg-[#0066b3]"
              aria-hidden="true"
            ></span>
            <span>{{ t.label }}</span>
            <span
              v-if="compareVersionId && getTabDiffCount(t.id) > 0"
              class="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200"
              :title="`${getTabDiffCount(t.id)} perubahan pada seksi ini`"
            >
              {{ getTabDiffCount(t.id) }}
            </span>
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
              title="Tarik otomatis VP, Manager, PIC Project, PIC, dan Anggota Aplikasi ke daftar Tim Section 9"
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
            <!-- Version Diff Highlight Banner (Visible when Compare Version is selected) -->
            <VersionDiffBanner
              v-if="compareVersionId && (versionDiff || isLoadingDiff)"
              :diff="versionDiff"
              :activeTab="activeTab"
              :loading="isLoadingDiff"
              :tabs="tabs"
              @select-tab="(tabId) => { activeTab = tabId }"
              @clear="compareVersionId = ''"
            />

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
              <div v-show="activeTab === 'information'"><InformationSection :information="sectionsData.information" :app="app" :sections-data="sectionsData" :current-version="currentVersion" :editable="isVersionEditable" @edit="openSectionEditor" /></div>
              <div v-show="activeTab === 'links'"><LinksSection :links="sectionsData.links || []" :editable="isVersionEditable" @edit="(item) => openEditItemModal('links', item)" @delete="(l) => openDeleteSectionItem({ type: 'link', id: l.id, name: l.label, description: l.url })" /></div>
              <div v-show="activeTab === 'roles'">
                <RolesSection
                  :roles="sectionsData.roles || []"
                  :features="sectionsData.features || []"
                  :attachments="sectionsData.role_use_cases || []"
                  :uploading="isUploadingRoleUseCases"
                  :editable="isVersionEditable"
                  @add-role="openSectionEditor"
                  @edit="(item) => openEditItemModal('roles', item)"
                  @delete="(r) => openDeleteSectionItem({ type: 'role', id: r.id, name: r.role_name, description: r.access_level || r.description })"
                  @select-feature="activeTab = 'features'"
                  @upload-attachments="handleUploadRoleUseCases"
                  @delete-attachment="handleDeleteRoleUseCase"
                />
              </div>
              <div v-show="activeTab === 'features'"><FeaturesSection :features="sectionsData.features || []" :editable="isVersionEditable" @edit-feature="(item) => openEditItemModal('features', item)" @delete-feature="(f) => openDeleteSectionItem({ type: 'feature', id: f.id, name: f.feature_name, description: f.description })" @add-flow="openAddFlowModal" @delete-flow="({ feature, flow }) => openDeleteSectionItem({ type: 'feature_flow', id: flow.id, featureId: feature.id, name: flow.flow_name, description: `Activity Diagram (${flow.flow_type}) pada fitur ${feature.feature_name}` })" @add-screen="openAddScreenModal" @delete-screen="({ feature, screen }) => openDeleteSectionItem({ type: 'feature_screen', id: screen.id, featureId: feature.id, name: screen.screen_name, description: `Mockup layar pada fitur ${feature.feature_name}` })" /></div>
              <div v-show="activeTab === 'architecture'">
                <ArchitectureSection
                  :architecture="sectionsData.architecture || []"
                  :diagrams="sectionsData.architecture_diagrams || []"
                  :uploading="isUploadingArchDiagrams"
                  :editable="isVersionEditable"
                  @add-layer="openSectionEditor"
                  @edit="(item) => openEditItemModal('architecture', item)"
                  @delete="(a) => openDeleteSectionItem({ type: 'architecture', id: a.id, name: `Layer ${a.layer_order}: ${a.layer_name}`, description: a.description || a.layer_type })"
                  @upload-diagrams="handleUploadArchDiagrams"
                  @delete-diagram="handleDeleteArchDiagram"
                />
              </div>
              <div v-show="activeTab === 'tech_stacks'"><TechStacksSection :techStacks="sectionsData.tech_stacks || []" :editable="isVersionEditable" @edit="(item) => openEditItemModal('tech_stacks', item)" @delete="(t) => openDeleteSectionItem({ type: 'tech_stack', id: t.id, name: t.technology_name, description: `${t.category} - ${t.value || ''}` })" /></div>
              <div v-show="activeTab === 'history'"><HistorySection :history="sectionsData.history || []" :editable="isVersionEditable" @edit="(item) => openEditItemModal('history', item)" @delete="(h) => openDeleteSectionItem({ type: 'history', id: h.id, name: h.title, description: h.description })" /></div>
              <div v-show="activeTab === 'team'"><TeamSection :team="sectionsData.team || []" :editable="isVersionEditable" @edit="(item) => openEditItemModal('team', item)" @delete="(m) => openDeleteSectionItem({ type: 'team', id: m.id, name: m.name, description: `${m.role} (${m.contact || '-'})` })" /></div>
              <div v-show="activeTab === 'documents'">
                <DocumentsSection
                  :appId="appId"
                  :versionId="selectedVersionId"
                  :documents="sectionsData.documents || []"
                  :editable="isVersionEditable"
                  @delete="(d) => openDeleteSectionItem({ type: 'document', id: d.id, name: d.document_name, description: d.file_name })"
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
                  <option value="PIC_PROJECT">PIC Project</option>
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

    <!-- MODAL: SECTION CONTENT EDITOR (Lazy-Loaded) -->
    <LazyApplicationsSectionEditorModal
      v-if="isEditSectionOpen"
      :open="isEditSectionOpen"
      :app-id="appId"
      :version-id="selectedVersionId"
      :active-tab="activeTab"
      :tab-label="tabs.find((t) => t.id === activeTab)?.label"
      :editing-item="editingSectionItem"
      :sections-data="sectionsData"
      :app-division="app?.division || ''"
      @close="isEditSectionOpen = false; editingSectionItem = null"
      @saved="loadSections"
    />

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
    <ConfirmModal
      :open="isDeleteAppModalOpen"
      title="Hapus Aplikasi"
      confirm-label="Ya, Hapus Aplikasi"
      loading-label="Menghapus..."
      :loading="isDeletingApp"
      @close="isDeleteAppModalOpen = false"
      @confirm="handleConfirmDeleteApp"
    >
      <p>
        Apakah Anda yakin ingin menghapus aplikasi <strong class="text-slate-800">"{{ app?.application_name }}"</strong>? Tindakan ini akan menghapus seluruh data draf dan riwayat dokumentasi aplikasi ini.
      </p>
    </ConfirmModal>

    <!-- ============================================================= -->
    <!-- MODAL: CONFIRM DELETE DRAFT VERSION -->
    <!-- ============================================================= -->
    <ConfirmModal
      :open="isDeleteDraftModalOpen"
      title="Batalkan & Hapus Draf Versi"
      confirm-label="Ya, Hapus Draf Versi"
      loading-label="Menghapus Draf..."
      :loading="isDeletingDraft"
      :error="deleteDraftError"
      @close="isDeleteDraftModalOpen = false"
      @confirm="handleConfirmDeleteDraft"
    >
      <p>
        Apakah Anda yakin ingin membatalkan dan menghapus draf versi <strong class="text-slate-800">v{{ currentVersion?.version_number }}</strong>? Seluruh draf dokumentasi, unggahan berkas sementara, dan perubahan pada versi ini akan dihapus secara permanen.
      </p>
    </ConfirmModal>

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

          <!-- Integrity Pre-Check & Tamper Warning -->
          <div
            v-if="appActionType === 'APPROVED' && isCheckingIntegrity"
            class="mb-3 p-3 rounded-xl bg-blue-50/70 border border-blue-100 text-xs text-[#0066b3] flex items-center gap-2"
          >
            <Loader2 class="w-4 h-4 animate-spin shrink-0" />
            <span>Memeriksa integritas kriptografi snapshot &amp; berkas dokumen...</span>
          </div>
          <div
            v-else-if="appActionType === 'APPROVED' && tamperWarning"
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
                :disabled="isActingAppAction || (appActionType === 'APPROVED' && (isCheckingIntegrity || Boolean(tamperWarning)))"
                class="button text-xs font-bold text-white flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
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
    <!-- MODAL: KELOLA ANGGOTA APLIKASI (Lazy-Loaded) -->
    <LazyApplicationsAppMembersModal
      v-if="isManageMembersOpen"
      :open="isManageMembersOpen"
      :app-id="appId"
      :application-name="app?.application_name || ''"
      :pic-id="app?.pic?.id || null"
      :members="app?.members || []"
      :can-manage-members="canManageMembers"
      :can-edit-app="canEditApp"
      :user-options="userOptions"
      :initial-sub-modal="membersInitialSubModal"
      :initial-remove-member="membersInitialRemoveTarget"
      @close="closeManageMembersModal"
      @updated="loadApp"
      @load-user-options="loadUserOptions"
    />

    <!-- ============================================================= -->
    <!-- MODAL: HAPUS ITEM DOKUMENTASI (LINKS / ARCHITECTURE) -->
    <!-- ============================================================= -->
    <ConfirmModal
      :open="showDeleteSectionItemModal && Boolean(itemToDelete)"
      :title="`Hapus ${itemToDelete ? itemTypeLabel(itemToDelete.type) : 'Item'}?`"
      subtitle="Item ini akan dihapus dari versi draft aktif."
      max-width="sm"
      confirm-label="Ya, Hapus Item"
      loading-label="Menghapus..."
      :loading="isDeletingSectionItem"
      :error="deleteSectionItemError"
      @close="showDeleteSectionItemModal = false"
      @confirm="handleConfirmDeleteSectionItem"
    >
      <div v-if="itemToDelete" class="p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs space-y-1">
        <div class="flex justify-between items-start gap-2">
          <span class="text-slate-500 font-medium shrink-0">Item:</span>
          <strong class="text-slate-800 text-right truncate">{{ itemToDelete.name }}</strong>
        </div>
        <div v-if="itemToDelete.description" class="flex justify-between items-start gap-2">
          <span class="text-slate-500 font-medium shrink-0">Keterangan:</span>
          <span class="text-slate-600 text-right truncate">{{ itemToDelete.description }}</span>
        </div>
      </div>
    </ConfirmModal>

    <!-- ============================================================= -->
    <!-- MODAL: TAMBAH ACTIVITY DIAGRAM (FLOW) -->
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
              <h3 class="text-base font-bold text-slate-900">Tambah Activity Diagram</h3>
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
                <span>{{ isSubmittingFlow ? 'Menyimpan...' : 'Simpan Activity Diagram' }}</span>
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

    <!-- MODAL: AUTO-GENERATE SDD & UAT (Lazy-Loaded) -->
    <LazyAutoDocModal
      v-if="isAutoDocModalOpen"
      :open="isAutoDocModalOpen"
      :initial-tab="autoDocModalTab"
      :app="app"
      :version-id="selectedVersionId"
      :version-number="currentVersion?.version_number || '1.0.0'"
      :version-status="currentVersion?.status || 'DRAFT'"
      :is-version-editable="isVersionEditable"
      :sections-data="sectionsData"
      :is-syncing-team="isSyncingTeamFromProject"
      @close="isAutoDocModalOpen = false"
      @generated="handleSectionsDocGenerated"
      @sections-updated="loadSections"
      @sync-team="handleSyncTeamFromProjectAndMembers"
      @jump-to-tab="handleJumpToTabFromModal"
    />

    <!-- MODAL: IMPORT DARI DOKUMEN SOLDES (Lazy-Loaded) -->
    <LazyAutoDocSoldesImportModal
      v-if="isSoldesImportModalOpen"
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
