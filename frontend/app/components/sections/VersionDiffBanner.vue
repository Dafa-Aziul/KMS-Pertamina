<script setup lang="ts">
import { GitCompareArrows, X, Loader2, ArrowRight } from 'lucide-vue-next'

const props = defineProps<{
  diff: any | null
  activeTab: string
  loading: boolean
  tabs: Array<{ id: string; label: string }>
}>()

const emit = defineEmits<{
  (e: 'select-tab', tabId: string): void
  (e: 'clear'): void
}>()

const isObjectSection = computed(() => props.activeTab === 'about' || props.activeTab === 'information')

const activeSectionSummary = computed(() => {
  return props.diff?.summary?.by_section?.[props.activeTab] || { added: 0, modified: 0, removed: 0, unchanged: 0 }
})

const hasActiveChanges = computed(() => {
  const s = activeSectionSummary.value
  return (s.added || 0) + (s.modified || 0) + (s.removed || 0) > 0
})

const activeObjectFields = computed(() => {
  if (!isObjectSection.value || !props.diff?.sections) return []
  return props.diff.sections[props.activeTab]?.changed_fields || []
})

const activeListItems = computed(() => {
  if (isObjectSection.value || !props.diff?.sections) return []
  const sec = props.diff.sections
  if (props.activeTab === 'roles') {
    return [
      ...(sec.roles?.items || []),
      ...(sec.role_use_cases?.items || []).map((i: any) => ({ ...i, label: `Use Case: ${i.label}` })),
    ]
  }
  if (props.activeTab === 'architecture') {
    return [
      ...(sec.architecture?.items || []),
      ...(sec.architecture_diagrams?.items || []).map((i: any) => ({ ...i, label: `Diagram: ${i.label}` })),
    ]
  }
  return sec[props.activeTab]?.items || []
})

const changedTabPills = computed(() => {
  const changedIds: string[] = props.diff?.summary?.changed_sections || []
  return props.tabs.filter((t) => changedIds.includes(t.id))
})

const truncate = (val: string | null | undefined, max = 140) => {
  if (!val) return '(kosong)'
  return val.length > max ? `${val.slice(0, max)}…` : val
}
</script>

<template>
  <div class="mx-6 mt-5 rounded-2xl border border-blue-200/80 bg-blue-50/40 overflow-hidden">
    <!-- Top Summary Strip -->
    <div class="flex flex-wrap items-center justify-between gap-2.5 px-4 py-3 bg-white/80 border-b border-blue-100">
      <div class="flex flex-wrap items-center gap-2 text-xs">
        <GitCompareArrows class="w-4 h-4 text-[#0066b3] shrink-0" />
        <template v-if="loading">
          <Loader2 class="w-3.5 h-3.5 animate-spin text-[#0066b3]" />
          <span class="font-semibold text-slate-600">Menghitung perbedaan antar versi...</span>
        </template>
        <template v-else-if="diff">
          <span class="font-bold text-slate-800">
            Perbandingan:
            <span class="font-mono text-slate-600">v{{ diff.base_version?.version_number }}</span>
            <ArrowRight class="inline w-3.5 h-3.5 mx-1 text-slate-400" />
            <span class="font-mono text-[#0066b3]">v{{ diff.target_version?.version_number }}</span>
          </span>
          <span class="inline-flex items-center rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
            +{{ diff.summary?.total_added || 0 }} Baru
          </span>
          <span class="inline-flex items-center rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[11px] font-bold text-amber-700">
            ~{{ diff.summary?.total_modified || 0 }} Diubah
          </span>
          <span class="inline-flex items-center rounded-full bg-red-50 border border-red-200 px-2 py-0.5 text-[11px] font-bold text-red-700">
            -{{ diff.summary?.total_removed || 0 }} Dihapus
          </span>
        </template>
      </div>

      <button
        type="button"
        @click="emit('clear')"
        class="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition cursor-pointer"
        title="Matikan mode perbandingan versi"
      >
        <X class="w-3.5 h-3.5" />
        <span>Tutup</span>
      </button>
    </div>

    <!-- Quick Jump Pills for Changed Sections -->
    <div
      v-if="!loading && diff && changedTabPills.length > 0"
      class="flex flex-wrap items-center gap-1.5 px-4 py-2 bg-slate-50/70 border-b border-slate-100 text-[11px]"
    >
      <span class="font-semibold text-slate-500 mr-1">Seksi berubah:</span>
      <button
        v-for="tab in changedTabPills"
        :key="tab.id"
        type="button"
        @click="emit('select-tab', tab.id)"
        class="px-2 py-0.5 rounded-lg font-semibold transition cursor-pointer border"
        :class="activeTab === tab.id
          ? 'bg-[#0066b3] text-white border-[#0066b3]'
          : 'bg-white text-slate-700 border-slate-200 hover:border-[#0066b3] hover:text-[#0066b3]'"
      >
        {{ tab.label }}
      </button>
    </div>

    <!-- Active Section Diff Details -->
    <div v-if="!loading && diff" class="px-4 py-3">
      <p v-if="!hasActiveChanges" class="text-xs text-slate-500">
        Tidak ada perubahan pada seksi ini dibanding <span class="font-mono font-semibold">v{{ diff.base_version?.version_number }}</span>.
      </p>

      <!-- Object Section Diff (About / Information) -->
      <div v-else-if="isObjectSection" class="space-y-2">
        <div
          v-for="f in activeObjectFields"
          :key="f.field"
          class="rounded-xl border px-3.5 py-2.5 text-xs bg-white"
          :class="!f.before ? 'border-emerald-200 bg-emerald-50/40' : (!f.after ? 'border-red-200 bg-red-50/40' : 'border-amber-200 bg-amber-50/40')"
        >
          <div class="flex items-center gap-2 mb-1">
            <span
              class="rounded px-1.5 py-0.5 text-[10px] font-bold uppercase"
              :class="!f.before ? 'bg-emerald-100 text-emerald-700' : (!f.after ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-800')"
            >
              {{ !f.before ? 'Baru' : (!f.after ? 'Dihapus' : 'Diubah') }}
            </span>
            <span class="font-bold text-slate-800">{{ f.label }}</span>
          </div>
          <div class="flex flex-wrap items-center gap-1.5 text-slate-700">
            <span v-if="f.before" class="line-through text-red-600/90 bg-red-50 px-1.5 py-0.5 rounded">
              {{ truncate(f.before) }}
            </span>
            <ArrowRight v-if="f.before && f.after" class="w-3 h-3 text-slate-400 shrink-0" />
            <span v-if="f.after" class="font-semibold text-emerald-800 bg-emerald-50 px-1.5 py-0.5 rounded">
              {{ truncate(f.after) }}
            </span>
          </div>
        </div>
      </div>

      <!-- List Section Diff (Links, Roles, Features, Arch, Tech, History, Team, Docs) -->
      <div v-else class="space-y-2">
        <div
          v-for="item in activeListItems"
          :key="`${item.status}-${item.key}`"
          class="rounded-xl border px-3.5 py-2.5 text-xs"
          :class="{
            'border-emerald-200 bg-emerald-50/50': item.status === 'ADDED',
            'border-amber-200 bg-amber-50/50': item.status === 'MODIFIED',
            'border-red-200 bg-red-50/50': item.status === 'REMOVED',
          }"
        >
          <div class="flex items-center gap-2">
            <span
              class="rounded px-1.5 py-0.5 text-[10px] font-bold uppercase shrink-0"
              :class="{
                'bg-emerald-100 text-emerald-700': item.status === 'ADDED',
                'bg-amber-100 text-amber-800': item.status === 'MODIFIED',
                'bg-red-100 text-red-700': item.status === 'REMOVED',
              }"
            >
              {{ item.status === 'ADDED' ? 'Baru' : (item.status === 'MODIFIED' ? 'Diubah' : 'Dihapus') }}
            </span>
            <span
              class="font-bold text-slate-800"
              :class="{ 'line-through text-red-700/80': item.status === 'REMOVED' }"
            >
              {{ item.label }}
            </span>
          </div>

          <div v-if="item.changed_fields?.length" class="mt-2 space-y-1 pl-2 border-l-2 border-amber-300">
            <div v-for="cf in item.changed_fields" :key="cf.field" class="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span class="font-semibold text-slate-600">{{ cf.label }}:</span>
              <span class="line-through text-red-600/90">{{ truncate(cf.before, 90) }}</span>
              <ArrowRight class="w-3 h-3 text-slate-400 shrink-0" />
              <span class="font-semibold text-emerald-800">{{ truncate(cf.after, 90) }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
