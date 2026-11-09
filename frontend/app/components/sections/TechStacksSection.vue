<script setup lang="ts">
import { Cpu, Tag } from 'lucide-vue-next'
import EmptyState from '~/components/ui/EmptyState.vue'

const props = defineProps<{ techStacks: any[] }>()

const groupedTech = computed(() => {
  const groups: Record<string, any[]> = {}
  for (const item of props.techStacks || []) {
    const cat = item.category || 'General'
    if (!groups[cat]) groups[cat] = []
    groups[cat].push(item)
  }
  return groups
})
</script>

<template>
  <EmptyState
    v-if="!techStacks?.length"
    :icon="Cpu"
    title="Belum ada stack teknologi"
    description="Komponen teknologi, framework, dan database yang digunakan aplikasi belum dicatat."
  />
  <div v-else class="space-y-6 p-6">
    <div
      v-for="(items, category) in groupedTech"
      :key="category"
      class="rounded-xl border border-[#eaf1f6] bg-slate-50/50 p-4"
    >
      <h4 class="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#0066b3]">
        <Tag class="h-3.5 w-3.5" /> {{ category }}
      </h4>
      <div class="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        <div
          v-for="tech in items"
          :key="tech.id"
          class="flex items-center justify-between rounded-lg border border-slate-200/80 bg-white p-3 shadow-xs"
        >
          <div class="min-w-0 pr-2">
            <p class="truncate text-xs font-bold text-slate-800">{{ tech.technology_name }}</p>
            <p v-if="tech.value" class="truncate font-mono text-[10px] text-slate-400">{{ tech.value }}</p>
          </div>
          <span class="rounded bg-slate-100 px-2 py-0.5 text-[9px] font-semibold text-slate-600">
            Aktif
          </span>
        </div>
      </div>
    </div>
  </div>
</template>

