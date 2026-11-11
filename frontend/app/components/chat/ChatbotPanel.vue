<script setup lang="ts">
import { ref, computed, watch, nextTick, onMounted } from 'vue'
import {
  Bot,
  X,
  Send,
  Square,
  Trash2,
  Download,
  AlertCircle,
  Sparkles,
  HelpCircle,
  CornerDownLeft,
} from 'lucide-vue-next'
import ChatMessageItem from '~/components/chat/ChatMessageItem.vue'
import type { AiCitationDto } from '~/types/chat'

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

// Quick prompt suggestions
const quickSuggestions = [
  'Apa saja aplikasi yang terdaftar di KMS?',
  'Teknologi apa saja yang digunakan di sistem aktif?',
  'Bagaimana alur persetujuan dan verifikasi publikasi?',
  'Jelaskan arsitektur dan database aplikasi.',
]

// Auto resize textarea
const adjustTextareaHeight = () => {
  if (!textareaRef.value) return
  textareaRef.value.style.height = 'auto'
  const newHeight = Math.min(textareaRef.value.scrollHeight, 120)
  textareaRef.value.style.height = `${newHeight}px`
}

watch(draftMessage, () => {
  nextTick(adjustTextareaHeight)
})

// Scroll handling
const handleScroll = () => {
  if (!messagesContainerRef.value) return
  const { scrollTop, scrollHeight, clientHeight } = messagesContainerRef.value
  // User is considered scrolled up if they are > 80px from bottom
  isUserScrolledUp.value = scrollHeight - scrollTop - clientHeight > 80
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

// Watch messages changes to auto scroll
watch(
  () => messages.value.length,
  () => {
    isUserScrolledUp.value = false
    scrollToBottom(true)
  }
)

// Watch streaming content updates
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
      textareaRef.value.style.height = 'auto'
    }
  })
}

const handleQuickPrompt = (prompt: string) => {
  sendMessage(prompt)
}
</script>

<template>
  <Transition
    enter-active-class="transition duration-300 ease-out"
    enter-from-class="opacity-0 translate-x-8 scale-95"
    enter-to-class="opacity-100 translate-x-0 scale-100"
    leave-active-class="transition duration-200 ease-in"
    leave-from-class="opacity-100 translate-x-0 scale-100"
    leave-to-class="opacity-0 translate-x-8 scale-95"
  >
    <div
      v-if="isOpen"
      class="fixed inset-3 sm:inset-auto sm:top-4 sm:right-4 sm:w-[420px] sm:h-[calc(100vh-32px)] z-50 bg-white rounded-2xl shadow-2xl border border-slate-200/90 flex flex-col overflow-hidden animate-in fade-in"
    >
      <!-- HEADER -->
      <div class="px-4 py-3 bg-[#072B5E] text-white flex items-center justify-between shrink-0 shadow-xs">
        <div class="flex items-center gap-2.5 min-w-0">
          <div class="w-8 h-8 rounded-xl bg-white/10 text-white grid place-items-center shrink-0 border border-white/15">
            <Bot class="w-4 h-4 text-sky-300" />
          </div>
          <div class="min-w-0">
            <div class="flex items-center gap-1.5">
              <h3 class="text-xs font-bold text-white truncate">Tanya KMS</h3>
              <span class="inline-flex items-center gap-1 px-1.5 py-0.2 rounded-full bg-emerald-500/20 text-emerald-300 text-[9px] font-semibold">
                <span class="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                Online
              </span>
            </div>
            <p class="text-[10px] text-blue-200/80 truncate">AI Knowledge Assistant • Pertamina</p>
          </div>
        </div>

        <!-- Header Actions -->
        <div class="flex items-center gap-1 shrink-0">
          <!-- Export Markdown -->
          <button
            type="button"
            @click="exportChatToMarkdown"
            :disabled="messages.length === 0"
            class="p-1.5 rounded-lg text-blue-200/80 hover:text-white hover:bg-white/10 transition disabled:opacity-30 disabled:hover:bg-transparent cursor-pointer"
            title="Ekspor Percakapan ke Markdown (.md)"
          >
            <Download class="w-4 h-4" />
          </button>

          <!-- Clear Chat -->
          <button
            type="button"
            @click="clearChat"
            :disabled="messages.length === 0"
            class="p-1.5 rounded-lg text-blue-200/80 hover:text-white hover:bg-white/10 transition disabled:opacity-30 disabled:hover:bg-transparent cursor-pointer"
            title="Bersihkan Percakapan"
          >
            <Trash2 class="w-4 h-4" />
          </button>

          <!-- Close Panel -->
          <button
            type="button"
            @click="emit('close')"
            class="p-1.5 rounded-lg text-blue-200/80 hover:text-white hover:bg-white/10 transition cursor-pointer ml-1"
            title="Tutup Panel"
          >
            <X class="w-4 h-4" />
          </button>
        </div>
      </div>

      <!-- ERROR BANNER -->
      <div
        v-if="errorMessage"
        class="px-4 py-2 bg-red-50 border-b border-red-200 text-red-700 text-[11px] flex items-center justify-between gap-2 shrink-0 animate-in fade-in"
      >
        <div class="flex items-center gap-1.5 min-w-0">
          <AlertCircle class="w-4 h-4 shrink-0 text-red-600" />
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

      <!-- CHAT CONVERSATION AREA -->
      <div
        ref="messagesContainerRef"
        @scroll="handleScroll"
        class="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50/50"
      >
        <!-- Welcome Empty State & Quick Prompts -->
        <div
          v-if="messages.length === 0"
          class="h-full flex flex-col justify-center items-center text-center p-4 max-w-xs mx-auto animate-in fade-in"
        >
          <div class="w-12 h-12 rounded-2xl bg-blue-50 border border-blue-200/60 text-[#0066B3] grid place-items-center mb-3 shadow-xs">
            <Sparkles class="w-6 h-6 text-[#0066B3]" />
          </div>
          <h4 class="text-sm font-bold text-slate-800">Selamat Datang di Tanya KMS</h4>
          <p class="text-xs text-slate-500 mt-1 mb-5 leading-relaxed">
            Asisten cerdas untuk mencari informasi arsitektur, teknologi, dan dokumen resmi sistem di KMS Pertamina.
          </p>

          <div class="w-full space-y-1.5 text-left">
            <p class="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-1">Pertanyaan Populer</p>
            <button
              v-for="(prompt, idx) in quickSuggestions"
              :key="idx"
              type="button"
              @click="handleQuickPrompt(prompt)"
              class="w-full p-2.5 rounded-xl border border-slate-200/80 bg-white hover:border-[#0066B3] hover:bg-blue-50/40 text-xs text-slate-700 text-left transition shadow-2xs flex items-center justify-between group cursor-pointer"
            >
              <span class="truncate">{{ prompt }}</span>
              <CornerDownLeft class="w-3.5 h-3.5 text-slate-300 group-hover:text-[#0066B3] shrink-0 transition" />
            </button>
          </div>
        </div>

        <!-- Message List -->
        <ChatMessageItem
          v-for="msg in messages"
          :key="msg.id"
          :message="msg"
          @citation-click="handleCitationClick"
        />
      </div>

      <!-- INPUT FOOTER -->
      <div class="p-3 bg-white border-t border-slate-100 flex flex-col gap-1.5 shrink-0">
        <!-- Input Form -->
        <form @submit.prevent="handleSubmit" class="relative flex items-end gap-2 bg-slate-50 rounded-xl border border-slate-200/90 focus-within:border-[#0066B3] focus-within:ring-2 focus-within:ring-blue-100 transition p-1.5">
          <textarea
            ref="textareaRef"
            v-model="draftMessage"
            @keydown="handleKeyDown"
            rows="1"
            maxlength="500"
            placeholder="Tanyakan dokumentasi sistem KMS... (Enter kirim, Shift+Enter baris baru)"
            class="w-full bg-transparent resize-none outline-none text-xs text-slate-800 placeholder:text-slate-400 p-1.5 min-h-[36px] max-h-[120px] leading-relaxed"
          ></textarea>

          <!-- Action Button: Send or Stop -->
          <div class="flex items-center shrink-0 mb-0.5">
            <!-- Stop Generating -->
            <button
              v-if="isGenerating"
              type="button"
              @click="stopGenerating"
              class="w-8 h-8 rounded-lg bg-red-600 hover:bg-red-700 text-white grid place-items-center transition cursor-pointer shadow-xs"
              title="Hentikan Jawaban"
            >
              <Square class="w-3.5 h-3.5 fill-current" />
            </button>

            <!-- Send Message -->
            <button
              v-else
              type="submit"
              :disabled="draftMessage.trim().length < 2"
              class="w-8 h-8 rounded-lg bg-[#0066B3] hover:bg-[#005494] disabled:bg-slate-200 text-white disabled:text-slate-400 grid place-items-center transition cursor-pointer shadow-xs disabled:cursor-not-allowed"
              title="Kirim Pertanyaan"
            >
              <Send class="w-3.5 h-3.5" />
            </button>
          </div>
        </form>

        <!-- Character Counter & Notice -->
        <div class="flex items-center justify-between text-[9px] text-slate-400 px-1">
          <span>Hanya menjawab berdasarkan dokumen resmi KMS.</span>
          <span :class="{ 'text-amber-600 font-semibold': draftMessage.length > 450 }">
            {{ draftMessage.length }}/500
          </span>
        </div>
      </div>
    </div>
  </Transition>
</template>
