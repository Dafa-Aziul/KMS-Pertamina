<script setup lang="ts">
import { ref, watch, nextTick, onMounted, onUnmounted } from 'vue'
import {
  Bot,
  X,
  ArrowUp,
  Square,
  RotateCcw,
  Download,
  AlertCircle,
  BookOpen,
  FileText,
  Layers,
  ExternalLink,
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
const elapsedSeconds = ref(0)
const activeSourcesDrawer = ref<AiCitationDto[] | null>(null)
let elapsedTimer: ReturnType<typeof setInterval> | null = null

const openSourcesDrawer = (citations: AiCitationDto[]) => {
  activeSourcesDrawer.value = citations
}

const closeSourcesDrawer = () => {
  activeSourcesDrawer.value = null
}

const handleDrawerCitationClick = (cite: AiCitationDto) => {
  closeSourcesDrawer()
  handleCitationClick(cite)
}

watch(isGenerating, (generating) => {
  if (elapsedTimer) {
    clearInterval(elapsedTimer)
    elapsedTimer = null
  }
  if (generating) {
    elapsedSeconds.value = 0
    elapsedTimer = setInterval(() => {
      elapsedSeconds.value++
    }, 1000)
  } else {
    elapsedSeconds.value = 0
  }
})

onUnmounted(() => {
  if (elapsedTimer) clearInterval(elapsedTimer)
})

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
  const newHeight = Math.min(textareaRef.value.scrollHeight, 80)
  textareaRef.value.style.height = `${Math.max(newHeight, 28)}px`
}

watch(draftMessage, () => {
  nextTick(adjustTextareaHeight)
})

// Scroll handling
const handleScroll = () => {
  if (!messagesContainerRef.value) return
  const { scrollTop, scrollHeight, clientHeight } = messagesContainerRef.value
  isUserScrolledUp.value = scrollHeight - scrollTop - clientHeight > 50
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
    } else {
      closeSourcesDrawer()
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
      textareaRef.value.style.height = '28px'
    }
  })
}

const handleQuickPrompt = (prompt: string) => {
  sendMessage(prompt)
}
</script>

<template>
  <Transition
    enter-active-class="transition duration-150 ease-out"
    enter-from-class="opacity-0 translate-y-2 scale-98"
    enter-to-class="opacity-100 translate-y-0 scale-100"
    leave-active-class="transition duration-100 ease-in"
    leave-from-class="opacity-100 translate-y-0 scale-100"
    leave-to-class="opacity-0 translate-y-2 scale-98"
  >
    <!-- FLOATING COMPACT PANEL: 380px wide, bottom/right 20px, height 72vh (max 760px, min 480px) -->
    <div
      v-if="isOpen"
      data-tour="ai-chatbot-panel"
      class="fixed z-50 inset-x-4 bottom-4 h-[75vh] max-h-[760px] min-h-[440px] sm:inset-auto sm:right-5 sm:bottom-5 sm:w-[380px] sm:max-w-[calc(100vw-32px)] sm:h-[72vh] sm:max-h-[760px] sm:min-h-[480px] bg-white rounded-2xl shadow-[0_10px_36px_rgba(0,0,0,0.12)] border border-[#E5EAF0] flex flex-col overflow-hidden font-sans"
    >
      <!-- 1. COMPACT HEADER (Height ~54px) -->
      <div class="h-[54px] px-3.5 bg-white border-b border-[#E5EAF0] flex items-center justify-between shrink-0">
        <div class="flex items-center gap-2 min-w-0">
          <div class="w-6 h-6 rounded-md bg-[#0066B3]/10 text-[#0066B3] flex items-center justify-center shrink-0">
            <Bot class="w-3.5 h-3.5" />
          </div>
          <div class="min-w-0">
            <div class="flex items-center gap-1.5">
              <h3 class="text-[13px] font-semibold text-[#172B45] truncate leading-tight">Tanya KMS</h3>
              <div class="flex items-center gap-1">
                <span class="w-1.5 h-1.5 rounded-full bg-[#16A36A]"></span>
                <span class="text-[10px] font-medium text-[#16A36A]">Online</span>
              </div>
            </div>
            <p class="text-[10px] text-[#718096] truncate leading-tight">Knowledge Assistant</p>
          </div>
        </div>

        <!-- Header Actions -->
        <div class="flex items-center gap-0.5 shrink-0">
          <!-- New Chat -->
          <button
            type="button"
            @click="clearChat"
            :disabled="messages.length === 0"
            class="p-1.5 rounded-md text-[#718096] hover:text-[#172B45] hover:bg-[#F5F7FA] transition disabled:opacity-25 disabled:hover:bg-transparent cursor-pointer"
            title="Percakapan Baru"
          >
            <RotateCcw class="w-3.5 h-3.5" />
          </button>

          <!-- Export Markdown -->
          <button
            type="button"
            @click="exportChatToMarkdown"
            :disabled="messages.length === 0"
            class="p-1.5 rounded-md text-[#718096] hover:text-[#172B45] hover:bg-[#F5F7FA] transition disabled:opacity-25 disabled:hover:bg-transparent cursor-pointer"
            title="Ekspor Percakapan (.md)"
          >
            <Download class="w-3.5 h-3.5" />
          </button>

          <!-- Close Panel -->
          <button
            type="button"
            @click="emit('close')"
            class="p-1.5 rounded-md text-[#718096] hover:text-[#172B45] hover:bg-[#F5F7FA] transition cursor-pointer"
            title="Tutup"
          >
            <X class="w-4 h-4" />
          </button>
        </div>
      </div>

      <!-- Error banner -->
      <div
        v-if="errorMessage"
        class="px-3 py-1.5 bg-red-50 border-b border-red-100 text-red-700 text-[11px] flex items-center justify-between gap-2 shrink-0"
      >
        <div class="flex items-center gap-1.5 min-w-0">
          <AlertCircle class="w-3 h-3 shrink-0 text-red-600" />
          <span class="truncate">{{ errorMessage }}</span>
        </div>
        <button
          type="button"
          @click="errorMessage = ''"
          class="text-red-400 hover:text-red-700 p-0.5 rounded cursor-pointer shrink-0"
        >
          <X class="w-3 h-3" />
        </button>
      </div>

      <!-- 2. CONVERSATION AREA + BOTTOM SHEET SOURCES POOL (Above Input) -->
      <div class="relative flex-1 min-h-0 flex flex-col overflow-hidden">
      <div
        ref="messagesContainerRef"
        @scroll="handleScroll"
        class="flex-1 overflow-y-auto p-3.5 space-y-3.5 bg-white"
      >
        <!-- EMPTY STATE (Minimalist Enterprise, Zero Ornaments) -->
        <div
          v-if="messages.length === 0"
          class="h-full flex flex-col justify-center items-center text-center p-2 max-w-[300px] mx-auto"
        >
          <div class="w-9 h-9 rounded-xl bg-[#0066B3]/10 text-[#0066B3] flex items-center justify-center mb-2.5">
            <Bot class="w-5 h-5" />
          </div>
          <h4 class="text-[13px] font-semibold text-[#172B45]">Tanya KMS</h4>
          <p class="text-[11.5px] text-[#718096] mt-1 mb-5 leading-relaxed">
            Apa yang ingin Anda ketahui tentang dokumentasi dan sistem KMS?
          </p>

          <!-- 3 Simple Relevant Prompts -->
          <div class="w-full space-y-1.5 text-left">
            <button
              v-for="(prompt, idx) in quickSuggestions"
              :key="idx"
              type="button"
              @click="handleQuickPrompt(prompt)"
              class="w-full p-2.5 rounded-lg border border-[#E5EAF0] bg-[#F5F7FA] hover:bg-white hover:border-[#0066B3] text-[11.5px] text-[#172B45] text-left transition cursor-pointer"
            >
              {{ prompt }}
            </button>
          </div>
        </div>

        <!-- Daftar pesan -->
        <ChatMessageItem
          v-for="msg in messages"
          :key="msg.id"
          :message="msg"
          @citation-click="handleCitationClick"
          @open-sources="openSourcesDrawer"
        />
      </div>

      <!-- BOTTOM-UP SOURCES POOL POPUP WITH BACKDROP (Starts right above input) -->
      <Transition name="kms-bottom-sheet">
        <div
          v-if="activeSourcesDrawer && activeSourcesDrawer.length > 0"
          @click.self="closeSourcesDrawer"
          class="absolute inset-0 z-20 flex flex-col justify-end bg-slate-900/40 backdrop-blur-[1px]"
        >
          <div class="kms-bottom-sheet-panel w-full max-h-[82%] rounded-t-2xl bg-white shadow-[0_-8px_28px_rgba(15,23,42,0.16)] border-t border-slate-200 flex flex-col overflow-hidden">
            <div class="h-[48px] px-3.5 border-b border-[#E5EAF0] flex items-center justify-between shrink-0 bg-[#F8FAFC]">
              <div class="flex items-center gap-2 min-w-0">
                <BookOpen class="w-4 h-4 text-[#0066B3] shrink-0" />
                <h4 class="text-[13px] font-bold text-[#172B45] truncate">
                  Sumber Knowledge ({{ activeSourcesDrawer.length }})
                </h4>
              </div>
              <button
                type="button"
                @click="closeSourcesDrawer"
                class="p-1.5 rounded-md text-[#718096] hover:text-[#172B45] hover:bg-white transition cursor-pointer"
                title="Tutup daftar sumber"
                aria-label="Tutup daftar sumber"
              >
                <X class="w-4 h-4" />
              </button>
            </div>

            <div class="flex-1 overflow-y-auto p-3.5 space-y-2">
              <button
                v-for="cite in activeSourcesDrawer"
                :key="cite.index"
                type="button"
                @click="handleDrawerCitationClick(cite)"
                class="w-full flex items-center justify-between gap-2.5 p-2.5 rounded-xl border border-[#E5EAF0] bg-[#F8FAFC] hover:bg-white hover:border-[#0066B3] text-left transition group cursor-pointer"
              >
                <div class="flex items-center gap-2.5 min-w-0">
                  <span class="w-5 h-5 rounded-md bg-[#0066B3]/10 text-[#0066B3] text-[11px] font-bold flex items-center justify-center shrink-0 group-hover:bg-[#0066B3] group-hover:text-white transition">
                    {{ cite.index }}
                  </span>
                  <FileText v-if="cite.reference_type === 'DOCUMENT'" class="w-3.5 h-3.5 text-[#718096] group-hover:text-[#0066B3] shrink-0 transition" />
                  <Layers v-else class="w-3.5 h-3.5 text-[#718096] group-hover:text-[#0066B3] shrink-0 transition" />
                  <div class="min-w-0">
                    <p class="text-xs font-semibold text-[#172B45] truncate group-hover:text-[#0066B3] transition">
                      {{ cite.label }}
                    </p>
                    <p class="text-[10.5px] text-[#718096] truncate">
                      {{ cite.application_name }} • Tab {{ cite.section_tab }}
                    </p>
                  </div>
                </div>
                <ExternalLink class="w-3.5 h-3.5 text-[#718096] group-hover:text-[#0066B3] shrink-0 transition" />
              </button>
            </div>
          </div>
        </div>
      </Transition>
      </div>

      <!-- 3. COMPACT INPUT AREA (Height ~55-65px) -->
      <div class="p-2.5 bg-white border-t border-[#E5EAF0] shrink-0">
        <form
          @submit.prevent="handleSubmit"
          class="flex items-center gap-1.5 bg-white rounded-lg border border-[#E5EAF0] focus-within:border-[#0066B3] transition px-2 py-1 min-h-[42px]"
        >
          <textarea
            ref="textareaRef"
            v-model="draftMessage"
            @keydown="handleKeyDown"
            rows="1"
            maxlength="500"
            placeholder="Tulis pertanyaan tentang knowledge KMS..."
            class="w-full bg-transparent resize-none outline-none text-[12.5px] text-[#172B45] placeholder:text-[#718096] py-1 min-h-[28px] max-h-[80px] leading-snug"
          ></textarea>

          <!-- Action Button: Send or Stop -->
          <div class="flex items-center shrink-0">
            <!-- Stop Generating -->
            <button
              v-if="isGenerating"
              type="button"
              @click="stopGenerating"
              class="px-2 h-7 rounded bg-red-600 hover:bg-red-700 text-white flex items-center gap-1 text-[11px] font-semibold transition cursor-pointer"
              title="Hentikan Jawaban"
            >
              <Square class="w-3 h-3 fill-current" />
              <span>Stop</span>
            </button>

            <!-- Send Message -->
            <button
              v-else
              type="submit"
              :disabled="draftMessage.trim().length < 2"
              class="w-6 h-6 rounded bg-[#0066B3] hover:bg-[#004B87] disabled:bg-[#E5EAF0] text-white disabled:text-[#718096] flex items-center justify-center transition cursor-pointer disabled:cursor-not-allowed"
              title="Kirim Pertanyaan"
            >
              <ArrowUp class="w-3.5 h-3.5" />
            </button>
          </div>
        </form>

        <!-- Compact Hint -->
        <div class="flex items-center justify-between text-[9.5px] text-[#718096] px-1 mt-1">
          <span v-if="isGenerating" class="text-[#0066B3] font-medium">
            Menyusun jawaban... ({{ elapsedSeconds }}d)
          </span>
          <span v-else>Enter kirim • Shift+Enter baris baru</span>
          <span v-if="draftMessage.length > 0" :class="{ 'text-amber-600 font-semibold': draftMessage.length > 450 }">
            {{ draftMessage.length }}/500
          </span>
        </div>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.kms-bottom-sheet-enter-active {
  transition: opacity 340ms cubic-bezier(0.22, 1, 0.36, 1);
}
.kms-bottom-sheet-leave-active {
  transition: opacity 260ms cubic-bezier(0.4, 0, 0.2, 1);
}
.kms-bottom-sheet-enter-from,
.kms-bottom-sheet-leave-to {
  opacity: 0;
}
.kms-bottom-sheet-enter-active .kms-bottom-sheet-panel {
  transition: transform 340ms cubic-bezier(0.22, 1, 0.36, 1);
}
.kms-bottom-sheet-leave-active .kms-bottom-sheet-panel {
  transition: transform 260ms cubic-bezier(0.4, 0, 0.2, 1);
}
.kms-bottom-sheet-enter-from .kms-bottom-sheet-panel,
.kms-bottom-sheet-leave-to .kms-bottom-sheet-panel {
  transform: translateY(100%);
}
@media (prefers-reduced-motion: reduce) {
  .kms-bottom-sheet-enter-active,
  .kms-bottom-sheet-leave-active,
  .kms-bottom-sheet-enter-active .kms-bottom-sheet-panel,
  .kms-bottom-sheet-leave-active .kms-bottom-sheet-panel {
    transition-duration: 0.01ms !important;
  }
}
</style>
