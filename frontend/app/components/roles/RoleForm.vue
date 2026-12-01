<script setup lang="ts">
import {
  ArrowLeft,
  KeyRound,
  ShieldCheck,
  Save,
  Check,
  ChevronDown,
  ChevronUp,
  Info,
  Layers,
  FolderKanban,
  ClipboardCheck,
  FileText,
  Building2,
  GitBranch,
  Lock,
  AlertCircle,
  HelpCircle,
} from 'lucide-vue-next'
import { useFormValidation, validateMinMax } from '~/composables/useFormValidation'

const props = defineProps<{
  mode: 'CREATE' | 'EDIT'
  roleData?: any
  permissionsCatalog: any[]
  isSaving: boolean
  serverError?: unknown
}>()

const emit = defineEmits<{
  (e: 'back'): void
  (e: 'submit', payload: {
    role_name: string
    role_code?: string
    description?: string
    scope_level?: string
    is_active?: boolean
    permission_ids: string[]
  }): void
}>()

// Form Inputs State
const roleCode = ref('')
const roleName = ref('')
const roleDescription = ref('')
const scopeLevel = ref('APPLICATION')
const isActive = ref(true)
const selectedPermIds = ref<string[]>([])
const expandedModules = ref<Record<string, boolean>>({})
const formError = ref('')
const initialFormState = ref('')
const showCancelConfirm = ref(false)

const {
  errors: fieldErrors,
  setFieldError,
  clearFieldError,
  clearErrors,
  hasErrors,
  applyServerValidationErrors,
} = useFormValidation()

watch(
  () => props.serverError,
  (err) => {
    if (err) {
      formError.value = applyServerValidationErrors(err)
    }
  }
)

// Predefined Hierarchical Scopes matching KMS ResourceScopeHelper
const SCOPE_OPTIONS = [
  {
    value: 'APPLICATION',
    label: 'Aplikasi (Application / Assignment Scope)',
    badge: 'App Level',
    desc: 'Akses terbatas pada aplikasi spesifik yang ditugaskan langsung kepada pengguna sebagai PIC atau tim pengembang.',
    example: 'Sesuai untuk peran: PIC Lead Developer, Anak Magang (Intern), atau Kontributor Fitur.',
  },
  {
    value: 'PROJECT',
    label: 'Proyek (Project Scope)',
    badge: 'Project Level',
    desc: 'Akses mencakup seluruh aplikasi dan versi di dalam kontainer proyek yang ditugaskan kepada pengguna.',
    example: 'Sesuai untuk peran: PIC Project atau Koordinator Proyek.',
  },
  {
    value: 'FUNCTION',
    label: 'Divisi / Fungsi (Function Scope)',
    badge: 'Division Level',
    desc: 'Akses mencakup seluruh proyek dan aplikasi di bawah divisi atau fungsi korporat pengguna (misal: IT Digital).',
    example: 'Sesuai untuk peran: Department Manager atau Kepala Departemen.',
  },
  {
    value: 'ENTERPRISE',
    label: 'Korporat (Enterprise / Cross-Functional Scope)',
    badge: 'Enterprise Level',
    desc: 'Akses lintas divisi ke seluruh proyek, aplikasi, dan dokumen arsitektur di seluruh ekosistem KMS Pertamina.',
    example: 'Sesuai untuk peran: Super Administrator, Vice President (VP), atau Corporate Auditor.',
  },
]

const currentScopeInfo = computed(() => {
  return SCOPE_OPTIONS.find((s) => s.value === scopeLevel.value) || SCOPE_OPTIONS[0]
})

// Auto-generate role code on CREATE mode
const generatedRoleCode = computed(() => {
  if (props.mode === 'EDIT') return roleCode.value
  if (roleCode.value.trim()) {
    const clean = roleCode.value.trim().toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_+|_+$/g, '')
    return clean.startsWith('ROLE_') ? clean : `ROLE_${clean}`
  }
  const clean = roleName.value.trim().toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_+|_+$/g, '')
  return clean ? (clean.startsWith('ROLE_') ? clean : `ROLE_${clean}`) : ''
})

// Module Icons Mapping
const getModuleIcon = (moduleName: string) => {
  const upper = (moduleName || '').toUpperCase()
  if (upper.includes('APP')) return Layers
  if (upper.includes('PROJ')) return FolderKanban
  if (upper.includes('APPROV')) return ClipboardCheck
  if (upper.includes('DOC')) return FileText
  if (upper.includes('FUNC')) return Building2
  if (upper.includes('RBAC') || upper.includes('ROLE')) return KeyRound
  if (upper.includes('VERS')) return GitBranch
  return ShieldCheck
}

// Module Formats & Display Labels
const formatModuleName = (mod: string) => {
  const labels: Record<string, string> = {
    APPLICATION: 'Applications & Layanan',
    PROJECT: 'Projects Container',
    APPROVAL: 'Approval & Tata Kelola',
    DOCS: 'Dokumentasi & 10 Seksi Sistem',
    FUNCTION: 'Fungsi / Divisi Korporat',
    RBAC: 'Role & Dynamic PBAC',
    VERSION: 'Versi & Snapshot Dokumen',
  }
  return labels[mod] || mod
}

// Initialize / Populate Form
const initForm = () => {
  formError.value = ''
  clearErrors()
  showCancelConfirm.value = false
  if (props.mode === 'EDIT' && props.roleData) {
    roleCode.value = props.roleData.role_code || ''
    roleName.value = props.roleData.role_name || ''
    roleDescription.value = props.roleData.description || ''
    isActive.value = true

    // Derive scope based on standard KMS roles or custom role
    const code = props.roleData.role_code
    if (code === 'ROLE_SUPER_ADMIN' || code === 'ROLE_VP') {
      scopeLevel.value = 'ENTERPRISE'
    } else if (code === 'ROLE_MANAGER') {
      scopeLevel.value = 'FUNCTION'
    } else if (code === 'ROLE_PIC_PROJECT') {
      scopeLevel.value = 'PROJECT'
    } else {
      scopeLevel.value = 'APPLICATION'
    }

    selectedPermIds.value = (props.roleData.permissions || []).map((p: any) => p.id)
  } else {
    roleCode.value = ''
    roleName.value = ''
    roleDescription.value = ''
    scopeLevel.value = 'APPLICATION'
    isActive.value = true
    selectedPermIds.value = []
  }

  // Expand all modules by default
  const expanded: Record<string, boolean> = {}
  for (const group of props.permissionsCatalog) {
    expanded[group.module] = true
  }
  expandedModules.value = expanded

  // Snapshot initial state for dirty check
  initialFormState.value = JSON.stringify({
    roleCode: roleCode.value,
    roleName: roleName.value,
    desc: roleDescription.value,
    perms: [...selectedPermIds.value].sort(),
  })
}

watch(() => props.roleData, initForm, { immediate: true })

const isDirty = computed(() => {
  const current = JSON.stringify({
    roleCode: roleCode.value,
    roleName: roleName.value,
    desc: roleDescription.value,
    perms: [...selectedPermIds.value].sort(),
  })
  return current !== initialFormState.value
})

const handleCancel = () => {
  if (isDirty.value) {
    showCancelConfirm.value = true
    return
  }
  emit('back')
}

const confirmCancel = () => {
  showCancelConfirm.value = false
  emit('back')
}

// -------------------------------------------------------------
// Checkbox & Indeterminate Logic
// -------------------------------------------------------------
const isPermSelected = (permId: string) => {
  return selectedPermIds.value.includes(permId)
}

const togglePerm = (permId: string) => {
  if (props.roleData?.role_code === 'ROLE_SUPER_ADMIN') return
  if (selectedPermIds.value.includes(permId)) {
    selectedPermIds.value = selectedPermIds.value.filter((id) => id !== permId)
  } else {
    selectedPermIds.value = [...selectedPermIds.value, permId]
  }
}

const getGroupSelectedCount = (group: any) => {
  const perms = group.permissions || []
  return perms.filter((p: any) => selectedPermIds.value.includes(p.id)).length
}

const isGroupAllSelected = (group: any) => {
  const perms = group.permissions || []
  if (!perms.length) return false
  return perms.every((p: any) => selectedPermIds.value.includes(p.id))
}

const isGroupIndeterminate = (group: any) => {
  const count = getGroupSelectedCount(group)
  return count > 0 && count < (group.permissions?.length || 0)
}

const setIndeterminateDirective = (el: any, isIndeterminate: boolean) => {
  if (el) el.indeterminate = isIndeterminate
}

const toggleGroupAll = (group: any) => {
  if (props.roleData?.role_code === 'ROLE_SUPER_ADMIN') return
  const allIds = (group.permissions || []).map((p: any) => p.id)
  const isAll = isGroupAllSelected(group)

  if (isAll) {
    // Deselect all in this module
    selectedPermIds.value = selectedPermIds.value.filter((id) => !allIds.includes(id))
  } else {
    // Select all in this module
    const set = new Set([...selectedPermIds.value, ...allIds])
    selectedPermIds.value = Array.from(set)
  }
}

const toggleAccordion = (moduleName: string) => {
  expandedModules.value[moduleName] = !expandedModules.value[moduleName]
}

// -------------------------------------------------------------
// Total Counts & Summary
// -------------------------------------------------------------
const totalCatalogPerms = computed(() => {
  return props.permissionsCatalog.reduce((acc, g) => acc + (g.permissions?.length || 0), 0)
})

const activeCategoriesCount = computed(() => {
  return props.permissionsCatalog.filter((g) => getGroupSelectedCount(g) > 0).length
})

// -------------------------------------------------------------
// Form Submission
// -------------------------------------------------------------
const handleSubmit = () => {
  formError.value = ''
  clearErrors()

  const nameErr = validateMinMax(roleName.value, 'Nama Role', 2, 100, true)
  if (nameErr) setFieldError('role_name', nameErr)

  if (props.mode === 'CREATE') {
    const codeErr = validateMinMax(generatedRoleCode.value, 'Kode Role', 3, 50, true)
    if (codeErr) setFieldError('role_code', codeErr)
  }

  if (hasErrors.value) return

  const finalCode = props.mode === 'CREATE'
    ? generatedRoleCode.value
    : roleCode.value

  emit('submit', {
    role_name: roleName.value.trim(),
    role_code: props.mode === 'CREATE' ? finalCode : undefined,
    description: roleDescription.value.trim() || undefined,
    scope_level: scopeLevel.value,
    is_active: isActive.value,
    permission_ids: selectedPermIds.value,
  })
}
</script>

<template>
  <div class="space-y-6">
    <!-- Breadcrumb & Page Subheader -->
    <div class="flex items-center justify-between pb-2">
      <div class="flex items-center gap-3">
        <button
          type="button"
          @click="handleCancel"
          class="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 shadow-2xs hover:bg-slate-50 transition"
        >
          <ArrowLeft class="h-3.5 w-3.5" />
          <span>Kembali</span>
        </button>

        <div>
          <h2 class="text-xl font-bold text-slate-900 tracking-tight">
            {{ mode === 'CREATE' ? 'Buat Role Baru' : 'Edit Role' }}
          </h2>
          <p class="text-xs text-slate-500 mt-0.5">
            {{ mode === 'CREATE'
              ? 'Tentukan kode, nama, deskripsi tugas, dan konfigurasi hak akses permission role.'
              : `Perbarui konfigurasi peran dan hak akses dinamis untuk role '${roleData?.role_name}'.` }}
          </p>
        </div>
      </div>
    </div>

    <!-- Alert Error Box if Any -->
    <div
      v-if="formError"
      class="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-800"
    >
      <div class="flex items-center gap-2">
        <AlertCircle class="h-4 w-4 shrink-0 text-red-600" />
        <span>{{ formError }}</span>
      </div>
      <button type="button" @click="formError = ''" class="font-bold text-slate-400 hover:text-slate-600">✕</button>
    </div>

    <!-- MAIN FORM CARD (PREMCO Enterprise Style) -->
    <form novalidate @submit.prevent="handleSubmit" class="rounded-2xl border border-[#eaf1f6] bg-white p-6 md:p-8 shadow-[0_6px_22px_rgba(23,70,111,0.07)] space-y-6">
      <!-- 1. Kode Role (Code *) -->
      <div>
        <label class="block text-sm font-semibold text-slate-700 mb-1.5">
          Kode Role <span class="text-red-500">*</span>
        </label>
        <div class="relative">
          <input
            v-if="mode === 'CREATE'"
            v-model="roleCode"
            type="text"
            :placeholder="generatedRoleCode || 'Contoh: ROLE_INTERNAL_AUDITOR'"
            @input="clearFieldError('role_code')"
            class="w-full h-10 rounded-xl border bg-[#f8fafc] px-3.5 text-sm font-mono font-medium text-slate-800 placeholder:text-slate-400 outline-none transition focus:bg-white focus:ring-2"
            :class="fieldErrors.role_code ? 'border-red-400 focus:border-red-500 focus:ring-red-500/10' : 'border-slate-200 focus:border-[#0066b3] focus:ring-blue-500/10'"
          />
          <input
            v-else
            :value="roleCode"
            disabled
            type="text"
            class="w-full h-10 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-mono font-bold text-slate-500 cursor-not-allowed select-none"
          />
          <Lock v-if="mode === 'EDIT'" class="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
        </div>
        <p v-if="fieldErrors.role_code" class="mt-1 text-[11px] font-medium text-red-600">
          {{ fieldErrors.role_code }}
        </p>
        <p class="text-xs text-slate-400 mt-1">
          <span v-if="mode === 'EDIT'">Kode tidak dapat diubah setelah role dibuat untuk menjaga integritas jejak audit sistem.</span>
          <span v-else>Akan disimpan sebagai: <strong class="font-mono text-[#0066b3]">{{ generatedRoleCode || 'ROLE_...' }}</strong></span>
        </p>
      </div>

      <!-- 2. Nama Role (Name *) -->
      <div>
        <label class="block text-sm font-semibold text-slate-700 mb-1.5">
          Nama Role <span class="text-red-500">*</span>
        </label>
        <input
          v-model="roleName"
          type="text"
          placeholder="Contoh: Internal Auditor Specialist"
          @input="clearFieldError('role_name')"
          class="w-full h-10 rounded-xl border bg-[#f8fafc] px-3.5 text-sm text-slate-800 placeholder:text-slate-400 outline-none transition focus:bg-white focus:ring-2 font-medium"
          :class="fieldErrors.role_name ? 'border-red-400 focus:border-red-500 focus:ring-red-500/10' : 'border-slate-200 focus:border-[#0066b3] focus:ring-blue-500/10'"
        />
        <p v-if="fieldErrors.role_name" class="mt-1 text-[11px] font-medium text-red-600">
          {{ fieldErrors.role_name }}
        </p>
      </div>

      <!-- 3. Deskripsi (Description) -->
      <div>
        <label class="block text-sm font-semibold text-slate-700 mb-1.5">
          Deskripsi
        </label>
        <textarea
          v-model="roleDescription"
          rows="3"
          placeholder="Jelaskan peran tugas dan kewenangan role ini dalam sistem KMS..."
          class="w-full rounded-xl border border-slate-200 bg-[#f8fafc] p-3 text-sm text-slate-800 placeholder:text-slate-400 outline-none transition focus:border-[#0066b3] focus:bg-white focus:ring-2 focus:ring-blue-500/10 font-medium"
        ></textarea>
      </div>

      <!-- 4. Role Level / Scope (PREMCO Reference) -->
      <div>
        <label class="block text-sm font-semibold text-slate-700 mb-1.5">
          Role Level / Scope Akses <span class="text-red-500">*</span>
        </label>
        <select
          v-model="scopeLevel"
          class="w-full h-10 rounded-xl border border-slate-200 bg-[#f8fafc] px-3.5 text-sm font-semibold text-slate-700 outline-none transition focus:border-[#0066b3] focus:bg-white"
        >
          <option v-for="scope in SCOPE_OPTIONS" :key="scope.value" :value="scope.value">
            {{ scope.label }}
          </option>
        </select>

        <!-- Explanatory Scope Callout (Like PREMCO blue notice box) -->
        <div class="mt-2.5 rounded-2xl border border-blue-100 bg-[#f0f7ff] p-4 text-sm text-slate-700 flex items-start gap-3">
          <Info class="h-4 w-4 text-[#0066b3] shrink-0 mt-0.5" />
          <div class="text-xs leading-relaxed">
            <p class="font-bold text-[#004B87]">{{ currentScopeInfo.desc }}</p>
            <p class="text-slate-500 mt-0.5">{{ currentScopeInfo.example }}</p>
          </div>
        </div>
      </div>

      <!-- 5. Status Toggle (Active / Inactive) -->
      <div class="flex items-center gap-3 pt-1">
        <label class="relative inline-flex items-center cursor-pointer">
          <input
            type="checkbox"
            v-model="isActive"
            class="sr-only peer"
          />
          <div
            class="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#00A859]"
          ></div>
        </label>
        <div class="text-sm flex items-center gap-1.5">
          <span class="font-bold text-slate-800">{{ isActive ? 'Aktif' : 'Nonaktif' }}</span>
          <span class="text-slate-400 text-xs font-normal">
            {{ isActive ? '(Peran aktif dapat ditugaskan ke akun pengguna)' : '(Peran ditangguhkan sementara)' }}
          </span>
        </div>
      </div>

      <hr class="border-slate-100 my-6" />

      <!-- 6. PEMILIHAN PERMISSION (SELECT ACTIONS ACCORDION) -->
      <div>
        <div class="mb-4">
          <div class="flex items-center justify-between">
            <h3 class="text-base font-bold text-slate-900 flex items-center gap-2">
              <span>Pilih Aksi & Hak Akses</span>
              <span class="text-red-500">*</span>
            </h3>
            <span class="text-sm font-mono font-bold text-[#0066b3]">
              {{ selectedPermIds.length }} / {{ totalCatalogPerms }} Izin Terpilih
            </span>
          </div>
          <p class="text-xs text-slate-500 mt-0.5">
            Tentukan aksi apa saja yang dapat dilakukan oleh peran ini. Hak akses dikelompokkan secara terstruktur berdasarkan modul KMS.
          </p>
        </div>

        <!-- Super Administrator Wildcard Callout -->
        <div
          v-if="roleData?.role_code === 'ROLE_SUPER_ADMIN'"
          class="mb-6 p-4 rounded-xl border border-purple-200 bg-purple-50 text-xs text-purple-900 flex items-start gap-3"
        >
          <ShieldCheck class="h-5 w-5 text-purple-600 shrink-0 mt-0.5" />
          <div>
            <strong class="font-bold text-sm text-purple-900">Wildcard Access ("*") Penuh Dilindungi</strong>
            <p class="mt-1 text-purple-800 leading-relaxed">
              Role Super Administrator memiliki wewenang penuh tanpa batas di seluruh modul dan seksi. Konfigurasi permission bersifat otomatis penuh dan tidak dapat dikurangi demi keamanan sistem.
            </p>
          </div>
        </div>

        <!-- Accordion Categories List (PREMCO Reference) -->
        <div v-else class="space-y-3">
          <div
            v-for="group in permissionsCatalog"
            :key="group.module"
            class="rounded-xl border border-slate-200 overflow-hidden transition"
          >
            <!-- Accordion Header -->
            <div
              class="flex items-center justify-between p-3.5 bg-[#f8fafc] border-b border-slate-200 select-none cursor-pointer hover:bg-slate-100/70 transition"
              @click="toggleAccordion(group.module)"
            >
              <!-- Left: Checkbox + Module Icon + Name -->
              <div class="flex items-center gap-3" @click.stop>
                <input
                  type="checkbox"
                  :checked="isGroupAllSelected(group)"
                  :ref="(el) => setIndeterminateDirective(el, isGroupIndeterminate(group))"
                  @change="toggleGroupAll(group)"
                  class="h-4 w-4 rounded text-[#0066b3] focus:ring-[#0066b3] border-slate-300 cursor-pointer"
                  title="Pilih / Batalkan Semua di Modul Ini"
                />

                <div class="flex items-center gap-2">
                  <component
                    :is="getModuleIcon(group.module)"
                    class="h-4 w-4 text-[#0066b3]"
                  />
                  <span class="text-xs font-bold text-slate-800">
                    {{ formatModuleName(group.module) }}
                  </span>
                  <span class="font-mono text-[9.5px] text-slate-400 bg-slate-200/60 px-1.5 py-0.2 rounded font-semibold">
                    {{ group.module }}
                  </span>
                </div>
              </div>

              <!-- Right: Selected Count Badge + Chevron Toggle -->
              <div class="flex items-center gap-2.5">
                <span
                  class="rounded-full px-2 py-0.5 text-[10.5px] font-mono font-bold"
                  :class="getGroupSelectedCount(group) > 0 ? 'bg-blue-100 text-[#0066b3]' : 'bg-slate-200/70 text-slate-500'"
                >
                  {{ getGroupSelectedCount(group) }}/{{ group.permissions?.length || 0 }}
                </span>

                <div class="h-6 w-6 rounded-md hover:bg-slate-200 flex items-center justify-center text-slate-500">
                  <ChevronUp v-if="expandedModules[group.module]" class="h-4 w-4" />
                  <ChevronDown v-else class="h-4 w-4" />
                </div>
              </div>
            </div>

            <!-- Accordion Body: Checkbox Cards Grid -->
            <div
              v-show="expandedModules[group.module]"
              class="p-4 bg-white grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3"
            >
              <label
                v-for="perm in group.permissions"
                :key="perm.id"
                class="flex items-start gap-3 p-3 rounded-xl border transition cursor-pointer"
                :class="isPermSelected(perm.id)
                  ? 'bg-[#f0f7ff] border-[#0066b3]/40 shadow-2xs ring-1 ring-blue-500/10'
                  : 'bg-white border-slate-200/80 hover:bg-slate-50 hover:border-slate-300'"
              >
                <input
                  type="checkbox"
                  :checked="isPermSelected(perm.id)"
                  @change="togglePerm(perm.id)"
                  class="h-4 w-4 mt-0.5 rounded text-[#0066b3] focus:ring-[#0066b3] border-slate-300 shrink-0"
                />

                <div class="min-w-0">
                  <p class="text-xs font-bold text-slate-800 leading-tight">
                    {{ perm.permission_name }}
                  </p>
                  <p class="font-mono text-[9px] font-bold text-[#0066b3] mt-0.5">
                    {{ perm.permission_code }}
                  </p>
                  <p class="text-[10px] text-slate-500 mt-1 leading-relaxed line-clamp-2">
                    {{ perm.description || 'Tidak ada deskripsi rinci.' }}
                  </p>
                </div>
              </label>
            </div>
          </div>
        </div>

        <!-- 7. RINGKASAN PERMISSION PANEL (PREMCO Reference Banner) -->
        <div class="mt-6 rounded-xl border border-blue-100 bg-[#f0f7ff] px-4 py-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-slate-700">
          <div class="flex items-center gap-2">
            <ShieldCheck class="h-4 w-4 text-[#0066b3]" />
            <span>
              Total Permission Terpilih: <strong class="text-[#0066b3] font-bold text-sm ml-1">{{ selectedPermIds.length }}</strong> dari {{ totalCatalogPerms }} izin
            </span>
          </div>

          <div class="text-[11px] text-slate-500">
            Mencakup <strong>{{ activeCategoriesCount }}</strong> dari <strong>{{ permissionsCatalog.length }}</strong> kategori modul KMS
          </div>
        </div>
      </div>

      <!-- 8. TOMBOL AKSI UTAMA (SUBMIT & CANCEL) -->
      <div class="pt-6 border-t border-slate-100 flex items-center justify-end gap-3">
        <button
          type="button"
          @click="handleCancel"
          class="button button-secondary text-xs h-10 px-5 rounded-xl shadow-2xs"
        >
          Batal
        </button>

        <button
          type="submit"
          :disabled="isSaving"
          class="button button-primary text-xs h-10 px-6 rounded-xl shadow-2xs"
        >
          <Save class="h-4 w-4" :class="{ 'animate-spin': isSaving }" />
          <span>{{ isSaving ? 'Menyimpan...' : (mode === 'CREATE' ? 'Simpan Role Baru' : 'Simpan Perubahan') }}</span>
        </button>
      </div>
    </form>

    <!-- Unsaved Changes Confirmation Modal -->
    <Teleport to="body">
      <Transition name="kms-modal">
        <div
          v-if="showCancelConfirm"
          class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
          @click.self="showCancelConfirm = false"
        >
          <div class="kms-modal-panel w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl border border-slate-100">
          <h3 class="text-sm font-bold text-slate-800">Batalkan Perubahan?</h3>
          <p class="mt-1.5 text-xs text-slate-600 leading-relaxed">
            Ada perubahan yang belum disimpan. Yakin ingin membatalkan dan kembali ke daftar role?
          </p>
          <div class="mt-4 flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              @click="showCancelConfirm = false"
              class="button button-secondary text-xs"
            >
              Lanjut Mengedit
            </button>
            <button
              type="button"
              @click="confirmCancel"
              class="button button-danger text-xs font-semibold"
            >
              Ya, Batalkan
            </button>
          </div>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>
