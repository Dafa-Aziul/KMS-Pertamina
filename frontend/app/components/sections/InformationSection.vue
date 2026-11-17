<script setup lang="ts">
import { Info, Pencil } from 'lucide-vue-next'
import EmptyState from '~/components/ui/EmptyState.vue'

const props = defineProps<{
  information: any | null
  editable?: boolean
}>()

const emit = defineEmits<{
  (e: 'edit'): void
}>()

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
  <div v-else class="space-y-4 p-6">
    <div v-if="editable" class="flex justify-end">
      <button
        type="button"
        @click="emit('edit')"
        class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold text-[#0066b3] bg-blue-50 hover:bg-blue-100 border border-blue-200/60 transition cursor-pointer shadow-2xs"
        title="Sunting Informasi Umum"
      >
        <Pencil class="w-3.5 h-3.5" />
        <span>Edit Informasi</span>
      </button>
    </div>
    <dl class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <div v-for="field in fields" :key="field.label" class="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs hover:border-blue-300 transition">
        <dt class="text-xs font-semibold uppercase tracking-wider text-slate-500">{{ field.label }}</dt>
        <dd class="mt-2 text-base font-bold text-slate-900">{{ field.value }}</dd>
      </div>
    </dl>
  </div>
</template>

