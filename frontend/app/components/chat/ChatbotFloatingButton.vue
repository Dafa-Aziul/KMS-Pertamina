<script setup lang="ts">
import { Bot, X, MessageSquare } from 'lucide-vue-next'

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
    class="fixed bottom-6 right-6 z-50 w-14 h-14 rounded-full bg-[#0066B3] hover:bg-[#004B87] active:scale-95 text-white shadow-[0_4px_16px_rgba(0,102,179,0.28)] hover:shadow-[0_6px_20px_rgba(0,102,179,0.38)] flex items-center justify-center transition-all duration-150 cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#0066B3] focus:ring-offset-2"
    :title="isOpen ? 'Tutup Tanya KMS' : 'Tanya KMS (Knowledge Assistant)'"
    :aria-label="isOpen ? 'Tutup panel tanya KMS' : 'Buka panel tanya KMS'"
  >
    <!-- Close icon when panel is open -->
    <X v-if="isOpen" class="w-5 h-5 transition-transform duration-150" />

    <!-- Bot / Message icon when panel is closed -->
    <div v-else class="relative flex items-center justify-center">
      <MessageSquare class="w-6 h-6" />
      <!-- Online / Active generating indicator -->
      <span
        v-if="isGenerating"
        class="absolute -top-1 -right-1 w-2.5 h-2.5 bg-[#16A36A] rounded-full animate-ping"
      ></span>
      <span
        v-else
        class="absolute -top-1 -right-1 w-2.5 h-2.5 bg-[#16A36A] border-2 border-[#0066B3] rounded-full"
      ></span>
    </div>
  </button>
</template>
