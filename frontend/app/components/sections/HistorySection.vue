<script setup lang="ts">
import { History, Calendar, Trash2, Pencil } from 'lucide-vue-next'
import EmptyState from '~/components/ui/EmptyState.vue'
import { formatDate } from '~/utils/format'

defineProps<{
  history: any[]
  editable?: boolean
}>()

const emit = defineEmits<{
  (e: 'delete', item: any): void
  (e: 'edit', item: any): void
}>()
</script>

<template>
  <EmptyState
    v-if="!history?.length"
    :icon="History"
    title="Belum ada riwayat pengembangan"
    description="Catatan rilis fitur, pembaruan versi, atau milestone penting sistem belum dicatat."
  />
  <div v-else class="p-6">
    <div class="overflow-hidden rounded-xl border border-slate-200/80 bg-white">
      <div class="overflow-x-auto">
        <table class="w-full min-w-[640px] border-collapse text-left">
          <thead>
            <tr class="border-b border-slate-200/80 bg-slate-50/90 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <th scope="col" class="px-4 py-3 w-[48px]">No</th>
              <th scope="col" class="px-4 py-3 w-[17%]">Tanggal</th>
              <th scope="col" class="px-4 py-3 w-[25%]">Judul / Milestone</th>
              <th scope="col" class="px-4 py-3">Deskripsi Perubahan</th>
              <th v-if="editable" scope="col" class="px-4 py-3 w-[88px] text-right">Aksi</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 text-xs sm:text-[13px]">
            <tr
              v-for="(item, idx) in history"
              :key="item.id"
              class="align-top transition-colors hover:bg-blue-50/30"
              :class="idx % 2 === 1 ? 'bg-slate-50/40' : 'bg-white'"
            >
              <td class="px-4 py-3.5 font-mono text-xs text-slate-400 tabular-nums">
                {{ idx + 1 }}
              </td>
              <td class="px-4 py-3.5 whitespace-nowrap">
                <span class="inline-flex items-center gap-1.5 font-mono text-xs text-slate-600">
                  <Calendar class="h-3.5 w-3.5 text-[#0066b3]" aria-hidden="true" />
                  {{ formatDate(item.history_date) }}
                </span>
              </td>
              <td class="px-4 py-3.5 font-semibold text-slate-900 leading-snug">
                {{ item.title }}
              </td>
              <td class="px-4 py-3.5 text-xs leading-relaxed text-slate-600 whitespace-pre-line">
                {{ item.description || '-' }}
              </td>
              <td v-if="editable" class="px-4 py-3.5 text-right whitespace-nowrap">
                <div class="inline-flex items-center gap-1">
                  <button
                    type="button"
                    @click.stop="emit('edit', item)"
                    class="p-1.5 rounded-lg text-slate-400 hover:text-[#0066b3] hover:bg-blue-50 transition cursor-pointer"
                    title="Edit riwayat ini"
                    aria-label="Edit riwayat"
                  >
                    <Pencil class="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    @click.stop="emit('delete', item)"
                    class="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition cursor-pointer"
                    title="Hapus riwayat ini"
                    aria-label="Hapus riwayat"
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
