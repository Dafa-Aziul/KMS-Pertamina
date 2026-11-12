<script setup lang="ts">
import { Users2, Mail, Trash2 } from 'lucide-vue-next'
import EmptyState from '~/components/ui/EmptyState.vue'
import { initials } from '~/utils/format'

defineProps<{
  team: any[]
  editable?: boolean
}>()

const emit = defineEmits<{
  (e: 'delete', member: any): void
}>()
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
      class="flex flex-col justify-between rounded-xl border border-[#eaf1f6] bg-white p-4 shadow-xs transition hover:border-blue-300 relative group"
    >
      <div class="flex items-start justify-between gap-2">
        <div class="flex items-center gap-3 min-w-0">
          <div class="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-blue-50 font-bold text-xs text-[#0066b3]">
            {{ initials(member.name) }}
          </div>
          <div class="min-w-0">
            <p class="truncate text-xs font-bold text-slate-800">{{ member.name }}</p>
            <p class="truncate text-[11px] font-medium text-[#0066b3]">{{ member.role }}</p>
          </div>
        </div>

        <button
          v-if="editable"
          type="button"
          @click.stop="emit('delete', member)"
          class="p-1 rounded text-slate-300 hover:text-red-600 hover:bg-red-50 transition cursor-pointer shrink-0"
          title="Hapus anggota tim ini"
        >
          <Trash2 class="w-3.5 h-3.5" />
        </button>
      </div>

      <div v-if="member.contact" class="mt-3.5 border-t border-slate-100 pt-2 flex items-center gap-1.5 text-[11px] text-slate-500 truncate">
        <Mail class="h-3 w-3 shrink-0 text-slate-400" />
        <span class="truncate">{{ member.contact }}</span>
      </div>
    </div>
  </div>
</template>
