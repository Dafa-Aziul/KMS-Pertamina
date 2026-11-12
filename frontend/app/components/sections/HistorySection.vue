<script setup lang="ts">
import { History, Calendar, Trash2 } from 'lucide-vue-next'
import EmptyState from '~/components/ui/EmptyState.vue'
import { formatDate } from '~/utils/format'

defineProps<{
  history: any[]
  editable?: boolean
}>()

const emit = defineEmits<{
  (e: 'delete', item: any): void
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
    <div class="relative space-y-6 border-l-2 border-blue-200 pl-6 ml-3">
      <div
        v-for="item in history"
        :key="item.id"
        class="relative rounded-xl border border-[#eaf1f6] bg-white p-4 shadow-xs hover:border-blue-200 transition group"
      >
        <!-- Timeline Dot Indicator -->
        <div class="absolute -left-[31px] top-4 h-3.5 w-3.5 rounded-full border-2 border-white bg-[#0066b3] shadow-sm"></div>

        <div class="flex items-center justify-between gap-2">
          <h4 class="text-xs font-bold text-slate-800">{{ item.title }}</h4>
          <div class="flex items-center gap-3">
            <span class="flex items-center gap-1 font-mono text-[10px] text-slate-400">
              <Calendar class="h-3 w-3 text-[#0066b3]" />
              {{ formatDate(item.history_date) }}
            </span>
            <button
              v-if="editable"
              type="button"
              @click.stop="emit('delete', item)"
              class="p-1 rounded text-slate-300 hover:text-red-600 hover:bg-red-50 transition cursor-pointer"
              title="Hapus riwayat ini"
            >
              <Trash2 class="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
        <p class="mt-2 text-xs leading-relaxed text-slate-600 whitespace-pre-line">
          {{ item.description }}
        </p>
      </div>
    </div>
  </div>
</template>
