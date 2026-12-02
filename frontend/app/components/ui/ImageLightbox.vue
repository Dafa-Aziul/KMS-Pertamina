<script setup lang="ts">
import { X, ExternalLink } from 'lucide-vue-next'
import { safeExternalUrl } from '~/utils/sanitize'

export interface LightboxImageItem {
  url: string
  title: string
  subtitle?: string
}

const props = defineProps<{
  image: LightboxImageItem | null
  actionLabel?: string
}>()

const emit = defineEmits<{
  (e: 'close'): void
}>()

const handleKeydown = (e: KeyboardEvent) => {
  if (e.key === 'Escape' && props.image) {
    emit('close')
  }
}

onMounted(() => {
  window.addEventListener('keydown', handleKeydown)
})

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeydown)
})
</script>

<template>
  <Teleport to="body">
    <Transition name="kms-modal">
      <div
        v-if="image"
        class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4"
        @click.self="emit('close')"
      >
        <div class="kms-modal-panel relative flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
          <div class="flex items-center justify-between border-b border-slate-100 bg-white px-5 py-3.5">
            <div class="min-w-0 pr-4">
              <h3 class="truncate text-sm font-bold text-slate-900">{{ image.title }}</h3>
              <p v-if="image.subtitle" class="truncate text-xs text-slate-500">{{ image.subtitle }}</p>
            </div>
            <button
              type="button"
              @click="emit('close')"
              class="rounded-xl p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              title="Tutup pratinjau"
              aria-label="Tutup pratinjau"
            >
              <X class="h-5 w-5" />
            </button>
          </div>

          <div class="flex max-h-[75vh] items-center justify-center overflow-auto bg-slate-900 p-4">
            <img
              :src="image.url"
              :alt="image.title"
              class="max-h-[70vh] max-w-full rounded-lg object-contain shadow-lg bg-white p-3"
            />
          </div>

          <div class="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-5 py-2.5 text-xs text-slate-500">
            <span>Klik area gelap atau tombol silang untuk menutup</span>
            <a
              v-if="safeExternalUrl(image.url)"
              :href="safeExternalUrl(image.url)!"
              target="_blank"
              rel="noopener noreferrer"
              class="inline-flex items-center gap-1 font-semibold text-[#0066b3] hover:underline"
            >
              <span>{{ actionLabel || 'Buka Ukuran Asli' }}</span>
              <ExternalLink class="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
