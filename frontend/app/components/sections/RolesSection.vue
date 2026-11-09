<script setup lang="ts">
import { UserCog } from 'lucide-vue-next'
import EmptyState from '~/components/ui/EmptyState.vue'

// These are business roles inside the documented application, not KMS RBAC roles.
defineProps<{ roles: any[] }>()
</script>

<template>
  <EmptyState
    v-if="!roles.length"
    :icon="UserCog"
    title="Belum ada role aplikasi"
    description="Peran pengguna di dalam aplikasi ini (misal Admin, Operator, Auditor) belum didokumentasikan."
  />
  <div v-else class="overflow-x-auto">
    <table class="w-full text-left text-sm">
      <thead>
        <tr class="border-b border-[#eaf1f6] text-[11px] uppercase tracking-wider text-slate-500">
          <th class="px-6 py-3 font-semibold">Role</th>
          <th class="px-6 py-3 font-semibold">Level Akses</th>
          <th class="px-6 py-3 font-semibold">Deskripsi</th>
        </tr>
      </thead>
      <tbody class="divide-y divide-[#eaf1f6]">
        <tr v-for="role in roles" :key="role.id" class="hover:bg-slate-50/60">
          <td class="px-6 py-3 font-semibold text-slate-800">{{ role.role_name }}</td>
          <td class="px-6 py-3">
            <span v-if="role.access_level" class="rounded-md bg-blue-50 px-2 py-1 text-[11px] font-semibold text-[#0066b3]">
              {{ role.access_level }}
            </span>
            <span v-else class="text-slate-400">-</span>
          </td>
          <td class="px-6 py-3 text-slate-600">{{ role.description || '-' }}</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

