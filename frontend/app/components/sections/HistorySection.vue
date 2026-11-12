<script setup lang="ts">
import { History, Calendar } from 'lucide-vue-next'
import EmptyState from '~/components/ui/EmptyState.vue'

defineProps<{ history: any[] }>()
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
        class="relative rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs"
      >
        <!-- Timeline Dot Indicator -->
        <div class="absolute -left-[33px] top-5 h-4 w-4 rounded-full border-2 border-white bg-[#0066b3] shadow-2xs"></div>

        <div class="flex items-center justify-between gap-3">
          <h4 class="text-sm font-bold text-slate-900">{{ item.title }}</h4>
          <span class="flex items-center gap-1.5 font-mono text-xs text-slate-500">
            <Calendar class="h-3.5 w-3.5 text-[#0066b3]" />
            {{ formatDate(item.history_date) }}
          </span>
        </div>
        <p class="mt-2.5 text-sm leading-relaxed text-slate-600 whitespace-pre-line">
          {{ item.description }}
        </p>
      </div>
    </div>
  </div>
</template>

