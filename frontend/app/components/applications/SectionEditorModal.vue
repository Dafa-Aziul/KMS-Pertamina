<script setup lang="ts">
import { X, Loader2 } from 'lucide-vue-next'
import {
  useFormValidation,
  validateRequired,
  validateMinMax,
  validateUrl,
  validateFile,
  ALLOWED_DOCUMENT_MIMES,
  ALLOWED_DOCUMENT_EXTENSIONS,
  MAX_DOCUMENT_SIZE_MB,
} from '~/composables/useFormValidation'

const props = defineProps<{
  open: boolean
  appId: string
  versionId: string
  activeTab: string
  tabLabel?: string
  editingItem?: Record<string, any> | null
  sectionsData?: Record<string, any> | null
  appDivision?: string
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'saved'): void
}>()

const { fetchApi } = useApi()
const toast = useToast()

const isSubmittingSection = ref(false)
const sectionEditError = ref('')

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

const editingItemId = computed(() => props.editingItem?.id ? String(props.editingItem.id) : null)

const sectionModalTitle = computed(() => {
  if (editingItemId.value) {
    switch (props.activeTab) {
      case 'about': return 'Edit Ringkasan (About)'
      case 'information': return 'Edit Informasi Umum'
      case 'links': return 'Edit Tautan Referensi'
      case 'roles': return 'Edit Peran Aplikasi (Role)'
      case 'features': return 'Edit Fitur Aplikasi'
      case 'architecture': return 'Edit Layer Arsitektur'
      case 'tech_stacks': return 'Edit Stack Teknologi'
      case 'history': return 'Edit Riwayat Pengembangan'
      case 'team': return 'Edit Anggota Tim Pengembang'
      default: return 'Edit Item Dokumentasi'
    }
  }

  switch (props.activeTab) {
    case 'about': return 'Edit Ringkasan (About)'
    case 'information': return 'Edit Informasi Umum'
    case 'links': return 'Tambah Tautan Referensi'
    case 'roles': return 'Tambah Peran Aplikasi (Role)'
    case 'features': return 'Tambah Fitur Aplikasi'
    case 'architecture': return 'Tambah Layer Arsitektur'
    case 'tech_stacks': return 'Tambah Stack Teknologi'
    case 'history': return 'Tambah Riwayat Pengembangan'
    case 'team': return 'Tambah Anggota Tim Pengembang'
    case 'documents': return 'Unggah Dokumen Teknis'
    default: return `Edit Seksi: ${props.tabLabel || ''}`
  }
})

const EDIT_ITEM_HANDLERS: Record<string, (item: Record<string, any>) => void> = {
  links: (item) => {
    linkForm.title = item.label || ''
    linkForm.url = item.url || ''
    linkForm.type = item.link_type || 'REPOSITORY'
  },
  roles: (item) => {
    roleForm.role_name = item.role_name || ''
    roleForm.access_level = item.access_level || ''
    roleForm.description = item.description || ''
  },
  features: (item) => {
    featureForm.feature_name = item.feature_name || ''
    featureForm.description = item.description || ''
    featureForm.build_date = item.build_date ? String(item.build_date).split('T')[0] || '' : ''
    featureForm.role_ids = Array.isArray(item.roles) ? item.roles.map((r: any) => r.id) : []
  },
  architecture: (item) => {
    archLayerForm.layer_order = item.layer_order || 1
    archLayerForm.layer_name = item.layer_name || ''
    archLayerForm.layer_type = item.layer_type || 'Software Component'
    archLayerForm.description = item.description || ''
    archLayerForm.technologies = ''
  },
  tech_stacks: (item) => {
    techStackForm.category = item.category || 'FRONTEND'
    techStackForm.stack_name = item.technology_name || ''
    techStackForm.version = item.value || ''
    techStackForm.description = ''
  },
  history: (item) => {
    historyForm.title = item.title || ''
    historyForm.description = item.description || ''
    historyForm.history_date = item.history_date ? String(item.history_date).split('T')[0] || '' : ''
  },
  team: (item) => {
    teamForm.name = item.name || ''
    const matchedRole = PREMCO_TEAM_ROLES.find(
      (r) => r !== 'Lainnya' && r.toLowerCase() === String(item.role || '').trim().toLowerCase()
    )
    teamForm.role = matchedRole || 'Lainnya'
    teamForm.custom_role = matchedRole ? '' : String(item.role || '')
    teamForm.contact = item.contact || ''
  },
}

const OPEN_SECTION_HANDLERS: Record<string, (cur: Record<string, any>) => void> = {
  about: (cur) => {
    aboutForm.overview = cur.about?.overview || ''
    aboutForm.objective = cur.about?.objective || ''
    aboutForm.target_user = cur.about?.target_user || ''
  },
  information: (cur) => {
    const inf = cur.information || {}
    infoForm.status = inf.status || 'ACTIVE'
    infoForm.first_developed = inf.first_developed ? String(inf.first_developed).split('T')[0] || '' : ''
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
    infoForm.business_requestor = inf.business_requestor || props.appDivision || ''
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
  },
  links: () => {
    linkForm.title = ''
    linkForm.url = ''
    linkForm.type = 'REPOSITORY'
  },
  tech_stacks: () => {
    techStackForm.category = 'FRONTEND'
    techStackForm.stack_name = ''
    techStackForm.version = ''
    techStackForm.description = ''
  },
  architecture: (cur) => {
    archLayerForm.layer_order = (cur.architecture?.length || 0) + 1
    archLayerForm.layer_name = ''
    archLayerForm.layer_type = 'Software Component'
    archLayerForm.description = ''
    archLayerForm.technologies = ''
  },
  roles: () => {
    roleForm.role_name = ''
    roleForm.access_level = ''
    roleForm.description = ''
  },
  features: () => {
    featureForm.feature_name = ''
    featureForm.description = ''
    featureForm.build_date = ''
    featureForm.role_ids = []
  },
  history: () => {
    historyForm.title = ''
    historyForm.description = ''
    historyForm.history_date = new Date().toISOString().split('T')[0] || ''
  },
  team: () => {
    teamForm.name = ''
    teamForm.role = 'Developer'
    teamForm.custom_role = ''
    teamForm.contact = ''
  },
  documents: () => {
    documentForm.document_name = ''
    documentForm.category = 'FSD'
    documentForm.version_number = '1.0.0'
    documentForm.summary = ''
    documentForm.file = null
  },
}

const initEditor = () => {
  sectionEditError.value = ''
  sectionValidation.clearErrors()
  if (props.editingItem) {
    EDIT_ITEM_HANDLERS[props.activeTab]?.(props.editingItem)
  } else {
    OPEN_SECTION_HANDLERS[props.activeTab]?.(props.sectionsData || {})
  }
}

watch(
  () => [props.open, props.activeTab, props.editingItem] as const,
  ([isOpen]) => {
    if (isOpen) initEditor()
  },
  { immediate: true }
)

const checkField = (field: string, err: string | null) => {
  if (err) sectionValidation.setFieldError(field, err)
}

const SECTION_VALIDATORS: Record<string, () => void> = {
  about: () => {
    checkField('overview', validateMinMax(aboutForm.overview, 'Ringkasan sistem (Overview)', 5, undefined, true))
    checkField('objective', validateMinMax(aboutForm.objective, 'Tujuan aplikasi (Objective)', 5, undefined, true))
    checkField('target_user', validateMinMax(aboutForm.target_user, 'Target pengguna', 3, undefined, true))
  },
  information: () => {
    checkField('status', validateMinMax(infoForm.status, 'Status operasional', 1, 50, false))
    const fdTrimmed = infoForm.first_developed.trim()
    if (fdTrimmed && !/^\d{4}(-\d{2}(-\d{2})?)?$/.test(fdTrimmed)) {
      sectionValidation.setFieldError('first_developed', 'Format harus YYYY atau YYYY-MM-DD.')
    }
    checkField('total_users', validateMinMax(infoForm.total_users, 'Estimasi total pengguna', 1, 50, false))
    checkField('developer', validateMinMax(infoForm.developer, 'Pengembang / Vendor utama', 1, 150, false))
  },
  links: () => {
    checkField('label', validateMinMax(linkForm.title, 'Judul link', 2, 100, true))
    checkField('url', validateUrl(linkForm.url, true) || (linkForm.url.trim().length > 255 ? 'URL maksimal 255 karakter.' : null))
    checkField('link_type', validateMinMax(linkForm.type, 'Kategori link', 2, 50, true))
  },
  architecture: () => {
    const orderNum = Number(archLayerForm.layer_order)
    if (!Number.isInteger(orderNum) || orderNum < 1) {
      sectionValidation.setFieldError('layer_order', 'Urutan layer minimal 1.')
    }
    checkField('layer_name', validateMinMax(archLayerForm.layer_name, 'Nama layer arsitektur', 2, 100, true))
  },
  tech_stacks: () => {
    checkField('category', validateMinMax(techStackForm.category, 'Kategori stack', 2, 100, true))
    checkField('technology_name', validateMinMax(techStackForm.stack_name, 'Nama teknologi', 1, 100, true))
  },
  roles: () => {
    checkField('role_name', validateMinMax(roleForm.role_name, 'Nama peran', 2, 100, true))
    checkField('access_level', validateMinMax(roleForm.access_level, 'Level akses', 0, 100, false))
  },
  features: () => {
    checkField('feature_name', validateMinMax(featureForm.feature_name, 'Nama fitur', 2, 150, true))
    checkField('description', validateMinMax(featureForm.description, 'Deskripsi fitur', 3, undefined, true))
  },
  history: () => {
    checkField('title', validateMinMax(historyForm.title, 'Judul riwayat', 2, 150, true))
    checkField('history_date', validateRequired(historyForm.history_date, 'Tanggal riwayat'))
    checkField('description', validateMinMax(historyForm.description, 'Deskripsi perubahan', 3, undefined, true))
  },
  team: () => {
    checkField('name', validateMinMax(teamForm.name, 'Nama pengembang', 2, 150, true))
    const effectiveRole = teamForm.role === 'Lainnya' ? teamForm.custom_role : teamForm.role
    checkField('role', validateMinMax(effectiveRole, 'Peran / Jabatan tim', 2, 100, true))
    checkField('contact', validateMinMax(teamForm.contact, 'Kontak / Email', 0, 150, false))
  },
  documents: () => {
    checkField(
      'file',
      validateFile(documentForm.file, {
        required: true,
        allowedTypes: ALLOWED_DOCUMENT_MIMES,
        allowedExtensions: ALLOWED_DOCUMENT_EXTENSIONS,
        maxSizeMb: MAX_DOCUMENT_SIZE_MB,
        label: 'Berkas dokumen',
      })
    )
    checkField('document_name', validateMinMax(documentForm.document_name, 'Nama dokumen', 2, 150, true))
    checkField('category', validateMinMax(documentForm.category, 'Kategori dokumen', 2, 100, true))
    checkField('version_number', validateMinMax(documentForm.version_number, 'Versi dokumen', 0, 30, false))
  },
}

const validateSectionForm = (): boolean => {
  sectionValidation.clearErrors()
  SECTION_VALIDATORS[props.activeTab]?.()
  return !sectionValidation.hasErrors.value
}

const saveListSection = async (
  basePath: string,
  endpoint: string,
  existingList: Record<string, any>[],
  payload: Record<string, unknown>,
  mapExisting: (item: Record<string, any>) => Record<string, unknown>,
  updateMsg: string,
  createMsg: string,
  includeIdOnUpdate = false
) => {
  if (editingItemId.value) {
    const items = existingList.map((item) =>
      item.id === editingItemId.value
        ? (includeIdOnUpdate ? { id: item.id, ...payload } : payload)
        : mapExisting(item)
    )
    await fetchApi<unknown>(`${basePath}/${endpoint}`, { method: 'PUT', body: { items } })
    return updateMsg
  }
  await fetchApi<unknown>(`${basePath}/${endpoint}`, { method: 'POST', body: payload })
  return createMsg
}

const normalizeFirstDeveloped = (raw: string): string | null => {
  const trimmed = raw.trim()
  if (!trimmed) return null
  if (/^\d{4}$/.test(trimmed)) return `${trimmed}-01-01`
  if (/^\d{4}-\d{2}$/.test(trimmed)) return `${trimmed}-01`
  return trimmed
}

const SECTION_SAVERS: Record<string, (basePath: string) => Promise<string>> = {
  about: async (basePath) => {
    await fetchApi<unknown>(`${basePath}/about`, {
      method: 'PUT',
      body: {
        overview: aboutForm.overview.trim(),
        objective: aboutForm.objective.trim(),
        target_user: aboutForm.target_user.trim(),
      },
    })
    return 'Dokumentasi About berhasil diperbarui.'
  },
  information: async (basePath) => {
    await fetchApi<unknown>(`${basePath}/information`, {
      method: 'PUT',
      body: {
        status: infoForm.status || null,
        first_developed: normalizeFirstDeveloped(infoForm.first_developed),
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
    return 'Informasi umum & metadata standar PREMCO berhasil disimpan.'
  },
  links: (basePath) =>
    saveListSection(
      basePath,
      'links',
      props.sectionsData?.links || [],
      { link_type: linkForm.type, label: linkForm.title.trim(), url: linkForm.url.trim() },
      (i) => ({ link_type: i.link_type, label: i.label, url: i.url }),
      'Tautan rujukan berhasil diperbarui.',
      'Link rujukan baru berhasil ditambahkan.'
    ),
  tech_stacks: (basePath) =>
    saveListSection(
      basePath,
      'tech-stacks',
      props.sectionsData?.tech_stacks || [],
      {
        category: techStackForm.category,
        technology_name: techStackForm.stack_name.trim(),
        value: techStackForm.version.trim() || undefined,
      },
      (i) => ({ category: i.category, technology_name: i.technology_name, value: i.value || undefined }),
      'Komponen stack teknologi berhasil diperbarui.',
      'Komponen stack teknologi berhasil ditambahkan.'
    ),
  architecture: (basePath) =>
    saveListSection(
      basePath,
      'architecture',
      props.sectionsData?.architecture || [],
      {
        layer_order: Number(archLayerForm.layer_order) || 1,
        layer_name: archLayerForm.layer_name.trim(),
        layer_type: archLayerForm.layer_type?.trim() || 'Software Component',
        description: archLayerForm.description?.trim() || undefined,
      },
      (i) => ({
        layer_order: Number(i.layer_order) || 1,
        layer_name: i.layer_name,
        layer_type: i.layer_type || 'Software Component',
        description: i.description || undefined,
      }),
      'Lapisan arsitektur berhasil diperbarui.',
      'Lapisan arsitektur sistem berhasil ditambahkan.'
    ),
  roles: (basePath) =>
    saveListSection(
      basePath,
      'roles',
      props.sectionsData?.roles || [],
      {
        role_name: roleForm.role_name.trim(),
        access_level: roleForm.access_level.trim() || undefined,
        description: roleForm.description.trim() || undefined,
      },
      (i) => ({
        id: i.id,
        role_name: i.role_name,
        access_level: i.access_level || undefined,
        description: i.description || undefined,
      }),
      'Peran aplikasi berhasil diperbarui.',
      'Peran aplikasi baru berhasil ditambahkan.',
      true
    ),
  features: async (basePath) => {
    const isEdit = Boolean(editingItemId.value)
    await fetchApi<unknown>(isEdit ? `${basePath}/features/${editingItemId.value}` : `${basePath}/features`, {
      method: isEdit ? 'PUT' : 'POST',
      body: {
        feature_name: featureForm.feature_name.trim(),
        description: featureForm.description.trim(),
        build_date: featureForm.build_date || undefined,
        role_ids: isEdit ? featureForm.role_ids : (featureForm.role_ids.length ? featureForm.role_ids : undefined),
      },
    })
    return isEdit ? 'Fitur aplikasi berhasil diperbarui.' : 'Fitur aplikasi baru berhasil ditambahkan.'
  },
  history: (basePath) =>
    saveListSection(
      basePath,
      'history',
      props.sectionsData?.history || [],
      {
        history_date: historyForm.history_date,
        title: historyForm.title.trim(),
        description: historyForm.description.trim(),
      },
      (i) => ({
        history_date: i.history_date ? String(i.history_date).split('T')[0] : i.history_date,
        title: i.title,
        description: i.description,
      }),
      'Riwayat pengembangan berhasil diperbarui.',
      'Riwayat rilis aplikasi berhasil ditambahkan.'
    ),
  team: (basePath) => {
    const effectiveRole = (teamForm.role === 'Lainnya' ? teamForm.custom_role : teamForm.role).trim()
    return saveListSection(
      basePath,
      'team',
      props.sectionsData?.team || [],
      { role: effectiveRole, name: teamForm.name.trim(), contact: teamForm.contact.trim() || undefined },
      (i) => ({ role: i.role, name: i.name, contact: i.contact || undefined }),
      'Anggota tim pengembang berhasil diperbarui.',
      'Anggota tim pengembang berhasil ditambahkan.'
    )
  },
  documents: async (basePath) => {
    if (!documentForm.file) throw new Error('Berkas dokumen wajib dipilih.')
    const formData = new FormData()
    formData.append('file', documentForm.file)
    formData.append('document_name', documentForm.document_name.trim())
    formData.append('category', documentForm.category)
    formData.append('version_number', documentForm.version_number.trim() || '1.0.0')
    if (documentForm.summary.trim()) formData.append('summary', documentForm.summary.trim())
    await fetchApi<unknown>(`${basePath}/documents`, { method: 'POST', body: formData })
    return 'Dokumen teknis berhasil diunggah dengan verifikasi SHA-256.'
  },
}

const handleSaveSection = async () => {
  sectionEditError.value = ''
  if (!validateSectionForm()) return

  isSubmittingSection.value = true
  const basePath = `/applications/${props.appId}/versions/${props.versionId}`

  try {
    const saver = SECTION_SAVERS[props.activeTab]
    if (saver) {
      const msg = await saver(basePath)
      toast.success('Berhasil', msg)
    }
    emit('saved')
    emit('close')
  } catch (err: any) {
    sectionEditError.value = sectionValidation.applyServerValidationErrors(err) || 'Gagal menyimpan konten seksi dokumentasi.'
    toast.error('Gagal Menyimpan Seksi', sectionEditError.value)
  } finally {
    isSubmittingSection.value = false
  }
}
</script>

<template>
  <Teleport to="body">
    <Transition name="kms-modal">
      <div
        v-if="open"
        class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
        @click.self="emit('close')"
      >
        <div class="kms-modal-panel w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl border border-slate-100 max-h-[90vh] overflow-y-auto">
          <div class="flex items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <h3 class="text-base font-bold text-slate-900">
                {{ sectionModalTitle }}
              </h3>
              <p class="text-xs text-slate-500 mt-0.5">Simpan perubahan langsung ke dalam draf versi ini.</p>
            </div>
            <button type="button" @click="emit('close')" class="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer">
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
              <button type="button" @click="emit('close')" class="button button-secondary text-xs cursor-pointer">Batal</button>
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
</template>
