<script setup lang="ts">
import { X, MessageSquare } from 'lucide-vue-next'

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
    data-tour="ai-chatbot-fab"
    @click="emit('toggle')"
    class="fixed bottom-5 right-5 z-50 w-[52px] h-[52px] rounded-full bg-[#0066B3] hover:bg-[#004B87] active:scale-95 text-white shadow-md hover:shadow-lg shadow-black/15 flex items-center justify-center transition-all duration-150 cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#0066B3] focus:ring-offset-2"
    :title="isOpen ? 'Tutup Tanya KMS' : 'Tanya KMS'"
    :aria-label="isOpen ? 'Tutup panel tanya KMS' : 'Buka panel tanya KMS'"
  >
    <!-- Close icon when panel is open -->
    <X v-if="isOpen" class="w-5 h-5 transition-transform duration-150" />

    <!-- Simple Chat Icon when closed -->
    <div v-else class="relative flex items-center justify-center">
      <MessageSquare class="w-5 h-5" />
      <span
        v-if="isGenerating"
        class="absolute -top-0.5 -right-0.5 w-2 h-2 bg-[#16A36A] rounded-full animate-ping"
      ></span>
      <span
        v-else
        class="absolute -top-0.5 -right-0.5 w-2 h-2 bg-[#16A36A] border-2 border-[#0066B3] rounded-full"
      ></span>
    </div>
  </button>
</template>
