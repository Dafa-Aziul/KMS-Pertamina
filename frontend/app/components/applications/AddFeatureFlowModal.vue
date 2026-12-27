<script setup lang="ts">
import { Loader2 } from 'lucide-vue-next'
import BaseModal from '~/components/ui/BaseModal.vue'
import {
  useFormValidation,
  validateMinMax,
  validateUrl,
  validateFile,
  ALLOWED_IMAGE_MIMES,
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
const flowValidation = useFormValidation()

const isSubmitting = ref(false)
const modalError = ref('')
const form = reactive({
  flow_name: '',
  flow_type: 'BPMN',
  source_url: '',
  description: '',
  file: null as File | null,
})

watch(
  () => props.open,
  (isOpen) => {
    if (!isOpen) return
    form.flow_name = ''
    form.flow_type = 'BPMN'
    form.source_url = ''
    form.description = ''
    form.file = null
    modalError.value = ''
    flowValidation.clearErrors()
  }
)

const handleFileChange = (e: Event) => {
  flowValidation.clearFieldError('file')
  const target = e.target as HTMLInputElement
  if (target.files && target.files[0]) {
    const file = target.files[0]
    form.file = file
    const fileErr = validateFile(file, {
      required: false,
      allowedTypes: ALLOWED_IMAGE_MIMES,
      maxSizeMb: MAX_IMAGE_SIZE_MB,
      label: 'Gambar diagram',
    })
    if (fileErr) flowValidation.setFieldError('file', fileErr)
  }
}

const handleSubmit = async () => {
  modalError.value = ''
  flowValidation.clearErrors()

  const nameErr = validateMinMax(form.flow_name, 'Nama alur proses', 2, 150, true)
  if (nameErr) flowValidation.setFieldError('flow_name', nameErr)

  const typeErr = validateMinMax(form.flow_type, 'Tipe alur', 2, 50, true)
  if (typeErr) flowValidation.setFieldError('flow_type', typeErr)

  const urlErr =
    validateUrl(form.source_url, false) ||
    (form.source_url.trim().length > 255 ? 'URL maksimal 255 karakter.' : null)
  if (urlErr) flowValidation.setFieldError('source_url', urlErr)

  const fileErr = validateFile(form.file, {
    required: false,
    allowedTypes: ALLOWED_IMAGE_MIMES,
    maxSizeMb: MAX_IMAGE_SIZE_MB,
    label: 'Gambar diagram',
  })
  if (fileErr) flowValidation.setFieldError('file', fileErr)

  if (flowValidation.hasErrors.value || !props.feature || !props.versionId) return

  isSubmitting.value = true
  try {
    const formData = new FormData()
    formData.append('flow_name', form.flow_name.trim())
    formData.append('flow_type', form.flow_type.trim())
    if (form.source_url?.trim()) formData.append('source_url', form.source_url.trim())
    if (form.description?.trim()) formData.append('description', form.description.trim())
    if (form.file) formData.append('image', form.file)

    await fetchApi(
      `/applications/${props.appId}/versions/${props.versionId}/features/${props.feature.id}/flows`,
      { method: 'POST', body: formData }
    )
    emit('saved', `Activity Diagram "${form.flow_name}" berhasil ditambahkan.`)
  } catch (err: any) {
    modalError.value =
      flowValidation.applyServerValidationErrors(err) || 'Gagal menambahkan Activity Diagram.'
  } finally {
    isSubmitting.value = false
  }
}
</script>

<template>
  <BaseModal
    :open="open && Boolean(feature)"
    max-width="md"
    title="Tambah Activity Diagram"
    :subtitle="feature ? `Fitur: ${feature.feature_name}` : ''"
    :close-disabled="isSubmitting"
    @close="emit('close')"
  >
    <div v-if="modalError" class="mb-3 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
      {{ modalError }}
    </div>

    <form novalidate class="space-y-3.5" @submit.prevent="handleSubmit">
      <div>
        <label class="block text-xs font-bold text-slate-700 mb-1">Nama Alur Proses *</label>
        <input
          v-model="form.flow_name"
          type="text"
          placeholder="Contoh: Alur Persetujuan Dokumen"
          class="w-full h-10 px-3 rounded-xl border text-xs outline-none focus:ring-2"
          :class="flowValidation.errors.flow_name ? 'border-red-400 focus:border-red-500 focus:ring-red-500/10' : 'border-slate-200 focus:border-[#0066b3] focus:ring-blue-500/10'"
          @input="flowValidation.clearFieldError('flow_name')"
        />
        <p v-if="flowValidation.errors.flow_name" class="mt-1 text-[11px] font-medium text-red-600">
          {{ flowValidation.errors.flow_name }}
        </p>
      </div>

      <div>
        <label class="block text-xs font-bold text-slate-700 mb-1">Tipe / Notasi Alur *</label>
        <select
          v-model="form.flow_type"
          class="w-full h-10 px-3 rounded-xl border text-xs bg-white outline-none focus:ring-2"
          :class="flowValidation.errors.flow_type ? 'border-red-400 focus:border-red-500 focus:ring-red-500/10' : 'border-slate-200 focus:border-[#0066b3] focus:ring-blue-500/10'"
          @change="flowValidation.clearFieldError('flow_type')"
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
          v-model="form.source_url"
          type="url"
          placeholder="https://www.figma.com/board/... atau Miro URL"
          class="w-full h-10 px-3 rounded-xl border text-xs outline-none focus:ring-2"
          :class="flowValidation.errors.source_url ? 'border-red-400 focus:border-red-500 focus:ring-red-500/10' : 'border-slate-200 focus:border-[#0066b3] focus:ring-blue-500/10'"
          @input="flowValidation.clearFieldError('source_url')"
        />
        <p v-if="flowValidation.errors.source_url" class="mt-1 text-[11px] font-medium text-red-600">
          {{ flowValidation.errors.source_url }}
        </p>
      </div>

      <div>
        <label class="block text-xs font-bold text-slate-700 mb-1">Deskripsi Singkat (Opsional)</label>
        <textarea
          v-model="form.description"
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
          class="w-full text-xs text-slate-500 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-[#0066b3] hover:file:bg-blue-100 cursor-pointer"
          @change="handleFileChange"
        />
        <p class="text-[10px] text-slate-400 mt-1">Format: PNG, JPG, WEBP, SVG (Maks. {{ MAX_IMAGE_SIZE_MB }}MB)</p>
        <p v-if="flowValidation.errors.file" class="mt-1 text-[11px] font-medium text-red-600">
          {{ flowValidation.errors.file }}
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
          <span>{{ isSubmitting ? 'Menyimpan...' : 'Simpan Activity Diagram' }}</span>
        </button>
      </div>
    </form>
  </BaseModal>
</template>
