<script setup lang="ts">
import { Loader2 } from 'lucide-vue-next'
import BaseModal from '~/components/ui/BaseModal.vue'
import ImageUpload from '~/components/ui/ImageUpload.vue'
import {
  useFormValidation,
  validateRequired,
  validateMinMax,
  validateFile,
  validateDistinctValues,
  ALLOWED_PROJECT_IMAGE_MIMES,
  MAX_IMAGE_SIZE_MB,
} from '~/composables/useFormValidation'

export interface FunctionOption {
  id: string
  name: string
}

export interface ProjectUserOption {
  id: string
  name: string
  email?: string
  function_id?: string | null
  role_code?: string | null
  role_name?: string | null
}

export interface ProjectFormInitialData {
  id: string
  project_name: string
  function_id?: string | null
  function?: { id: string; name?: string } | null
  description?: string | null
  image_url?: string | null
  pic_project_id?: string | null
  pic_project?: { id: string; name?: string; email?: string } | null
  manager_id?: string | null
  manager?: { id: string; name?: string; email?: string } | null
  vp_id?: string | null
  vp?: { id: string; name?: string; email?: string } | null
}

const props = withDefaults(
  defineProps<{
    open: boolean
    mode: 'create' | 'edit'
    project?: ProjectFormInitialData | null
    functions?: FunctionOption[]
    userOptions?: ProjectUserOption[]
    showFunctionSelect?: boolean
  }>(),
  {
    project: null,
    functions: () => [],
    userOptions: () => [],
    showFunctionSelect: true,
  }
)

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'saved', payload: { mode: 'create' | 'edit'; projectName: string }): void
}>()

const { fetchApi } = useApi()
const validation = useFormValidation()

const localFunctions = ref<FunctionOption[]>([])
const localUserOptions = ref<ProjectUserOption[]>([])
const isLoadingOptions = ref(false)
const isSubmitting = ref(false)
const formError = ref('')
const bannerFile = ref<File | null>(null)
const currentImageUrl = ref<string | null>(null)

const form = reactive({
  project_name: '',
  function_id: '',
  description: '',
  pic_project_id: '',
  manager_id: '',
  vp_id: '',
})

const effectiveFunctions = computed<FunctionOption[]>(() =>
  props.functions?.length ? props.functions : localFunctions.value
)

const effectiveUserOptions = computed<ProjectUserOption[]>(() =>
  props.userOptions?.length ? props.userOptions : localUserOptions.value
)

const clearLeadershipErrors = () => {
  validation.clearFieldError('pic_project_id')
  validation.clearFieldError('manager_id')
  validation.clearFieldError('vp_id')
}

const getPicProjectOptions = (functionId: string, currentId?: string) => {
  return effectiveUserOptions.value.filter(
    (u) =>
      (currentId && u.id === currentId) ||
      ((!functionId || u.function_id === functionId) &&
        (u.role_code === 'ROLE_PIC_PROJECT' || u.role_code === 'ROLE_SUPER_ADMIN'))
  )
}

const getManagerOptions = (functionId: string, currentId?: string) => {
  return effectiveUserOptions.value.filter(
    (u) =>
      (currentId && u.id === currentId) ||
      ((!functionId || u.function_id === functionId) &&
        (u.role_code === 'ROLE_MANAGER' || u.role_code === 'ROLE_SUPER_ADMIN'))
  )
}

const getVpOptions = (currentId?: string) => {
  return effectiveUserOptions.value.filter(
    (u) =>
      (currentId && u.id === currentId) ||
      u.role_code === 'ROLE_VP' ||
      u.role_code === 'ROLE_SUPER_ADMIN'
  )
}

const onFunctionChange = () => {
  validation.clearFieldError('function_id')
  const validPicProject = getPicProjectOptions(form.function_id)
  if (form.pic_project_id && !validPicProject.some((u) => u.id === form.pic_project_id)) {
    form.pic_project_id = ''
  }
  const validMgr = getManagerOptions(form.function_id)
  if (form.manager_id && !validMgr.some((u) => u.id === form.manager_id)) {
    form.manager_id = ''
  }
}

const ensureOptionsLoaded = async () => {
  const needsFunctions = props.showFunctionSelect && !effectiveFunctions.value.length
  const needsUsers = !effectiveUserOptions.value.length
  if (!needsFunctions && !needsUsers) return

  isLoadingOptions.value = true
  try {
    await Promise.all([
      needsFunctions
        ? fetchApi<FunctionOption[]>('/functions', { query: { limit: 100 } })
            .then((res) => {
              localFunctions.value = res.data || []
            })
            .catch(() => {
              localFunctions.value = []
            })
        : Promise.resolve(),
      needsUsers
        ? fetchApi<ProjectUserOption[]>('/users/options')
            .then((res) => {
              localUserOptions.value = res.data || []
            })
            .catch(() => {
              localUserOptions.value = []
            })
        : Promise.resolve(),
    ])
  } finally {
    isLoadingOptions.value = false
  }
}

const syncFormFromProps = async () => {
  formError.value = ''
  validation.clearErrors()
  bannerFile.value = null

  if (props.mode === 'edit' && props.project) {
    currentImageUrl.value = props.project.image_url || null
    form.project_name = props.project.project_name || ''
    form.function_id = props.project.function_id || props.project.function?.id || ''
    form.description = props.project.description || ''
    form.pic_project_id = props.project.pic_project?.id || props.project.pic_project_id || ''
    form.manager_id = props.project.manager?.id || props.project.manager_id || ''
    form.vp_id = props.project.vp?.id || props.project.vp_id || ''
  } else {
    currentImageUrl.value = null
    form.project_name = ''
    form.function_id = effectiveFunctions.value[0]?.id || ''
    form.description = ''
    form.pic_project_id = ''
    form.manager_id = ''
    form.vp_id = ''
  }

  await ensureOptionsLoaded()
  if (props.mode === 'create' && !form.function_id && effectiveFunctions.value.length) {
    form.function_id = effectiveFunctions.value[0]?.id || ''
  }
}

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      void syncFormFromProps()
    }
  },
  { immediate: true }
)

const handleSubmit = async () => {
  formError.value = ''
  validation.clearErrors()

  const nameErr = validateMinMax(form.project_name, 'Nama proyek', 3, 150, true)
  if (nameErr) validation.setFieldError('project_name', nameErr)

  if (props.mode === 'create' || props.showFunctionSelect) {
    const fnErr = validateRequired(form.function_id, 'Divisi / Fungsi')
    if (fnErr) validation.setFieldError('function_id', fnErr)
  }

  const distinctErrs = validateDistinctValues([
    { field: 'pic_project_id', label: 'PIC Project', value: form.pic_project_id },
    { field: 'manager_id', label: 'Manager', value: form.manager_id },
    { field: 'vp_id', label: 'Vice President (VP)', value: form.vp_id },
  ])
  Object.entries(distinctErrs).forEach(([field, msg]) => validation.setFieldError(field, msg))

  const imgErr = validateFile(bannerFile.value, {
    required: false,
    allowedTypes: ALLOWED_PROJECT_IMAGE_MIMES,
    maxSizeMb: MAX_IMAGE_SIZE_MB,
    label: 'Banner proyek',
  })
  if (imgErr) validation.setFieldError('image', imgErr)

  if (validation.hasErrors.value) {
    return
  }

  isSubmitting.value = true
  try {
    const formData = new FormData()
    const trimmedName = form.project_name.trim()
    formData.append('project_name', trimmedName)

    if (props.mode === 'create' || (props.showFunctionSelect && form.function_id)) {
      formData.append('function_id', form.function_id)
    }

    if (props.mode === 'edit') {
      formData.append('description', (form.description || '').trim())
    } else if (form.description?.trim()) {
      formData.append('description', form.description.trim())
    }

    if (props.mode === 'edit') {
      formData.append('pic_project_id', form.pic_project_id || '')
      formData.append('manager_id', form.manager_id || '')
      formData.append('vp_id', form.vp_id || '')
    } else {
      if (form.pic_project_id) {
        formData.append('pic_project_id', form.pic_project_id)
      }
      if (form.manager_id) {
        formData.append('manager_id', form.manager_id)
      }
      if (form.vp_id) {
        formData.append('vp_id', form.vp_id)
      }
    }
    if (bannerFile.value) {
      formData.append('image', bannerFile.value)
    }

    if (props.mode === 'edit' && props.project?.id) {
      await fetchApi(`/projects/${props.project.id}`, {
        method: 'PUT',
        body: formData,
      })
    } else {
      await fetchApi('/projects', {
        method: 'POST',
        body: formData,
      })
    }

    emit('saved', { mode: props.mode, projectName: trimmedName })
    emit('close')
  } catch (err: unknown) {
    formError.value =
      validation.applyServerValidationErrors(err) ||
      (props.mode === 'edit' ? 'Gagal memperbarui proyek.' : 'Gagal menambahkan proyek.')
  } finally {
    isSubmitting.value = false
  }
}

const emptyLeadershipLabel = computed(() =>
  props.mode === 'edit' ? 'Tidak Ditugaskan' : 'Opsional'
)
</script>

<template>
  <BaseModal
    :open="open"
    max-width="lg"
    :title="mode === 'edit' ? 'Ubah Proyek & Penugasan' : 'Tambah Proyek Baru'"
    :subtitle="
      mode === 'edit'
        ? 'Perbarui informasi proyek dan pejabat berwenang (PIC Project, Manager, VP).'
        : 'Daftarkan inisiatif atau repositori proyek ke direktori KMS.'
    "
    :close-disabled="isSubmitting"
    @close="emit('close')"
  >
    <div
      v-if="formError"
      class="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium"
    >
      {{ formError }}
    </div>

    <form id="project-form" novalidate class="space-y-4" @submit.prevent="handleSubmit">
      <!-- Image Banner Upload -->
      <div>
        <ImageUpload
          v-model="bannerFile"
          :current-image-url="currentImageUrl"
          type="banner"
          label="Banner Sampul Proyek"
          hint="Rekomendasi 1920 × 600 px (Rasio 16:5) • Format JPG, PNG, WebP • Maks. 10MB"
          @update:model-value="validation.clearFieldError('image')"
        />
        <p v-if="validation.errors.image" class="mt-1 text-[11px] font-medium text-red-600">
          {{ validation.errors.image }}
        </p>
      </div>

      <div>
        <label class="block text-xs font-bold text-slate-700 mb-1">
          Nama Proyek <span class="text-red-500">*</span>
        </label>
        <input
          v-model="form.project_name"
          type="text"
          placeholder="Contoh: Digital Refinery Dashboard"
          class="w-full h-10 px-3.5 rounded-xl border text-xs font-medium text-slate-800 outline-none focus:ring-2"
          :class="validation.errors.project_name ? 'border-red-400 focus:border-red-500 focus:ring-red-500/10' : 'border-slate-200 focus:border-[#0066b3] focus:ring-blue-500/10'"
          @input="validation.clearFieldError('project_name')"
        />
        <p v-if="validation.errors.project_name" class="mt-1 text-[11px] font-medium text-red-600">
          {{ validation.errors.project_name }}
        </p>
      </div>

      <div v-if="showFunctionSelect">
        <label class="block text-xs font-bold text-slate-700 mb-1">
          Divisi / Fungsi <span class="text-red-500">*</span>
        </label>
        <select
          v-model="form.function_id"
          class="w-full h-10 px-3 rounded-xl border text-xs font-medium text-slate-800 outline-none focus:ring-2 bg-white"
          :class="validation.errors.function_id ? 'border-red-400 focus:border-red-500 focus:ring-red-500/10' : 'border-slate-200 focus:border-[#0066b3] focus:ring-blue-500/10'"
          @change="onFunctionChange"
        >
          <option value="" disabled>Pilih divisi pengampu</option>
          <option v-for="fn in effectiveFunctions" :key="fn.id" :value="fn.id">
            {{ fn.name }}
          </option>
        </select>
        <p v-if="validation.errors.function_id" class="mt-1 text-[11px] font-medium text-red-600">
          {{ validation.errors.function_id }}
        </p>
      </div>

      <div>
        <label class="block text-xs font-bold text-slate-700 mb-1">
          Deskripsi Singkat
        </label>
        <textarea
          v-model="form.description"
          rows="3"
          placeholder="Jelaskan tujuan dan ruang lingkup proyek..."
          class="w-full p-3 rounded-xl border border-slate-200 text-xs font-medium text-slate-800 outline-none focus:border-[#0066b3] focus:ring-2 focus:ring-blue-500/10"
        ></textarea>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
        <div>
          <label class="block text-xs font-bold text-slate-700 mb-1">
            PIC Project {{ mode === 'edit' ? '(Tier 2 Approval)' : '' }}
          </label>
          <select
            v-model="form.pic_project_id"
            :disabled="isLoadingOptions"
            class="w-full h-10 px-3 rounded-xl border text-xs font-medium text-slate-800 outline-none focus:ring-2 bg-white disabled:bg-slate-50"
            :class="validation.errors.pic_project_id ? 'border-red-400 focus:border-red-500 focus:ring-red-500/10' : 'border-slate-200 focus:border-[#0066b3] focus:ring-blue-500/10'"
            @change="clearLeadershipErrors"
          >
            <option value="">{{ emptyLeadershipLabel === 'Opsional' ? 'Pilih PIC Project (Opsional)' : 'Tidak Ditugaskan' }}</option>
            <option v-for="u in getPicProjectOptions(form.function_id, form.pic_project_id)" :key="u.id" :value="u.id">
              {{ u.name }} ({{ u.role_name || u.role_code }})
            </option>
          </select>
          <p v-if="validation.errors.pic_project_id" class="mt-1 text-[11px] font-medium text-red-600">
            {{ validation.errors.pic_project_id }}
          </p>
        </div>

        <div>
          <label class="block text-xs font-bold text-slate-700 mb-1">
            Manager {{ mode === 'edit' ? '(Tier 3 Approval)' : '' }}
          </label>
          <select
            v-model="form.manager_id"
            :disabled="isLoadingOptions"
            class="w-full h-10 px-3 rounded-xl border text-xs font-medium text-slate-800 outline-none focus:ring-2 bg-white disabled:bg-slate-50"
            :class="validation.errors.manager_id ? 'border-red-400 focus:border-red-500 focus:ring-red-500/10' : 'border-slate-200 focus:border-[#0066b3] focus:ring-blue-500/10'"
            @change="clearLeadershipErrors"
          >
            <option value="">{{ emptyLeadershipLabel === 'Opsional' ? 'Pilih Manager (Opsional)' : 'Tidak Ditugaskan' }}</option>
            <option v-for="u in getManagerOptions(form.function_id, form.manager_id)" :key="u.id" :value="u.id">
              {{ u.name }} ({{ u.role_name || u.role_code }})
            </option>
          </select>
          <p v-if="validation.errors.manager_id" class="mt-1 text-[11px] font-medium text-red-600">
            {{ validation.errors.manager_id }}
          </p>
        </div>
      </div>

      <div>
        <label class="block text-xs font-bold text-slate-700 mb-1">
          Vice President (VP) {{ mode === 'edit' ? '(Tier 4 Approval)' : '' }}
        </label>
        <select
          v-model="form.vp_id"
          :disabled="isLoadingOptions"
          class="w-full h-10 px-3 rounded-xl border text-xs font-medium text-slate-800 outline-none focus:ring-2 bg-white disabled:bg-slate-50"
          :class="validation.errors.vp_id ? 'border-red-400 focus:border-red-500 focus:ring-red-500/10' : 'border-slate-200 focus:border-[#0066b3] focus:ring-blue-500/10'"
          @change="clearLeadershipErrors"
        >
          <option value="">{{ emptyLeadershipLabel === 'Opsional' ? 'Pilih VP (Opsional)' : 'Tidak Ditugaskan' }}</option>
          <option v-for="u in getVpOptions(form.vp_id)" :key="u.id" :value="u.id">
            {{ u.name }} ({{ u.role_name || u.role_code }})
          </option>
        </select>
        <p v-if="validation.errors.vp_id" class="mt-1 text-[11px] font-medium text-red-600">
          {{ validation.errors.vp_id }}
        </p>
      </div>
    </form>

    <template #footer>
      <button
        type="button"
        :disabled="isSubmitting"
        class="button button-secondary text-xs cursor-pointer disabled:opacity-50"
        @click="emit('close')"
      >
        Batal
      </button>
      <button
        type="submit"
        form="project-form"
        :disabled="isSubmitting"
        class="button button-primary text-xs flex items-center gap-2 cursor-pointer disabled:opacity-50"
      >
        <Loader2 v-if="isSubmitting" class="w-3.5 h-3.5 animate-spin" />
        <span>
          {{
            isSubmitting
              ? 'Menyimpan...'
              : mode === 'edit'
                ? 'Perbarui Proyek'
                : 'Simpan Proyek'
          }}
        </span>
      </button>
    </template>
  </BaseModal>
</template>
