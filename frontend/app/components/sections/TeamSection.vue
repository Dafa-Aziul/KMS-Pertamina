<script setup lang="ts">
import { Users2, Mail } from 'lucide-vue-next'
import EmptyState from '~/components/ui/EmptyState.vue'

defineProps<{ team: any[] }>()
</script>

<template>
  <EmptyState
    v-if="!team?.length"
    :icon="Users2"
    title="Belum ada data tim pengembang"
    description="Daftar engineer, architect, designer, dan pengembang sistem belum didokumentasikan di versi ini."
  />
  <div v-else class="grid grid-cols-1 gap-3.5 p-6 sm:grid-cols-2 lg:grid-cols-3">
    <div
      v-for="member in team"
      :key="member.id"
      class="flex flex-col justify-between rounded-xl border border-[#eaf1f6] bg-white p-4 shadow-xs transition hover:border-blue-300"
    >
      <div class="flex items-center gap-3">
        <div class="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-blue-50 font-bold text-xs text-[#0066b3]">
          {{ initials(member.name) }}
        </div>
        <div class="min-w-0">
          <p class="truncate text-xs font-bold text-slate-800">{{ member.name }}</p>
          <p class="truncate text-[11px] font-medium text-[#0066b3]">{{ member.role }}</p>
        </div>
      </div>

      <div v-if="member.contact" class="mt-3.5 border-t border-slate-100 pt-2 flex items-center gap-1.5 text-[11px] text-slate-500 truncate">
        <Mail class="h-3 w-3 shrink-0 text-slate-400" />
        <span class="truncate">{{ member.contact }}</span>
      </div>
    </div>
  </div>
</template>

