<script setup lang="ts">
import { Bot, X, Sparkles } from 'lucide-vue-next'

defineProps<{
  isOpen: boolean
  isGenerating?: boolean
}>()

const emit = defineEmits<{
  (e: 'toggle'): void
}>()
</script>

<template>
  <button
    type="button"
    @click="emit('toggle')"
    class="fixed bottom-6 right-6 z-50 w-14 h-14 rounded-full bg-[#0066B3] hover:bg-[#005494] text-white shadow-lg hover:shadow-xl shadow-blue-900/25 flex items-center justify-center transition-all duration-200 transform hover:scale-105 active:scale-95 cursor-pointer focus:outline-none focus:ring-4 focus:ring-blue-300/50"
    :title="isOpen ? 'Tutup Tanya KMS' : 'Tanya KMS (AI Knowledge Assistant)'"
    :aria-label="isOpen ? 'Tutup panel tanya KMS' : 'Buka panel tanya KMS'"
  >
    <!-- Close Icon when panel is open -->
    <X v-if="isOpen" class="w-6 h-6 transition-transform duration-200 rotate-0 hover:rotate-90" />

    <!-- Bot Icon with glowing pulse indicator when closed -->
    <div v-else class="relative flex items-center justify-center">
      <Bot class="w-6 h-6" />
      <span
        v-if="isGenerating"
        class="absolute -top-1 -right-1 w-3 h-3 bg-emerald-400 rounded-full animate-ping"
      ></span>
      <span
        v-else
        class="absolute -top-1 -right-1 w-2.5 h-2.5 bg-emerald-400 border-2 border-[#0066B3] rounded-full"
      ></span>
    </div>
  </button>
</template>
