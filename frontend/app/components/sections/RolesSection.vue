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
    <table class="w-full text-left text-sm text-slate-800 border-collapse">
      <thead>
        <tr class="border-b border-slate-200 bg-white text-sm font-semibold text-slate-900 whitespace-nowrap">
          <th class="px-6 py-3.5">Role</th>
          <th class="px-6 py-3.5">Level Akses</th>
          <th class="px-6 py-3.5">Deskripsi</th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="(role, index) in roles"
          :key="role.id"
          class="transition"
          :class="index % 2 === 0 ? 'bg-slate-50/60 hover:bg-blue-50/40' : 'bg-white hover:bg-blue-50/40'"
        >
          <td class="px-6 py-3.5 font-bold text-slate-900">{{ role.role_name }}</td>
          <td class="px-6 py-3.5">
            <span v-if="role.access_level" class="inline-flex rounded-[30px] border border-blue-200 bg-blue-50 px-3 py-0.5 text-xs font-semibold text-[#0066b3] shadow-2xs">
              {{ role.access_level }}
            </span>
            <span v-else class="text-slate-400">-</span>
          </td>
          <td class="px-6 py-3.5 text-slate-600">{{ role.description || '-' }}</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

