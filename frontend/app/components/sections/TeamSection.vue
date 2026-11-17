<script setup lang="ts">
import { Users2, Mail, Trash2, Pencil } from 'lucide-vue-next'
import EmptyState from '~/components/ui/EmptyState.vue'
import { initials } from '~/utils/format'

defineProps<{
  team: any[]
  editable?: boolean
}>()

const emit = defineEmits<{
  (e: 'delete', member: any): void
  (e: 'edit', member: any): void
}>()
</script>

<template>
  <EmptyState
    v-if="!team?.length"
    :icon="Users2"
    title="Belum ada data tim pengembang"
    description="Daftar engineer, architect, designer, dan pengembang sistem belum didokumentasikan di versi ini."
  />
  <div v-else class="grid grid-cols-1 gap-4 p-6 sm:grid-cols-2 lg:grid-cols-3">
    <div
      v-for="member in team"
      :key="member.id"
      class="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs transition hover:border-blue-300 relative group"
    >
      <div class="flex items-start justify-between gap-2">
        <div class="flex items-center gap-3.5 min-w-0">
          <div class="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-blue-50 font-bold text-sm text-[#0066b3] border border-blue-100 shadow-2xs">
            {{ initials(member.name) }}
          </div>
          <div class="min-w-0">
            <p class="truncate text-sm font-bold text-slate-900">{{ member.name }}</p>
            <p class="truncate text-xs font-semibold text-[#0066b3] mt-0.5">{{ member.role }}</p>
          </div>
        </div>

        <div v-if="editable" class="flex items-center gap-1 shrink-0">
          <button
            type="button"
            @click.stop="emit('edit', member)"
            class="p-1 rounded text-slate-400 hover:text-[#0066b3] hover:bg-blue-50 transition cursor-pointer"
            title="Sunting anggota tim ini"
          >
            <Pencil class="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            @click.stop="emit('delete', member)"
            class="p-1 rounded text-slate-300 hover:text-red-600 hover:bg-red-50 transition cursor-pointer"
            title="Hapus anggota tim ini"
          >
            <Trash2 class="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div v-if="member.contact" class="mt-4 border-t border-slate-100 pt-2.5 flex items-center gap-2 text-xs text-slate-500 truncate">
        <Mail class="h-3.5 w-3.5 shrink-0 text-slate-400" />
        <span class="truncate">{{ member.contact }}</span>
      </div>
    </div>
  </div>
</template>
