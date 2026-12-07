<script setup lang="ts">
import { computed } from 'vue'
import { FileText, Target, Users } from 'lucide-vue-next'
import EmptyState from '~/components/ui/EmptyState.vue'

const props = defineProps<{
  about: any | null
  editable?: boolean
}>()

defineEmits<{
  (e: 'edit'): void
}>()

const aboutRows = computed(() => {
  if (!props.about) return []
  return [
    {
      key: 'overview',
      label: 'Ringkasan Sistem (Overview)',
      icon: FileText,
      value: props.about.overview,
    },
    {
      key: 'objective',
      label: 'Tujuan Aplikasi (Objective)',
      icon: Target,
      value: props.about.objective,
    },
    {
      key: 'target_user',
      label: 'Target Pengguna',
      icon: Users,
      value: props.about.target_user,
    },
  ]
})
</script>

<template>
  <EmptyState
    v-if="!about"
    :icon="FileText"
    title="About belum diisi"
    description="Ringkasan, tujuan, dan target pengguna aplikasi belum didokumentasikan di versi ini."
  />
  <div v-else class="p-6">
    <div class="overflow-hidden rounded-xl border border-slate-200/80 bg-white">
      <div class="overflow-x-auto">
        <table class="w-full min-w-[600px] border-collapse text-left">
          <thead>
            <tr class="border-b border-slate-200/80 bg-slate-50/90 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <th scope="col" class="px-4 py-3 w-[26%]">Aspek Dokumentasi</th>
              <th scope="col" class="px-4 py-3">Uraian / Penjelasan</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 text-xs sm:text-[13px]">
            <tr
              v-for="(row, idx) in aboutRows"
              :key="row.key"
              class="align-top transition-colors hover:bg-blue-50/30"
              :class="idx % 2 === 1 ? 'bg-slate-50/40' : 'bg-white'"
            >
              <td class="px-4 py-4 font-semibold text-slate-800 whitespace-nowrap">
                <div class="flex items-center gap-2">
                  <component :is="row.icon" class="h-4 w-4 shrink-0 text-[#0066b3]" aria-hidden="true" />
                  <span>{{ row.label }}</span>
                </div>
              </td>
              <td class="px-4 py-4 leading-relaxed text-slate-700 whitespace-pre-line">
                <span v-if="row.value">{{ row.value }}</span>
                <span v-else class="inline-flex items-center rounded-md border border-slate-200/80 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-400">
                  Belum diisi
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>

