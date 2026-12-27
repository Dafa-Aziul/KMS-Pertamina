<script setup lang="ts">
import { Loader2 } from 'lucide-vue-next'
import BaseModal from '~/components/ui/BaseModal.vue'
import {
  useFormValidation,
  validateMinMax,
  validateFile,
  MAX_IMAGE_SIZE_MB,
} from '~/composables/useFormValidation'

const props = defineProps<{
  open: boolean
  appId: string
  versionId: string
  feature: { id: string; feature_name: string } | null
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'saved', message: string): void
}>()

const { fetchApi } = useApi()
const screenValidation = useFormValidation()

const isSubmitting = ref(false)
const modalError = ref('')
const form = reactive({
  screen_name: '',
  description: '',
  file: null as File | null,
})

watch(
  () => props.open,
  (isOpen) => {
    if (!isOpen) return
    form.screen_name = ''
    form.description = ''
    form.file = null
    modalError.value = ''
    screenValidation.clearErrors()
  }
)

const handleFileChange = (e: Event) => {
  screenValidation.clearFieldError('file')
  const target = e.target as HTMLInputElement
  if (target.files && target.files[0]) {
    const file = target.files[0]
    form.file = file
    if (!form.screen_name) {
      form.screen_name = file.name.replace(/\.[^/.]+$/, '')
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

const handleSubmit = async () => {
  modalError.value = ''
  screenValidation.clearErrors()

  const nameErr = validateMinMax(form.screen_name, 'Nama tampilan layar', 2, 150, true)
  if (nameErr) screenValidation.setFieldError('screen_name', nameErr)

  const fileErr = validateFile(form.file, {
    required: false,
    allowedTypes: ['image/jpeg', 'image/png', 'image/webp'],
    maxSizeMb: MAX_IMAGE_SIZE_MB,
    label: 'Mockup layar',
  })
  if (fileErr) screenValidation.setFieldError('file', fileErr)

  if (screenValidation.hasErrors.value || !props.feature || !props.versionId) return

  isSubmitting.value = true
  try {
    const formData = new FormData()
    formData.append('screen_name', form.screen_name.trim())
    if (form.description?.trim()) formData.append('description', form.description.trim())
    if (form.file) formData.append('image', form.file)

    await fetchApi(
      `/applications/${props.appId}/versions/${props.versionId}/features/${props.feature.id}/screens`,
      { method: 'POST', body: formData }
    )
    emit('saved', `Mockup layar "${form.screen_name}" berhasil ditambahkan.`)
  } catch (err: any) {
    modalError.value =
      screenValidation.applyServerValidationErrors(err) || 'Gagal menambahkan mockup layar.'
  } finally {
    isSubmitting.value = false
  }
}
</script>

<template>
  <BaseModal
    :open="open && Boolean(feature)"
    max-width="md"
    title="Tambah Mockup Layar"
    :subtitle="feature ? `Fitur: ${feature.feature_name}` : ''"
    :close-disabled="isSubmitting"
    @close="emit('close')"
  >
    <div v-if="modalError" class="mb-3 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
      {{ modalError }}
    </div>

    <form novalidate class="space-y-3.5" @submit.prevent="handleSubmit">
      <div>
        <label class="block text-xs font-bold text-slate-700 mb-1">Nama Tampilan Layar *</label>
        <input
          v-model="form.screen_name"
          type="text"
          placeholder="Contoh: Formulir Pendaftaran Permohonan"
          class="w-full h-10 px-3 rounded-xl border text-xs outline-none focus:ring-2"
          :class="screenValidation.errors.screen_name ? 'border-red-400 focus:border-red-500 focus:ring-red-500/10' : 'border-slate-200 focus:border-[#0066b3] focus:ring-blue-500/10'"
          @input="screenValidation.clearFieldError('screen_name')"
        />
        <p v-if="screenValidation.errors.screen_name" class="mt-1 text-[11px] font-medium text-red-600">
          {{ screenValidation.errors.screen_name }}
        </p>
      </div>

      <div>
        <label class="block text-xs font-bold text-slate-700 mb-1">Deskripsi Tampilan (Opsional)</label>
        <textarea
          v-model="form.description"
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
          class="w-full text-xs text-slate-500 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-[#0066b3] hover:file:bg-blue-100 cursor-pointer"
          @change="handleFileChange"
        />
        <p class="text-[10px] text-slate-400 mt-1">Format: PNG, JPG, WEBP (Maks. {{ MAX_IMAGE_SIZE_MB }}MB)</p>
        <p v-if="screenValidation.errors.file" class="mt-1 text-[11px] font-medium text-red-600">
          {{ screenValidation.errors.file }}
        </p>
      </div>

      <div class="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
        <button
          type="button"
          class="button button-secondary text-xs cursor-pointer"
          :disabled="isSubmitting"
          @click="emit('close')"
        >
          Batal
        </button>
        <button
          type="submit"
          :disabled="isSubmitting"
          class="button button-primary text-xs flex items-center gap-1.5 cursor-pointer"
        >
          <Loader2 v-if="isSubmitting" class="w-3.5 h-3.5 animate-spin" />
          <span>{{ isSubmitting ? 'Menyimpan...' : 'Simpan Mockup Layar' }}</span>
        </button>
      </div>
    </form>
  </BaseModal>
</template>
