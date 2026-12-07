<script setup lang="ts">
import { computed } from 'vue'
import { Cpu, Tag, Trash2, Pencil } from 'lucide-vue-next'
import EmptyState from '~/components/ui/EmptyState.vue'

const props = defineProps<{
  techStacks: any[]
  editable?: boolean
}>()

const emit = defineEmits<{
  (e: 'delete', tech: any): void
  (e: 'edit', tech: any): void
}>()

const sortedTechStacks = computed(() => {
  return [...(props.techStacks || [])].sort((a, b) => {
    const catA = (a.category || 'General').toLowerCase()
    const catB = (b.category || 'General').toLowerCase()
    if (catA !== catB) return catA.localeCompare(catB)
    return (a.technology_name || '').localeCompare(b.technology_name || '')
  })
})
</script>

<template>
  <EmptyState
    v-if="!techStacks?.length"
    :icon="Cpu"
    title="Belum ada stack teknologi"
    description="Komponen teknologi, framework, dan database yang digunakan aplikasi belum dicatat."
  />
  <div v-else class="p-6">
    <div class="overflow-hidden rounded-xl border border-slate-200/80 bg-white">
      <div class="overflow-x-auto">
        <table class="w-full min-w-[640px] border-collapse text-left">
          <thead>
            <tr class="border-b border-slate-200/80 bg-slate-50/90 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <th scope="col" class="px-4 py-3 w-[48px]">No</th>
              <th scope="col" class="px-4 py-3 w-[22%]">Kategori</th>
              <th scope="col" class="px-4 py-3 w-[28%]">Teknologi</th>
              <th scope="col" class="px-4 py-3">Versi / Keterangan</th>
              <th scope="col" class="px-4 py-3 w-[110px]">Status</th>
              <th v-if="editable" scope="col" class="px-4 py-3 w-[88px] text-right">Aksi</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 text-xs sm:text-[13px]">
            <tr
              v-for="(tech, idx) in sortedTechStacks"
              :key="tech.id"
              class="align-middle transition-colors hover:bg-blue-50/30"
              :class="idx % 2 === 1 ? 'bg-slate-50/40' : 'bg-white'"
            >
              <td class="px-4 py-3.5 font-mono text-xs text-slate-400 tabular-nums">
                {{ idx + 1 }}
              </td>
              <td class="px-4 py-3.5 whitespace-nowrap">
                <span class="inline-flex items-center gap-1.5 rounded-md border border-blue-200/80 bg-blue-50 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-[#0066b3]">
                  <Tag class="h-3 w-3" aria-hidden="true" />
                  {{ tech.category || 'General' }}
                </span>
              </td>
              <td class="px-4 py-3.5 font-semibold text-slate-900">
                {{ tech.technology_name }}
              </td>
              <td class="px-4 py-3.5 font-mono text-xs text-slate-600">
                {{ tech.value || '-' }}
              </td>
              <td class="px-4 py-3.5 whitespace-nowrap">
                <span class="inline-flex items-center rounded-md border border-emerald-200/80 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                  Aktif
                </span>
              </td>
              <td v-if="editable" class="px-4 py-3.5 text-right whitespace-nowrap">
                <div class="inline-flex items-center gap-1">
                  <button
                    type="button"
                    @click.stop="emit('edit', tech)"
                    class="p-1.5 rounded-lg text-slate-400 hover:text-[#0066b3] hover:bg-blue-50 transition cursor-pointer"
                    title="Edit stack ini"
                    aria-label="Edit stack"
                  >
                    <Pencil class="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    @click.stop="emit('delete', tech)"
                    class="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition cursor-pointer"
                    title="Hapus stack ini"
                    aria-label="Hapus stack"
                  >
                    <Trash2 class="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>
