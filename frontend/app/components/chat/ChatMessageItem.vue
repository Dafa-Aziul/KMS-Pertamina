<script lang="ts">
import { Marked } from 'marked'

const chatMarkdown = new Marked({
  gfm: true,
  breaks: true,
  async: false,
})
</script>

<script setup lang="ts">
import { computed, ref, onUnmounted } from 'vue'
import { FileText, Layers, ExternalLink, Bot, BookOpen } from 'lucide-vue-next'
import type { ChatMessage, AiCitationDto } from '~/types/chat'
import { sanitizeHtml, injectCitationBadges } from '~/utils/sanitize'

const props = defineProps<{
  message: ChatMessage
}>()

const emit = defineEmits<{
  (e: 'citation-click', cite: AiCitationDto): void
  (e: 'open-sources', citations: AiCitationDto[]): void
}>()

const renderedHtml = computed(() => {
  if (!props.message.content) return ''
  try {
    let rawHtml = chatMarkdown.parse(props.message.content) as string
    const validIndices = new Set((props.message.citations || []).map((c) => c.index))
    rawHtml = injectCitationBadges(rawHtml, validIndices)
    return sanitizeHtml(rawHtml)
  } catch {
    return sanitizeHtml(props.message.content)
  }
})

// Hover popover state for inline [1] citation badges
const hoveredCite = ref<AiCitationDto | null>(null)
const popoverPos = ref<{ top: number; left: number }>({ top: 0, left: 0 })
let hideTimer: ReturnType<typeof setTimeout> | null = null

const findCitationByIndex = (idxStr: string | null): AiCitationDto | null => {
  if (!idxStr || !props.message.citations?.length) return null
  const idx = Number(idxStr)
  return props.message.citations.find((c) => c.index === idx) || null
}

const cancelHide = () => {
  if (hideTimer) {
    clearTimeout(hideTimer)
    hideTimer = null
  }
}

const scheduleHide = () => {
  cancelHide()
  hideTimer = setTimeout(() => {
    hoveredCite.value = null
  }, 150)
}

const handleMarkdownMouseOver = (e: MouseEvent) => {
  const target = (e.target as HTMLElement | null)?.closest?.('[data-cite-index]') as HTMLElement | null
  if (!target) return
  const cite = findCitationByIndex(target.getAttribute('data-cite-index'))
  if (!cite) return

  cancelHide()
  const rect = target.getBoundingClientRect()
  const cardWidth = 264
  const clampedLeft = Math.max(12, Math.min(rect.left + rect.width / 2 - cardWidth / 2, window.innerWidth - cardWidth - 12))
  const showBelow = rect.top < 140
  popoverPos.value = {
    top: showBelow ? rect.bottom + 6 : rect.top - 6,
    left: clampedLeft,
  }
  hoveredCite.value = cite
}

const handleMarkdownMouseOut = (e: MouseEvent) => {
  const target = (e.target as HTMLElement | null)?.closest?.('[data-cite-index]')
  if (target) scheduleHide()
}

const handleMarkdownClick = (e: MouseEvent) => {
  const target = (e.target as HTMLElement | null)?.closest?.('[data-cite-index]') as HTMLElement | null
  if (!target) return
  const cite = findCitationByIndex(target.getAttribute('data-cite-index'))
  if (cite) {
    hoveredCite.value = null
    emit('citation-click', cite)
  }
}

onUnmounted(() => {
  cancelHide()
})
</script>

<template>
  <div
    class="flex flex-col w-full text-[13px]"
    :class="message.role === 'user' ? 'items-end' : 'items-start'"
  >
    <!-- Pesan user -->
    <div
      v-if="message.role === 'user'"
      class="max-w-[82%] bg-[#0066B3] text-white rounded-xl px-3 py-2 text-[12.5px] leading-relaxed break-words"
    >
      <div class="whitespace-pre-wrap">{{ message.content }}</div>
      <div v-if="message.timestamp" class="mt-1 text-[9.5px] text-blue-100/75 text-right font-mono">
        {{ message.timestamp }}
      </div>
    </div>

    <!-- Respon asisten AI -->
    <div
      v-else
      class="w-full text-[#172B45] text-[12.5px] leading-relaxed break-words py-0.5"
    >
      <!-- Assistant Identity -->
      <div class="flex items-center gap-1.5 mb-2 text-[#718096]">
        <div class="w-4 h-4 rounded bg-[#0066B3]/10 text-[#0066B3] flex items-center justify-center shrink-0">
          <Bot class="w-3 h-3" />
        </div>
        <span class="text-[11px] font-semibold text-[#172B45]">Asisten KMS</span>
        <span v-if="message.isStreaming" class="inline-flex items-center gap-1 text-[11px] text-[#0066B3] font-medium ml-2">
          <span class="w-1.5 h-1.5 rounded-full bg-[#0066B3] animate-pulse"></span>
          Mengetik...
        </span>
      </div>

      <!-- Thinking / Waiting for first token state -->
      <div
        v-if="!message.content && message.isStreaming"
        class="py-2 flex items-center gap-2 text-[#718096] text-xs"
      >
        <div class="flex gap-1 items-center">
          <span class="w-1.5 h-1.5 bg-[#0066B3] rounded-full animate-bounce [animation-delay:-0.3s]"></span>
          <span class="w-1.5 h-1.5 bg-[#0066B3] rounded-full animate-bounce [animation-delay:-0.15s]"></span>
          <span class="w-1.5 h-1.5 bg-[#0066B3] rounded-full animate-bounce"></span>
        </div>
        <span>Mencari rujukan knowledge & menyusun jawaban...</span>
      </div>

      <!-- Rendered Markdown Body with Inline Citation Hover/Click + Typing Cursor -->
      <div
        v-else
        class="chat-markdown text-[13px] leading-relaxed text-[#172B45]"
        :class="{ 'is-streaming-cursor': message.isStreaming }"
        @mouseover="handleMarkdownMouseOver"
        @mouseout="handleMarkdownMouseOut"
        @click="handleMarkdownClick"
        v-html="renderedHtml"
      ></div>

      <!-- Compact Footer: Timestamp + Single Sources Pool Pill (Shown after typing completes) -->
      <div
        v-if="!message.isStreaming && (message.timestamp || (message.citations && message.citations.length > 0))"
        class="mt-2 flex items-center justify-between gap-2"
      >
        <span v-if="message.timestamp" class="text-[10px] text-[#718096] font-mono">
          {{ message.timestamp }}
        </span>
        <span v-else></span>

        <button
          v-if="message.citations && message.citations.length > 0"
          type="button"
          @click="emit('open-sources', message.citations)"
          class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-[#DCE5F0] bg-[#F8FAFC] hover:bg-[#F0F7FF] hover:border-[#0066B3] text-[11px] font-semibold text-[#172B45] hover:text-[#0066B3] transition cursor-pointer"
          title="Lihat semua sumber referensi"
        >
          <BookOpen class="w-3 h-3 text-[#0066B3]" />
          <span>{{ message.citations.length }} Sumber</span>
        </button>
      </div>
    </div>

    <!-- Floating Hover Popover for Inline Citation [1] -->
    <Teleport to="body">
      <div
        v-if="hoveredCite"
        :style="{
          top: `${popoverPos.top}px`,
          left: `${popoverPos.left}px`,
          transform: popoverPos.top < 146 ? 'translateY(0)' : 'translateY(-100%)',
        }"
        @mouseenter="cancelHide"
        @mouseleave="scheduleHide"
        @click="emit('citation-click', hoveredCite); hoveredCite = null"
        class="fixed z-[70] w-[264px] rounded-xl border border-slate-200 bg-white p-3 shadow-lg cursor-pointer transition hover:border-[#0066B3]"
      >
        <div class="flex items-center justify-between gap-2 mb-1.5">
          <div class="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-[#0066B3]">
            <span class="w-4 h-4 rounded bg-[#0066B3] text-white inline-flex items-center justify-center text-[10px]">
              {{ hoveredCite.index }}
            </span>
            <FileText v-if="hoveredCite.reference_type === 'DOCUMENT'" class="w-3 h-3" />
            <Layers v-else class="w-3 h-3" />
            <span>{{ hoveredCite.reference_type === 'DOCUMENT' ? 'Dokumen' : 'Seksi Dokumentasi' }}</span>
          </div>
          <ExternalLink class="w-3 h-3 text-slate-400 shrink-0" />
        </div>
        <p class="text-xs font-bold text-slate-800 leading-snug line-clamp-2">
          {{ hoveredCite.label }}
        </p>
        <p class="mt-1 text-[11px] text-slate-500 truncate">
          {{ hoveredCite.application_name }} • Tab {{ hoveredCite.section_tab }}
        </p>
      </div>
    </Teleport>
  </div>
</template>

<style>
/* Enterprise Markdown Typography */
.chat-markdown p {
  margin-bottom: 0.5rem;
  line-height: 1.6;
}
.chat-markdown p:last-child {
  margin-bottom: 0;
}
.chat-markdown ul {
  list-style-type: disc;
  padding-left: 1.25rem;
  margin-bottom: 0.5rem;
}
.chat-markdown ol {
  list-style-type: decimal;
  padding-left: 1.25rem;
  margin-bottom: 0.5rem;
}
.chat-markdown li {
  margin-bottom: 0.25rem;
  line-height: 1.5;
}
.chat-markdown code {
  font-family: "Geist Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  background-color: #F1F5F9;
  color: #172B45;
  padding: 0.1rem 0.3rem;
  border-radius: 4px;
  font-size: 0.85em;
  border: 1px solid #E2E8F0;
}
.chat-markdown pre {
  background-color: #0F172A;
  color: #F8FAFC;
  padding: 0.75rem 1rem;
  border-radius: 8px;
  overflow-x: auto;
  margin-top: 0.5rem;
  margin-bottom: 0.5rem;
  font-size: 0.85em;
  line-height: 1.5;
}
.chat-markdown pre code {
  background-color: transparent;
  padding: 0;
  border: 0;
  color: inherit;
}
.chat-markdown table {
  width: 100%;
  border-collapse: collapse;
  margin-top: 0.5rem;
  margin-bottom: 0.5rem;
  font-size: 0.85em;
}
.chat-markdown th,
.chat-markdown td {
  border: 1px solid #E5EAF0;
  padding: 0.4rem 0.6rem;
  text-align: left;
}
.chat-markdown th {
  background-color: #F5F7FA;
  font-weight: 600;
  color: #172B45;
}
.chat-markdown strong {
  font-weight: 600;
  color: #172B45;
}
.chat-markdown h1,
.chat-markdown h2,
.chat-markdown h3,
.chat-markdown h4 {
  font-weight: 700;
  color: #172B45;
  margin-top: 0.75rem;
  margin-bottom: 0.35rem;
}
.chat-markdown h1 { font-size: 1.15em; }
.chat-markdown h2 { font-size: 1.05em; }
.chat-markdown h3 { font-size: 0.95em; }

/* Interactive in-text citation badge */
.inline-citation-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-weight: 600;
  font-size: 10px;
  color: #0066B3;
  background-color: #F0F7FF;
  border: 1px solid #CDE4FA;
  border-radius: 4px;
  padding: 0 4px;
  margin: 0 1px;
  vertical-align: middle;
  cursor: pointer;
  transition: background-color 120ms ease, color 120ms ease, border-color 120ms ease;
}
.inline-citation-badge:hover {
  background-color: #0066B3;
  border-color: #0066B3;
  color: #ffffff;
}

/* Subtle blinking typing cursor while streaming */
.chat-markdown.is-streaming-cursor > :last-child::after {
  content: '';
  display: inline-block;
  width: 2px;
  height: 1em;
  margin-left: 3px;
  vertical-align: -0.15em;
  background-color: #0066B3;
  animation: kms-caret-blink 0.9s steps(1, end) infinite;
}
@keyframes kms-caret-blink {
  0%, 49% { opacity: 1; }
  50%, 100% { opacity: 0; }
}
@media (prefers-reduced-motion: reduce) {
  .chat-markdown.is-streaming-cursor > :last-child::after {
    animation: none;
  }
}
</style>
