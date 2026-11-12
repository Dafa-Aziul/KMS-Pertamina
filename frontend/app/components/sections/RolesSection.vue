<script setup lang="ts">
import { UserCog, Trash2 } from 'lucide-vue-next'
import EmptyState from '~/components/ui/EmptyState.vue'

// These are business roles inside the documented application, not KMS RBAC roles.
defineProps<{
  roles: any[]
  editable?: boolean
}>()

const emit = defineEmits<{
  (e: 'delete', role: any): void
}>()
</script>

<template>
  <EmptyState
    v-if="!roles.length"
    :icon="UserCog"
    title="Belum ada role aplikasi"
    description="Peran pengguna di dalam aplikasi ini (misal Admin, Operator, Auditor) belum didokumentasikan."
  />
  <div v-else class="overflow-x-auto">
    <table class="w-full text-left text-xs">
      <thead>
        <tr class="border-b border-[#eaf1f6] text-[10px] uppercase tracking-wider text-slate-500 font-bold bg-slate-50/50">
          <th class="px-6 py-3.5">Peran (Role)</th>
          <th class="px-6 py-3.5">Level Akses</th>
          <th class="px-6 py-3.5">Deskripsi</th>
          <th v-if="editable" class="px-6 py-3.5 text-right w-20">Aksi</th>
        </tr>
      </thead>
      <tbody class="divide-y divide-[#eaf1f6]">
        <tr v-for="role in roles" :key="role.id" class="hover:bg-slate-50/60 transition">
          <td class="px-6 py-3.5 font-bold text-slate-800">{{ role.role_name }}</td>
          <td class="px-6 py-3.5">
            <span v-if="role.access_level" class="rounded-md bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-[#0066b3] border border-blue-100">
              {{ role.access_level }}
            </span>
            <span v-else class="text-slate-400">-</span>
          </td>
          <td class="px-6 py-3.5 text-slate-600 leading-relaxed">{{ role.description || '-' }}</td>
          <td v-if="editable" class="px-6 py-3.5 text-right">
            <button
              type="button"
              @click.stop="emit('delete', role)"
              class="p-1.5 rounded-lg text-slate-300 hover:text-red-600 hover:bg-red-50 transition cursor-pointer"
              title="Hapus peran ini"
            >
              <Trash2 class="w-4 h-4" />
            </button>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
