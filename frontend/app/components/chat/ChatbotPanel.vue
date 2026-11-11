<script setup lang="ts">
import { ref, watch, nextTick, onMounted } from 'vue'
import {
  Bot,
  X,
  ArrowUp,
  Square,
  RotateCcw,
  Download,
  AlertCircle,
} from 'lucide-vue-next'
import ChatMessageItem from '~/components/chat/ChatMessageItem.vue'

const props = defineProps<{
  isOpen: boolean
}>()

const emit = defineEmits<{
  (e: 'close'): void
}>()

const {
  messages,
  draftMessage,
  isGenerating,
  errorMessage,
  loadHistory,
  sendMessage,
  stopGenerating,
  clearChat,
  exportChatToMarkdown,
  handleCitationClick,
} = useAiChat()

const messagesContainerRef = ref<HTMLDivElement | null>(null)
const textareaRef = ref<HTMLTextAreaElement | null>(null)
const isUserScrolledUp = ref(false)

// 3 concise, relevant enterprise KMS prompt suggestions
const quickSuggestions = [
  'Apa saja aplikasi yang terdaftar di KMS?',
  'Bagaimana alur persetujuan dan verifikasi publikasi?',
  'Jelaskan arsitektur dan database sistem aktif.',
]

// Auto resize textarea dynamically
const adjustTextareaHeight = () => {
  if (!textareaRef.value) return
  textareaRef.value.style.height = 'auto'
  const newHeight = Math.min(textareaRef.value.scrollHeight, 120)
  textareaRef.value.style.height = `${Math.max(newHeight, 38)}px`
}

watch(draftMessage, () => {
  nextTick(adjustTextareaHeight)
})

// Scroll handling
const handleScroll = () => {
  if (!messagesContainerRef.value) return
  const { scrollTop, scrollHeight, clientHeight } = messagesContainerRef.value
  isUserScrolledUp.value = scrollHeight - scrollTop - clientHeight > 60
}

const scrollToBottom = (smooth = true) => {
  if (!messagesContainerRef.value || isUserScrolledUp.value) return
  nextTick(() => {
    if (messagesContainerRef.value) {
      messagesContainerRef.value.scrollTo({
        top: messagesContainerRef.value.scrollHeight,
        behavior: smooth ? 'smooth' : 'auto',
      })
    }
  })
}

// Watch message length & stream updates
watch(
  () => messages.value.length,
  () => {
    isUserScrolledUp.value = false
    scrollToBottom(true)
  }
)

watch(
  () => {
    const last = messages.value[messages.value.length - 1]
    return last ? last.content : ''
  },
  () => {
    scrollToBottom(false)
  }
)

// Focus textarea on open
watch(
  () => props.isOpen,
  (open) => {
    if (open) {
      loadHistory()
      nextTick(() => {
        scrollToBottom(false)
        textareaRef.value?.focus()
      })
    }
  }
)

onMounted(() => {
  loadHistory()
})

const handleKeyDown = (e: KeyboardEvent) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault()
    if (!isGenerating.value && draftMessage.value.trim().length >= 2) {
      handleSubmit()
    }
  }
}

const handleSubmit = () => {
  if (isGenerating.value) return
  const text = draftMessage.value.trim()
  if (text.length < 2) return
  sendMessage(text)
  nextTick(() => {
    if (textareaRef.value) {
      textareaRef.value.style.height = '38px'
    }
  })
}

const handleQuickPrompt = (prompt: string) => {
  sendMessage(prompt)
}
</script>

<template>
  <Transition
    enter-active-class="transition duration-200 ease-out"
    enter-from-class="opacity-0 translate-x-4"
    enter-to-class="opacity-100 translate-x-0"
    leave-active-class="transition duration-150 ease-in"
    leave-from-class="opacity-100 translate-x-0"
    leave-to-class="opacity-0 translate-x-4"
  >
    <div
      v-if="isOpen"
      class="fixed inset-3 sm:inset-auto sm:top-4 sm:right-4 sm:w-[400px] sm:h-[calc(100vh-32px)] z-50 bg-white rounded-2xl shadow-[0_8px_30px_rgba(0,0,0,0.08)] border border-[#E5EAF0] flex flex-col overflow-hidden"
    >
      <!-- 1. MINIMAL ENTERPRISE HEADER -->
      <div class="px-4 py-3 bg-white border-b border-[#E5EAF0] flex items-center justify-between shrink-0">
        <div class="flex items-center gap-2.5 min-w-0">
          <div class="w-7 h-7 rounded-lg bg-[#0066B3]/10 text-[#0066B3] flex items-center justify-center shrink-0">
            <Bot class="w-4 h-4" />
          </div>
          <div class="min-w-0">
            <div class="flex items-center gap-2">
              <h3 class="text-sm font-semibold text-[#172B45] truncate">Tanya KMS</h3>
              <div class="flex items-center gap-1">
                <span class="w-1.5 h-1.5 rounded-full bg-[#16A36A]"></span>
                <span class="text-[11px] font-medium text-[#16A36A]">Online</span>
              </div>
            </div>
            <p class="text-[11px] text-[#718096] truncate">Knowledge Assistant</p>
          </div>
        </div>

        <!-- Header Actions -->
        <div class="flex items-center gap-1 shrink-0">
          <!-- New Chat / Clear Chat -->
          <button
            type="button"
            @click="clearChat"
            :disabled="messages.length === 0"
            class="p-1.5 rounded-lg text-[#718096] hover:text-[#172B45] hover:bg-[#F5F7FA] transition disabled:opacity-30 disabled:hover:bg-transparent cursor-pointer"
            title="Percakapan Baru"
          >
            <RotateCcw class="w-4 h-4" />
          </button>

          <!-- Export Markdown -->
          <button
            type="button"
            @click="exportChatToMarkdown"
            :disabled="messages.length === 0"
            class="p-1.5 rounded-lg text-[#718096] hover:text-[#172B45] hover:bg-[#F5F7FA] transition disabled:opacity-30 disabled:hover:bg-transparent cursor-pointer"
            title="Ekspor Percakapan (.md)"
          >
            <Download class="w-4 h-4" />
          </button>

          <!-- Close Panel -->
          <button
            type="button"
            @click="emit('close')"
            class="p-1.5 rounded-lg text-[#718096] hover:text-[#172B45] hover:bg-[#F5F7FA] transition cursor-pointer ml-0.5"
            title="Tutup"
          >
            <X class="w-4 h-4" />
          </button>
        </div>
      </div>

      <!-- ERROR BANNER -->
      <div
        v-if="errorMessage"
        class="px-3.5 py-2 bg-red-50 border-b border-red-100 text-red-700 text-xs flex items-center justify-between gap-2 shrink-0"
      >
        <div class="flex items-center gap-1.5 min-w-0">
          <AlertCircle class="w-3.5 h-3.5 shrink-0 text-red-600" />
          <span class="truncate">{{ errorMessage }}</span>
        </div>
        <button
          type="button"
          @click="errorMessage = ''"
          class="text-red-400 hover:text-red-700 p-0.5 rounded cursor-pointer shrink-0"
        >
          <X class="w-3.5 h-3.5" />
        </button>
      </div>

      <!-- 2. CONVERSATION AREA -->
      <div
        ref="messagesContainerRef"
        @scroll="handleScroll"
        class="flex-1 overflow-y-auto p-4 space-y-4 bg-white"
      >
        <!-- EMPTY STATE (Minimalist Enterprise, Zero 3D / Clutter) -->
        <div
          v-if="messages.length === 0"
          class="h-full flex flex-col justify-center items-center text-center p-2 max-w-[320px] mx-auto"
        >
          <div class="w-10 h-10 rounded-xl bg-[#0066B3]/10 text-[#0066B3] flex items-center justify-center mb-3">
            <Bot class="w-5 h-5" />
          </div>
          <h4 class="text-sm font-semibold text-[#172B45]">Tanya KMS</h4>
          <p class="text-xs text-[#718096] mt-1 mb-6 leading-relaxed">
            Apa yang ingin Anda ketahui tentang dokumentasi dan sistem KMS?
          </p>

          <!-- 3 Relevancy Prompts -->
          <div class="w-full space-y-2 text-left">
            <button
              v-for="(prompt, idx) in quickSuggestions"
              :key="idx"
              type="button"
              @click="handleQuickPrompt(prompt)"
              class="w-full p-2.5 rounded-lg border border-[#E5EAF0] bg-[#F5F7FA] hover:bg-white hover:border-[#0066B3] text-xs text-[#172B45] text-left transition cursor-pointer"
            >
              {{ prompt }}
            </button>
          </div>
        </div>

        <!-- MESSAGE LIST -->
        <ChatMessageItem
          v-for="msg in messages"
          :key="msg.id"
          :message="msg"
          @citation-click="handleCitationClick"
        />
      </div>

      <!-- 3. CHAT INPUT FOOTER -->
      <div class="p-3 bg-white border-t border-[#E5EAF0] shrink-0">
        <form
          @submit.prevent="handleSubmit"
          class="relative flex items-end gap-2 bg-white rounded-xl border border-[#E5EAF0] focus-within:border-[#0066B3] transition p-1.5"
        >
          <textarea
            ref="textareaRef"
            v-model="draftMessage"
            @keydown="handleKeyDown"
            rows="1"
            maxlength="500"
            placeholder="Tulis pertanyaan tentang knowledge KMS..."
            class="w-full bg-transparent resize-none outline-none text-[13px] text-[#172B45] placeholder:text-[#718096] px-2 py-1 min-h-[38px] max-h-[120px] leading-relaxed"
          ></textarea>

          <!-- Action Button: Send or Stop -->
          <div class="flex items-center shrink-0 mb-0.5">
            <!-- Stop Generating -->
            <button
              v-if="isGenerating"
              type="button"
              @click="stopGenerating"
              class="w-7 h-7 rounded-lg bg-red-600 hover:bg-red-700 text-white flex items-center justify-center transition cursor-pointer"
              title="Hentikan Jawaban"
            >
              <Square class="w-3.5 h-3.5 fill-current" />
            </button>

            <!-- Send Message -->
            <button
              v-else
              type="submit"
              :disabled="draftMessage.trim().length < 2"
              class="w-7 h-7 rounded-lg bg-[#0066B3] hover:bg-[#004B87] disabled:bg-[#E5EAF0] text-white disabled:text-[#718096] flex items-center justify-center transition cursor-pointer disabled:cursor-not-allowed"
              title="Kirim Pertanyaan"
            >
              <ArrowUp class="w-4 h-4" />
            </button>
          </div>
        </form>

        <!-- Footer Caption -->
        <div class="flex items-center justify-between text-[10px] text-[#718096] px-1 mt-1.5">
          <span>Enter untuk mengirim, Shift + Enter baris baru</span>
          <span v-if="draftMessage.length > 0" :class="{ 'text-amber-600 font-semibold': draftMessage.length > 450 }">
            {{ draftMessage.length }}/500
          </span>
        </div>
      </div>
    </div>
  </Transition>
</template>
