<script setup lang="ts">
import { ref, computed, watch, onUnmounted } from 'vue'
import { Upload, X, Image as ImageIcon, RotateCcw } from 'lucide-vue-next'
import { assetUrl } from '~/composables/useApi'

interface Props {
  modelValue?: File | null
  currentImageUrl?: string | null
  type?: 'banner' | 'icon'
  label?: string
  hint?: string
  maxSizeMb?: number
  disabled?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: null,
  currentImageUrl: null,
  type: 'banner',
  label: '',
  hint: '',
  maxSizeMb: 10,
  disabled: false,
})

const emit = defineEmits<{
  (e: 'update:modelValue', file: File | null): void
  (e: 'clear-current'): void
}>()

const fileInputRef = ref<HTMLInputElement | null>(null)
const previewUrl = ref<string | null>(null)
const validationError = ref<string>('')
const isDragging = ref(false)

const ALLOWED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/svg+xml',
]

// Update preview when modelValue changes
watch(
  () => props.modelValue,
  (newFile) => {
    if (previewUrl.value) {
      URL.revokeObjectURL(previewUrl.value)
      previewUrl.value = null
    }
    if (newFile) {
      previewUrl.value = URL.createObjectURL(newFile)
      validationError.value = ''
    }
  },
  { immediate: true }
)

// Clean up object URL on unmount to avoid memory leaks
onUnmounted(() => {
  if (previewUrl.value) {
    URL.revokeObjectURL(previewUrl.value)
  }
})

const displayedImage = computed(() => {
  if (previewUrl.value) return previewUrl.value
  if (props.currentImageUrl) return assetUrl(props.currentImageUrl)
  return null
})

const isNewUpload = computed(() => Boolean(previewUrl.value))
const hasExistingImage = computed(() => Boolean(props.currentImageUrl) && !previewUrl.value)

const triggerBrowse = () => {
  if (props.disabled) return
  fileInputRef.value?.click()
}

const validateAndSetFile = (file?: File | null) => {
  validationError.value = ''
  if (!file) return

  if (!ALLOWED_MIME_TYPES.includes(file.type)) {
    validationError.value = 'Format berkas tidak didukung. Gunakan JPG, PNG, WEBP, atau SVG.'
    return
  }

  const maxBytes = props.maxSizeMb * 1024 * 1024
  if (file.size > maxBytes) {
    validationError.value = `Ukuran berkas (${(file.size / (1024 * 1024)).toFixed(1)} MB) melebihi batas maksimum ${props.maxSizeMb} MB.`
    return
  }

  emit('update:modelValue', file)
}

const handleFileChange = (e: Event) => {
  const target = e.target as HTMLInputElement
  const file = target.files?.[0]
  validateAndSetFile(file)
  // Reset input value so re-selecting same file triggers change
  target.value = ''
}

const handleDrop = (e: DragEvent) => {
  isDragging.value = false
  if (props.disabled) return
  const file = e.dataTransfer?.files?.[0]
  validateAndSetFile(file)
}

const cancelNewSelection = () => {
  emit('update:modelValue', null)
  validationError.value = ''
}
</script>

<template>
  <div class="space-y-2">
    <!-- Label -->
    <div v-if="label" class="flex items-center justify-between">
      <label class="block text-xs font-bold text-slate-700">{{ label }}</label>
      <span v-if="hint" class="text-[11px] text-slate-400 font-normal">{{ hint }}</span>
    </div>

    <!-- Hidden native file input -->
    <input
      ref="fileInputRef"
      type="file"
      accept="image/jpeg,image/png,image/webp,image/svg+xml"
      class="hidden"
      :disabled="disabled"
      @change="handleFileChange"
    />

    <!-- TYPE: BANNER (16:5 Ratio) -->
    <template v-if="type === 'banner'">
      <!-- Preview Mode (New upload or existing) -->
      <div
        v-if="displayedImage"
        class="relative w-full aspect-[16/5] max-h-[260px] rounded-xl overflow-hidden border border-slate-200 bg-slate-900 shadow-xs group"
        style="aspect-ratio: 16 / 5;"
      >
        <img
          :src="displayedImage"
          alt="Banner Preview"
          class="w-full h-full object-cover object-center transition duration-300 group-hover:scale-[1.02]"
        />

        <!-- Soft top-gradient badge -->
        <div class="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-black/30 pointer-events-none" />

        <!-- Status Tag -->
        <div class="absolute top-2.5 left-2.5 flex items-center gap-1.5">
          <span
            v-if="isNewUpload"
            class="px-2 py-0.5 rounded-full bg-emerald-500/90 text-white text-[10px] font-bold shadow-xs backdrop-blur-xs"
          >
            Pratinjau Gambar Baru
          </span>
          <span
            v-else
            class="px-2 py-0.5 rounded-full bg-blue-600/90 text-white text-[10px] font-bold shadow-xs backdrop-blur-xs"
          >
            Banner Saat Ini
          </span>
        </div>

        <!-- Action Overlay Controls -->
        <div class="absolute bottom-2.5 right-2.5 flex items-center gap-2">
          <button
            type="button"
            :disabled="disabled"
            @click="triggerBrowse"
            class="px-3 py-1.5 rounded-lg bg-white/95 hover:bg-white text-slate-800 text-xs font-semibold shadow-md transition hover:scale-105 flex items-center gap-1.5 cursor-pointer"
          >
            <Upload class="w-3.5 h-3.5 text-[#0066b3]" />
            <span>Ganti Gambar</span>
          </button>

          <button
            v-if="isNewUpload"
            type="button"
            :disabled="disabled"
            @click="cancelNewSelection"
            class="px-2.5 py-1.5 rounded-lg bg-red-600/90 hover:bg-red-600 text-white text-xs font-semibold shadow-md transition hover:scale-105 flex items-center gap-1 cursor-pointer"
            title="Batalkan Pilihan Baru"
          >
            <RotateCcw class="w-3.5 h-3.5" />
            <span>Batal</span>
          </button>
        </div>
      </div>

      <!-- Empty Dropzone Mode -->
      <div
        v-else
        class="w-full aspect-[16/5] max-h-[240px] rounded-xl border-2 border-dashed transition flex flex-col items-center justify-center p-4 text-center cursor-pointer select-none"
        style="aspect-ratio: 16 / 5;"
        :class="[
          isDragging
            ? 'border-[#0066b3] bg-blue-50/60'
            : 'border-slate-300 hover:border-[#0066b3] bg-[#f8fafc] hover:bg-blue-50/20',
          disabled ? 'opacity-50 pointer-events-none' : ''
        ]"
        @dragover.prevent="isDragging = true"
        @dragleave.prevent="isDragging = false"
        @drop.prevent="handleDrop"
        @click="triggerBrowse"
      >
        <div class="w-10 h-10 rounded-xl bg-blue-50 text-[#0066b3] grid place-items-center mb-2 shadow-xs">
          <Upload class="w-5 h-5 text-[#0066b3]" />
        </div>
        <p class="text-xs font-bold text-slate-700">
          Klik untuk unggah banner atau tarik berkas ke sini
        </p>
        <p class="text-[11px] text-slate-400 mt-0.5">
          Rekomendasi 1920 × 600 px (Rasio 16:5) • JPG, PNG, WEBP, SVG • Maks. {{ maxSizeMb }}MB
        </p>
      </div>
    </template>

    <!-- TYPE: ICON (1:1 Square Ratio) -->
    <template v-else>
      <div class="flex items-center gap-4 p-3 rounded-xl border border-slate-200 bg-[#f8fafc]">
        <!-- 1:1 Square Preview Box -->
        <div
          class="relative w-20 h-20 aspect-square rounded-2xl overflow-hidden border border-slate-200 bg-white shadow-xs shrink-0 grid place-items-center cursor-pointer group"
          @click="triggerBrowse"
        >
          <img
            v-if="displayedImage"
            :src="displayedImage"
            alt="App Icon Preview"
            class="w-full h-full object-cover transition group-hover:scale-105"
          />
          <div v-else class="flex flex-col items-center justify-center text-slate-300 group-hover:text-[#0066b3] transition">
            <ImageIcon class="w-7 h-7" />
          </div>

          <div class="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition flex items-center justify-center text-white">
            <Upload class="w-4 h-4" />
          </div>
        </div>

        <!-- Info & Controls -->
        <div class="min-w-0 flex-1">
          <div class="flex items-center gap-2 mb-1">
            <span
              v-if="isNewUpload"
              class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-bold"
            >
              Ikon Baru Dipilih
            </span>
            <span
              v-else-if="hasExistingImage"
              class="px-2 py-0.5 rounded-full bg-blue-100 text-[#0066b3] text-[10px] font-bold"
            >
              Ikon Saat Ini
            </span>
            <span
              v-else
              class="text-xs font-semibold text-slate-700"
            >
              Belum Ada Ikon
            </span>
          </div>

          <p class="text-[11px] text-slate-500">
            Format: PNG, JPG, WEBP, atau SVG (Rasio 1:1, Maks. {{ maxSizeMb }}MB).
          </p>

          <div class="mt-2.5 flex items-center gap-2">
            <button
              type="button"
              :disabled="disabled"
              @click="triggerBrowse"
              class="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold shadow-xs transition flex items-center gap-1.5 cursor-pointer"
            >
              <Upload class="w-3.5 h-3.5 text-[#0066b3]" />
              <span>{{ displayedImage ? 'Ganti Ikon' : 'Pilih Ikon' }}</span>
            </button>

            <button
              v-if="isNewUpload"
              type="button"
              :disabled="disabled"
              @click="cancelNewSelection"
              class="px-2.5 py-1.5 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 text-xs font-semibold transition flex items-center gap-1 cursor-pointer"
              title="Batalkan Pilihan Baru"
            >
              <RotateCcw class="w-3.5 h-3.5" />
              <span>Batal</span>
            </button>
          </div>
        </div>
      </div>
    </template>

    <!-- Inline Validation Error -->
    <div
      v-if="validationError"
      class="text-xs font-semibold text-red-600 bg-red-50 border border-red-200 rounded-lg p-2.5 flex items-center justify-between"
    >
      <span>{{ validationError }}</span>
      <button type="button" class="text-red-400 hover:text-red-700" @click="validationError = ''">✕</button>
    </div>
  </div>
</template>
