<script setup lang="ts">
import { computed } from 'vue'
import { marked } from 'marked'
import { FileText, Layers, ExternalLink, Bot } from 'lucide-vue-next'
import type { ChatMessage, AiCitationDto } from '~/types/chat'
import { sanitizeHtml } from '~/utils/sanitize'

const props = defineProps<{
  message: ChatMessage
}>()

const emit = defineEmits<{
  (e: 'citation-click', cite: AiCitationDto): void
}>()

// Configure marked for clean enterprise typography
marked.setOptions({
  gfm: true,
  breaks: true,
})

const renderedHtml = computed(() => {
  if (!props.message.content) return ''
  try {
    let rawHtml = marked.parse(props.message.content) as string

    // Replace citation tags like [1] or [2] with subtle inline index badges
    rawHtml = rawHtml.replace(/\[(\d+)\]/g, (_match, p1) => {
      return `<span class="inline-citation-badge" data-cite-index="${p1}">[${p1}]</span>`
    })

    return sanitizeHtml(rawHtml)
  } catch {
    return sanitizeHtml(props.message.content)
  }
})
</script>

<template>
  <div
    class="flex flex-col w-full text-[13px]"
    :class="message.role === 'user' ? 'items-end' : 'items-start'"
  >
    <!-- USER MESSAGE BUBBLE -->
    <div
      v-if="message.role === 'user'"
      class="max-w-[82%] bg-[#0066B3] text-white rounded-xl px-3 py-2 text-[12.5px] leading-relaxed break-words"
    >
      <div class="whitespace-pre-wrap">{{ message.content }}</div>
      <div v-if="message.timestamp" class="mt-1 text-[9.5px] text-blue-100/75 text-right font-mono">
        {{ message.timestamp }}
      </div>
    </div>

    <!-- AI ASSISTANT RESPONSE (Clean, unboxed enterprise layout) -->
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

      <!-- Rendered Markdown Body -->
      <div
        v-else
        class="chat-markdown text-[13px] leading-relaxed text-[#172B45]"
        v-html="renderedHtml"
      ></div>

      <!-- Timestamp -->
      <div v-if="message.timestamp && !message.isStreaming" class="mt-1.5 text-[10px] text-[#718096] font-mono">
        {{ message.timestamp }}
      </div>

      <!-- KNOWLEDGE CITATIONS (Sumber Referensi Dokumen) -->
      <div
        v-if="message.citations && message.citations.length > 0"
        class="mt-3 pt-2.5 border-t border-[#E5EAF0] space-y-1.5"
      >
        <div class="flex items-center justify-between text-[11px] font-semibold text-[#718096]">
          <span>Sumber Knowledge ({{ message.citations.length }})</span>
        </div>

        <div class="grid grid-cols-1 gap-1.5">
          <button
            v-for="cite in message.citations"
            :key="cite.index"
            type="button"
            @click="emit('citation-click', cite)"
            class="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border border-[#E5EAF0] bg-[#F5F7FA] hover:bg-[#FFFFFF] hover:border-[#0066B3] text-left transition group cursor-pointer"
            :title="`Buka rujukan: ${cite.label}`"
          >
            <div class="flex items-center gap-2 min-w-0">
              <span class="w-4 h-4 rounded bg-[#0066B3]/10 text-[#0066B3] text-[10px] font-bold flex items-center justify-center shrink-0 group-hover:bg-[#0066B3] group-hover:text-white transition">
                {{ cite.index }}
              </span>
              <FileText v-if="cite.reference_type === 'DOCUMENT'" class="w-3.5 h-3.5 text-[#718096] group-hover:text-[#0066B3] shrink-0 transition" />
              <Layers v-else class="w-3.5 h-3.5 text-[#718096] group-hover:text-[#0066B3] shrink-0 transition" />
              <div class="min-w-0">
                <p class="text-xs font-medium text-[#172B45] truncate group-hover:text-[#0066B3] transition">
                  {{ cite.label }}
                </p>
                <p class="text-[10px] text-[#718096] truncate">
                  {{ cite.application_name }} • Tab {{ cite.section_tab }}
                </p>
              </div>
            </div>
            <ExternalLink class="w-3 h-3 text-[#718096] group-hover:text-[#0066B3] shrink-0 transition" />
          </button>
        </div>
      </div>
    </div>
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

/* Subtle in-text citation marker */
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
}
</style>
