<script setup lang="ts">
import {
  Search,
  X,
  Layers,
  FolderKanban,
  Zap,
  FileText,
  ArrowRight,
  Loader2,
  Sparkles,
  CornerDownLeft,
} from 'lucide-vue-next'

const props = defineProps<{
  isOpen: boolean
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'open'): void
}>()

const query = ref('')
const isLoading = ref(false)
const inputRef = ref<HTMLInputElement | null>(null)
const activeCategory = ref<'ALL' | 'APPLICATIONS' | 'PROJECTS' | 'FEATURES' | 'DOCUMENTS'>('ALL')

const rawResults = ref<any>({
  applications: [],
  projects: [],
  features: [],
  documents: [],
})
const totalMatches = ref(0)
const { fetchApi } = useApi()

// Preset quick search recommendations
const QUICK_SUGGESTIONS = [
  'MyPertamina',
  'Testing Proyek',
  'IT Digital',
  'Architecture',
  'Development',
]

watch(
  () => props.isOpen,
  (val) => {
    if (val) {
      nextTick(() => {
        inputRef.value?.focus()
      })
    }
  }
)

let debounceTimer: any = null

// Smart substring & word-start sorting
function sortPrefixFirst<T extends Record<string, any>>(items: T[], key: string, q: string): T[] {
  if (!items || !items.length) return []
  const lowerQ = q.trim().toLowerCase()
  if (!lowerQ) return items

  return [...items].sort((a, b) => {
    const valA = String(a[key] || '').toLowerCase()
    const valB = String(b[key] || '').toLowerCase()

    const exactA = valA.startsWith(lowerQ)
    const exactB = valB.startsWith(lowerQ)
    if (exactA && !exactB) return -1
    if (!exactA && exactB) return 1

    // Word prefix (e.g. in "MyPertamina" or "Testing Proyek")
    const wordsA = valA.split(/[\s_\-.]+/)
    const wordsB = valB.split(/[\s_\-.]+/)
    const wordA = wordsA.some((w) => w.startsWith(lowerQ))
    const wordB = wordsB.some((w) => w.startsWith(lowerQ))
    if (wordA && !wordB) return -1
    if (!wordA && wordB) return 1

    return 0
  })
}

// Highlight matched substring
function highlight(text: string, q: string): string {
  if (!text || !q.trim()) return text || ''
  const escaped = q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const regex = new RegExp(`(${escaped})`, 'gi')
  return text.replace(
    regex,
    '<mark class="bg-blue-100 text-[#0066b3] font-bold rounded px-0.5 not-italic">$1</mark>'
  )
}

const performSearch = async () => {
  const trimmed = query.value.trim()
  if (!trimmed) {
    rawResults.value = { applications: [], projects: [], features: [], documents: [] }
    totalMatches.value = 0
    return
  }

  isLoading.value = true
  try {
    const res = await fetchApi<any>(`/search?q=${encodeURIComponent(trimmed)}&limit=10`)
    if (res.success && res.data) {
      rawResults.value = res.data.results || {}
      totalMatches.value = res.data.total_matches || 0
    }
  } catch (err) {
    console.error('Omnibox search error:', err)
  } finally {
    isLoading.value = false
  }
}

// Fast responsive search on keystroke (120ms debounce)
watch(query, () => {
  clearTimeout(debounceTimer)
  debounceTimer = setTimeout(() => {
    performSearch()
  }, 300)
})

// Sorted Results (Prefix and word-start matched first)
const sortedResults = computed(() => {
  const q = query.value.trim()
  return {
    applications: sortPrefixFirst(rawResults.value.applications || [], 'application_name', q),
    projects: sortPrefixFirst(rawResults.value.projects || [], 'project_name', q),
    features: sortPrefixFirst(rawResults.value.features || [], 'feature_name', q),
    documents: sortPrefixFirst(rawResults.value.documents || [], 'document_name', q),
  }
})

// Dynamic Autocomplete Suggestions based on current query
const dynamicSuggestions = computed(() => {
  const q = query.value.trim().toLowerCase()
  if (!q) return []

  const set = new Set<string>()
  for (const app of sortedResults.value.applications) {
    if (app.application_name) set.add(app.application_name)
  }
  for (const proj of sortedResults.value.projects) {
    if (proj.project_name) set.add(proj.project_name)
  }
  for (const feat of sortedResults.value.features) {
    if (feat.feature_name) set.add(feat.feature_name)
  }

  return Array.from(set).slice(0, 4)
})

const applySuggestion = (text: string) => {
  query.value = text
  performSearch()
  nextTick(() => {
    inputRef.value?.focus()
  })
}

const close = () => {
  query.value = ''
  rawResults.value = { applications: [], projects: [], features: [], documents: [] }
  totalMatches.value = 0
  activeCategory.value = 'ALL'
  emit('close')
}

// Global keyboard shortcut
const handleKeyDown = (e: KeyboardEvent) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault()
    if (props.isOpen) close()
    else emit('open')
  }
  if (e.key === 'Escape' && props.isOpen) {
    close()
  }
}

onMounted(() => {
  window.addEventListener('keydown', handleKeyDown)
})

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeyDown)
})
</script>

<template>
  <Teleport to="body">
    <div
      v-if="isOpen"
      class="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-20 px-4 bg-slate-900/60 backdrop-blur-sm transition-opacity"
      @click.self="close"
    >
      <div class="w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        
        <!-- Search Input Bar -->
        <div class="flex items-center gap-3 px-5 py-3.5 border-b border-slate-100">
          <Search class="w-5 h-5 text-[#0066b3] shrink-0" />
          <input
            v-model="query"
            ref="inputRef"
            type="text"
            autofocus
            placeholder="Ketik untuk mencari (misal: 'pe' atau 'pertamina')..."
            class="flex-1 bg-transparent border-0 outline-none text-slate-800 text-sm placeholder:text-slate-400 font-medium"
          />
          
          <div v-if="isLoading" class="shrink-0 flex items-center gap-1.5 text-xs text-[#0066b3] font-semibold">
            <Loader2 class="w-4 h-4 animate-spin" />
            <span class="hidden sm:inline text-[11px]">Mencari...</span>
          </div>

          <button
            v-if="query"
            @click="query = ''; performSearch()"
            class="p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition text-xs font-semibold"
            title="Hapus pencarian"
          >
            Clear
          </button>

          <button
            @click="close"
            class="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition"
            title="Tutup (Esc)"
          >
            <X class="w-4 h-4" />
          </button>
        </div>

        <!-- Dynamic Autocomplete Suggestions Bar (Shows when typing) -->
        <div
          v-if="query.trim() && dynamicSuggestions.length"
          class="flex flex-wrap items-center gap-1.5 px-5 py-2 bg-blue-50/60 border-b border-blue-100/70 text-xs"
        >
          <span class="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Saran Cocok:</span>
          <button
            v-for="s in dynamicSuggestions"
            :key="s"
            type="button"
            @click="applySuggestion(s)"
            class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white border border-blue-200 text-[#0066b3] text-[11px] font-semibold hover:bg-blue-100/50 transition cursor-pointer shadow-xs"
          >
            <span>{{ s }}</span>
            <CornerDownLeft class="w-2.5 h-2.5 opacity-60" />
          </button>
        </div>

        <!-- Category Filter Tabs (When results exist) -->
        <div
          v-if="query.trim() && totalMatches > 0"
          class="flex items-center gap-2 px-5 py-2 bg-slate-50 border-b border-slate-100 text-xs overflow-x-auto"
        >
          <button
            type="button"
            @click="activeCategory = 'ALL'"
            class="px-2.5 py-1 rounded-lg font-bold text-[11px] transition"
            :class="activeCategory === 'ALL' ? 'bg-[#0066b3] text-white shadow-xs' : 'text-slate-600 hover:bg-slate-200/60'"
          >
            Semua ({{ totalMatches }})
          </button>
          <button
            v-if="sortedResults.applications.length"
            type="button"
            @click="activeCategory = 'APPLICATIONS'"
            class="px-2.5 py-1 rounded-lg font-bold text-[11px] transition"
            :class="activeCategory === 'APPLICATIONS' ? 'bg-[#0066b3] text-white shadow-xs' : 'text-slate-600 hover:bg-slate-200/60'"
          >
            Aplikasi ({{ sortedResults.applications.length }})
          </button>
          <button
            v-if="sortedResults.projects.length"
            type="button"
            @click="activeCategory = 'PROJECTS'"
            class="px-2.5 py-1 rounded-lg font-bold text-[11px] transition"
            :class="activeCategory === 'PROJECTS' ? 'bg-[#0066b3] text-white shadow-xs' : 'text-slate-600 hover:bg-slate-200/60'"
          >
            Proyek ({{ sortedResults.projects.length }})
          </button>
          <button
            v-if="sortedResults.features.length"
            type="button"
            @click="activeCategory = 'FEATURES'"
            class="px-2.5 py-1 rounded-lg font-bold text-[11px] transition"
            :class="activeCategory === 'FEATURES' ? 'bg-[#0066b3] text-white shadow-xs' : 'text-slate-600 hover:bg-slate-200/60'"
          >
            Fitur ({{ sortedResults.features.length }})
          </button>
          <button
            v-if="sortedResults.documents.length"
            type="button"
            @click="activeCategory = 'DOCUMENTS'"
            class="px-2.5 py-1 rounded-lg font-bold text-[11px] transition"
            :class="activeCategory === 'DOCUMENTS' ? 'bg-[#0066b3] text-white shadow-xs' : 'text-slate-600 hover:bg-slate-200/60'"
          >
            Dokumen ({{ sortedResults.documents.length }})
          </button>
        </div>

        <!-- Search Results Body -->
        <div class="max-h-[60vh] overflow-y-auto p-4 space-y-4">
          
          <!-- Empty Query: Show Preset Quick Suggestions -->
          <div v-if="!query.trim()" class="py-6 px-2">
            <p class="text-xs text-slate-500 font-medium mb-3">
              Mulai mengetik huruf awalan (contoh: <strong class="text-slate-800">"pe"</strong> untuk mencari <strong class="text-[#0066b3]">"MyPertamina"</strong>), atau pilih saran cepat di bawah ini:
            </p>
            <div class="flex flex-wrap gap-2">
              <button
                v-for="s in QUICK_SUGGESTIONS"
                :key="s"
                type="button"
                @click="applySuggestion(s)"
                class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-blue-50 hover:text-[#0066b3] border border-slate-200/80 text-xs font-semibold text-slate-700 transition cursor-pointer"
              >
                <Search class="w-3 h-3 text-slate-400" />
                <span>{{ s }}</span>
              </button>
            </div>
            <div class="mt-8 pt-4 border-t border-slate-100 text-[11px] text-slate-400 flex items-center justify-between">
              <span>Mencari secara real-time di 4 kategori data</span>
              <span class="font-mono text-[10px]">Aplikasi • Proyek • Fitur • Dokumen</span>
            </div>
          </div>

          <!-- Zero Matches Found -->
          <div v-else-if="!isLoading && totalMatches === 0" class="py-10 text-center">
            <div class="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
              <Search class="w-6 h-6" />
            </div>
            <p class="text-sm font-bold text-slate-800">Tidak ada hasil ditemukan</p>
            <p class="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
              Tidak ada data yang cocok dengan awalan atau kata kunci <strong class="text-slate-700">"{{ query }}"</strong>.
            </p>
          </div>

          <!-- 1. Applications Results -->
          <div
            v-if="(activeCategory === 'ALL' || activeCategory === 'APPLICATIONS') && sortedResults.applications?.length"
            class="space-y-1.5"
          >
            <div class="px-2 text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
              <Layers class="w-3.5 h-3.5 text-[#0066b3]" />
              <span>Aplikasi ({{ sortedResults.applications.length }})</span>
            </div>
            <div class="divide-y divide-slate-100 border border-slate-100 rounded-xl overflow-hidden bg-white">
              <NuxtLink
                v-for="app in sortedResults.applications"
                :key="app.id"
                :to="`/applications/${app.id}`"
                @click="close"
                class="flex items-center justify-between p-3 hover:bg-blue-50/50 transition group"
              >
                <div>
                  <p
                    class="text-xs font-bold text-slate-800 group-hover:text-[#0066b3] transition"
                    v-html="highlight(app.application_name, query)"
                  ></p>
                  <p class="text-[11px] text-slate-500 mt-0.5">
                    Proyek: <span v-html="highlight(app.project_name, query)"></span> • {{ app.development_status }}
                  </p>
                </div>
                <ArrowRight class="w-4 h-4 text-slate-300 group-hover:text-[#0066b3] group-hover:translate-x-0.5 transition" />
              </NuxtLink>
            </div>
          </div>

          <!-- 2. Projects Results -->
          <div
            v-if="(activeCategory === 'ALL' || activeCategory === 'PROJECTS') && sortedResults.projects?.length"
            class="space-y-1.5"
          >
            <div class="px-2 text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
              <FolderKanban class="w-3.5 h-3.5 text-emerald-600" />
              <span>Proyek ({{ sortedResults.projects.length }})</span>
            </div>
            <div class="divide-y divide-slate-100 border border-slate-100 rounded-xl overflow-hidden bg-white">
              <NuxtLink
                v-for="proj in sortedResults.projects"
                :key="proj.id"
                :to="`/projects/${proj.id}`"
                @click="close"
                class="flex items-center justify-between p-3 hover:bg-emerald-50/50 transition group"
              >
                <div>
                  <p
                    class="text-xs font-bold text-slate-800 group-hover:text-emerald-700 transition"
                    v-html="highlight(proj.project_name, query)"
                  ></p>
                  <p class="text-[11px] text-slate-500 mt-0.5">
                    Divisi: <span v-html="highlight(proj.function_name, query)"></span>
                  </p>
                </div>
                <ArrowRight class="w-4 h-4 text-slate-300 group-hover:text-emerald-700 group-hover:translate-x-0.5 transition" />
              </NuxtLink>
            </div>
          </div>

          <!-- 3. Features Results -->
          <div
            v-if="(activeCategory === 'ALL' || activeCategory === 'FEATURES') && sortedResults.features?.length"
            class="space-y-1.5"
          >
            <div class="px-2 text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
              <Zap class="w-3.5 h-3.5 text-amber-500" />
              <span>Fitur & Modul ({{ sortedResults.features.length }})</span>
            </div>
            <div class="divide-y divide-slate-100 border border-slate-100 rounded-xl overflow-hidden bg-white">
              <NuxtLink
                v-for="feat in sortedResults.features"
                :key="feat.id"
                :to="`/applications/${feat.application_id}`"
                @click="close"
                class="flex items-center justify-between p-3 hover:bg-amber-50/50 transition group"
              >
                <div>
                  <p
                    class="text-xs font-bold text-slate-800 group-hover:text-amber-600 transition"
                    v-html="highlight(feat.feature_name, query)"
                  ></p>
                  <p class="text-[11px] text-slate-500 mt-0.5">
                    Aplikasi: <span v-html="highlight(feat.application_name, query)"></span>
                  </p>
                </div>
                <ArrowRight class="w-4 h-4 text-slate-300 group-hover:text-amber-600 transition" />
              </NuxtLink>
            </div>
          </div>

          <!-- 4. Documents Results -->
          <div
            v-if="(activeCategory === 'ALL' || activeCategory === 'DOCUMENTS') && sortedResults.documents?.length"
            class="space-y-1.5"
          >
            <div class="px-2 text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
              <FileText class="w-3.5 h-3.5 text-purple-600" />
              <span>Dokumen ({{ sortedResults.documents.length }})</span>
            </div>
            <div class="divide-y divide-slate-100 border border-slate-100 rounded-xl overflow-hidden bg-white">
              <NuxtLink
                v-for="doc in sortedResults.documents"
                :key="doc.id"
                :to="`/applications/${doc.application_id}`"
                @click="close"
                class="flex items-center justify-between p-3 hover:bg-purple-50/50 transition group"
              >
                <div>
                  <p
                    class="text-xs font-bold text-slate-800 group-hover:text-purple-600 transition"
                    v-html="highlight(doc.document_name, query)"
                  ></p>
                  <p class="text-[11px] text-slate-500 mt-0.5">
                    Berkas: <span v-html="highlight(doc.file_name, query)"></span> • Aplikasi: {{ doc.application_name }}
                  </p>
                </div>
                <ArrowRight class="w-4 h-4 text-slate-300 group-hover:text-purple-600 transition" />
              </NuxtLink>
            </div>
          </div>

        </div>

        <!-- Footer Shortcuts -->
        <div class="p-3 px-5 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
          <div class="flex items-center gap-3">
            <span>Pencarian instan interaktif</span>
            <span><kbd class="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-[10px]">Esc</kbd> Tutup</span>
          </div>
          <span class="text-[10px] text-slate-400 font-mono">Omnibox KMS v2.0</span>
        </div>

      </div>
    </div>
  </Teleport>
</template>
