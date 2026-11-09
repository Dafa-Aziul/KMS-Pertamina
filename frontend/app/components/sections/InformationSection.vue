<script setup lang="ts">
import { Info } from 'lucide-vue-next'
import EmptyState from '~/components/ui/EmptyState.vue'

const props = defineProps<{ information: any | null }>()

const fields = computed(() => {
  const info = props.information
  if (!info) return []
  return [
    { label: 'Status', value: info.status || '-' },
    { label: 'Pertama Dikembangkan', value: formatDate(info.first_developed) },
    { label: 'Terakhir Diperbarui', value: formatDate(info.last_updated) },
    { label: 'Jumlah Pengguna', value: info.total_users || '-' },
    { label: 'Pengembang', value: info.developer || '-' },
  ]
})
</script>

<template>
  <EmptyState
    v-if="!information"
    :icon="Info"
    title="Information belum diisi"
    description="Status, tanggal pengembangan, jumlah pengguna, dan pengembang belum didokumentasikan."
  />
  <dl v-else class="grid grid-cols-1 gap-3 p-6 sm:grid-cols-2 lg:grid-cols-3">
    <div v-for="field in fields" :key="field.label" class="rounded-xl border border-blue-100 bg-blue-50/30 p-4">
      <dt class="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{{ field.label }}</dt>
      <dd class="mt-1.5 text-sm font-semibold text-slate-800">{{ field.value }}</dd>
    </div>
  </dl>
</template>

