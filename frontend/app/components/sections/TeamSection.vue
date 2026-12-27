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
  <div v-else class="p-6">
    <div class="overflow-hidden rounded-xl border border-slate-200/80 bg-white">
      <div class="overflow-x-auto">
        <table class="w-full min-w-[600px] border-collapse text-left">
          <thead>
            <tr class="border-b border-slate-200/80 bg-slate-50/90 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <th scope="col" class="px-4 py-3 w-[48px]">No</th>
              <th scope="col" class="px-4 py-3 w-[32%]">Nama Anggota</th>
              <th scope="col" class="px-4 py-3 w-[28%]">Peran / Jabatan</th>
              <th scope="col" class="px-4 py-3">Kontak</th>
              <th v-if="editable" scope="col" class="px-4 py-3 w-[88px] text-right">Aksi</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 text-xs sm:text-[13px]">
            <tr
              v-for="(member, idx) in team"
              :key="member.id"
              class="align-middle transition-colors hover:bg-blue-50/30"
              :class="idx % 2 === 1 ? 'bg-slate-50/40' : 'bg-white'"
            >
              <td class="px-4 py-3.5 font-mono text-xs text-slate-400 tabular-nums">
                {{ idx + 1 }}
              </td>
              <td class="px-4 py-3.5">
                <div class="flex items-center gap-3 min-w-0">
                  <span class="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-blue-100 bg-blue-50 text-xs font-bold text-[#0066b3]">
                    {{ initials(member.name) }}
                  </span>
                  <span class="font-semibold text-slate-900 truncate">{{ member.name }}</span>
                </div>
              </td>
              <td class="px-4 py-3.5">
                <span class="inline-flex items-center rounded-md border border-blue-200/80 bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-[#0066b3]">
                  {{ member.role }}
                </span>
              </td>
              <td class="px-4 py-3.5 text-xs text-slate-600">
                <span v-if="member.contact" class="inline-flex items-center gap-1.5">
                  <Mail class="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                  <span>{{ member.contact }}</span>
                </span>
                <span v-else class="text-slate-400">-</span>
              </td>
              <td v-if="editable" class="px-4 py-3.5 text-right whitespace-nowrap">
                <div class="inline-flex items-center gap-1">
                  <button
                    type="button"
                    @click.stop="emit('edit', member)"
                    class="p-1.5 rounded-lg text-slate-400 hover:text-[#0066b3] hover:bg-blue-50 transition cursor-pointer"
                    title="Edit anggota tim ini"
                    aria-label="Edit anggota tim"
                  >
                    <Pencil class="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    @click.stop="emit('delete', member)"
                    class="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition cursor-pointer"
                    title="Hapus anggota tim ini"
                    aria-label="Hapus anggota tim"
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
