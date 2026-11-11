<script setup lang="ts">
import { computed } from 'vue'
import { marked } from 'marked'
import { FileText, Layers, ExternalLink, Bot, User, Sparkles } from 'lucide-vue-next'
import type { ChatMessage, AiCitationDto } from '~/types/chat'

const props = defineProps<{
  message: ChatMessage
}>()

const emit = defineEmits<{
  (e: 'citation-click', cite: AiCitationDto): void
}>()

// Configure marked for clean inline output
marked.setOptions({
  gfm: true,
  breaks: true,
})

const renderedHtml = computed(() => {
  if (!props.message.content) return ''
  try {
    let rawHtml = marked.parse(props.message.content) as string

    // Replace citation tags like [1] or [2] with stylized inline pill markers
    rawHtml = rawHtml.replace(/\[(\d+)\]/g, (match, p1) => {
      return `<span class="inline-citation-marker" data-cite-index="${p1}">[${p1}]</span>`
    })

    return rawHtml
  } catch {
    return props.message.content
  }
})
</script>

<template>
  <div
    class="flex flex-col gap-1 w-full"
    :class="message.role === 'user' ? 'items-end' : 'items-start'"
  >
    <!-- Message Bubble -->
    <div
      class="rounded-2xl text-xs leading-relaxed max-w-[90%] sm:max-w-[85%] transition-all"
      :class="
        message.role === 'user'
          ? 'bg-[#0066B3] text-white rounded-br-xs px-4 py-3 shadow-sm'
          : 'bg-slate-50 border border-slate-200/80 text-slate-800 rounded-bl-xs p-4 shadow-2xs'
      "
    >
      <!-- Assistant Header Indicator -->
      <div v-if="message.role === 'assistant'" class="flex items-center gap-1.5 mb-2 pb-1.5 border-b border-slate-200/60">
        <div class="w-5 h-5 rounded-md bg-blue-100 text-[#0066B3] grid place-items-center shrink-0">
          <Bot class="w-3 h-3" />
        </div>
        <span class="text-[11px] font-bold text-slate-700">Asisten KMS</span>
        <span v-if="message.isStreaming" class="inline-flex items-center gap-1 text-[10px] text-blue-600 font-medium ml-auto">
          <Sparkles class="w-3 h-3 animate-spin" /> Menulis...
        </span>
      </div>

      <!-- Thinking / Waiting First Token State -->
      <div v-if="message.role === 'assistant' && !message.content && message.isStreaming" class="py-2 flex items-center gap-2 text-slate-500">
        <div class="flex gap-1 items-center">
          <span class="w-1.5 h-1.5 bg-[#0066B3] rounded-full animate-bounce [animation-delay:-0.3s]"></span>
          <span class="w-1.5 h-1.5 bg-[#0066B3] rounded-full animate-bounce [animation-delay:-0.15s]"></span>
          <span class="w-1.5 h-1.5 bg-[#0066B3] rounded-full animate-bounce"></span>
        </div>
        <span class="text-[11px] italic">Mencari dokumen rujukan & menyusun jawaban...</span>
      </div>

      <!-- User Message Plain Text -->
      <div v-else-if="message.role === 'user'" class="whitespace-pre-wrap break-words">
        {{ message.content }}
      </div>

      <!-- Assistant Rendered Markdown Content -->
      <div
        v-else
        class="chat-markdown prose-xs break-words space-y-1.5"
        v-html="renderedHtml"
      ></div>

      <!-- Message Timestamp -->
      <div
        v-if="message.timestamp"
        class="mt-1.5 text-[9px] text-right"
        :class="message.role === 'user' ? 'text-blue-100/80' : 'text-slate-400'"
      >
        {{ message.timestamp }}
      </div>
    </div>

    <!-- Verified Knowledge Citations Section (Assistant only) -->
    <div
      v-if="message.role === 'assistant' && message.citations && message.citations.length > 0"
      class="mt-1.5 max-w-[90%] sm:max-w-[85%] w-full space-y-1.5"
    >
      <div class="flex items-center gap-1 text-[10px] font-bold text-slate-500 uppercase tracking-wider px-1">
        <span>Sumber Terverifikasi</span>
        <span class="text-slate-400">({{ message.citations.length }})</span>
      </div>

      <div class="grid grid-cols-1 gap-1.5">
        <button
          v-for="cite in message.citations"
          :key="cite.index"
          type="button"
          @click="emit('citation-click', cite)"
          class="flex items-center justify-between gap-2 p-2 rounded-xl border border-slate-200 bg-white hover:border-[#0066B3] hover:bg-blue-50/40 text-left transition group shadow-2xs cursor-pointer"
          :title="`Buka ${cite.label}`"
        >
          <div class="flex items-center gap-2 min-w-0">
            <span class="w-5 h-5 rounded-md bg-blue-100/80 text-[#0066B3] text-[10px] font-bold grid place-items-center shrink-0 group-hover:bg-[#0066B3] group-hover:text-white transition">
              {{ cite.index }}
            </span>
            <div class="w-4 h-4 text-slate-400 group-hover:text-[#0066B3] shrink-0 transition">
              <FileText v-if="cite.reference_type === 'DOCUMENT'" class="w-4 h-4" />
              <Layers v-else class="w-4 h-4" />
            </div>
            <div class="min-w-0">
              <p class="text-[11px] font-bold text-slate-800 truncate group-hover:text-[#0066B3] transition">
                {{ cite.label }}
              </p>
              <p class="text-[9px] text-slate-400 truncate">
                {{ cite.application_name }} (v{{ cite.version_number }}) • Tab: {{ cite.section_tab }}
              </p>
            </div>
          </div>
          <ExternalLink class="w-3 h-3 text-slate-300 group-hover:text-[#0066B3] shrink-0 transition" />
        </button>
      </div>
    </div>
  </div>
</template>

<style>
/* Markdown styling inside assistant message bubble */
.chat-markdown p {
  margin-bottom: 0.4rem;
  line-height: 1.5;
}
.chat-markdown p:last-child {
  margin-bottom: 0;
}
.chat-markdown ul {
  list-style-type: disc;
  padding-left: 1.2rem;
  margin-bottom: 0.4rem;
}
.chat-markdown ol {
  list-style-type: decimal;
  padding-left: 1.2rem;
  margin-bottom: 0.4rem;
}
.chat-markdown li {
  margin-bottom: 0.2rem;
}
.chat-markdown code {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  background-color: #e2e8f0;
  color: #0f172a;
  padding: 0.1rem 0.3rem;
  border-radius: 4px;
  font-size: 0.85em;
}
.chat-markdown pre {
  background-color: #0f172a;
  color: #f8fafc;
  padding: 0.6rem 0.8rem;
  border-radius: 8px;
  overflow-x: auto;
  margin-top: 0.4rem;
  margin-bottom: 0.4rem;
  font-size: 0.8em;
}
.chat-markdown pre code {
  background-color: transparent;
  padding: 0;
  color: inherit;
}
.chat-markdown table {
  width: 100%;
  border-collapse: collapse;
  margin-top: 0.4rem;
  margin-bottom: 0.4rem;
  font-size: 0.8em;
}
.chat-markdown th,
.chat-markdown td {
  border: 1px solid #cbd5e1;
  padding: 0.3rem 0.5rem;
  text-align: left;
}
.chat-markdown th {
  background-color: #f1f5f9;
  font-weight: 600;
}
.chat-markdown strong {
  font-weight: 700;
  color: #0f172a;
}
.chat-markdown h1,
.chat-markdown h2,
.chat-markdown h3,
.chat-markdown h4 {
  font-weight: 700;
  margin-top: 0.5rem;
  margin-bottom: 0.25rem;
  color: #0f172a;
}
.chat-markdown h1 { font-size: 1.15em; }
.chat-markdown h2 { font-size: 1.05em; }
.chat-markdown h3 { font-size: 0.95em; }

/* In-text citation badges */
.inline-citation-marker {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  font-size: 9px;
  color: #0066b3;
  background-color: #e0f2fe;
  border: 1px solid #bae6fd;
  border-radius: 4px;
  padding: 0 3px;
  margin: 0 1px;
  vertical-align: middle;
}
</style>
