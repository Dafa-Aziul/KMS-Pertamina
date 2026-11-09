<script setup lang="ts">
import { FileText, Target, Users } from 'lucide-vue-next'
import EmptyState from '~/components/ui/EmptyState.vue'

defineProps<{ about: any | null }>()
</script>

<template>
  <EmptyState
    v-if="!about"
    :icon="FileText"
    title="About belum diisi"
    description="Ringkasan, tujuan, dan target pengguna aplikasi belum didokumentasikan di versi ini."
  />
  <div v-else class="space-y-6 p-6">
    <div>
      <h3 class="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">Overview</h3>
      <p class="max-w-3xl whitespace-pre-line text-sm leading-relaxed text-slate-700">{{ about.overview }}</p>
    </div>
    <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
      <div class="rounded-xl border border-[#eaf1f6] bg-slate-50/60 p-4">
        <div class="mb-2 flex items-center gap-2 text-xs font-bold text-slate-800">
          <Target class="h-4 w-4 text-[#0066b3]" /> Tujuan
        </div>
        <p class="whitespace-pre-line text-sm leading-relaxed text-slate-600">{{ about.objective }}</p>
      </div>
      <div class="rounded-xl border border-[#eaf1f6] bg-slate-50/60 p-4">
        <div class="mb-2 flex items-center gap-2 text-xs font-bold text-slate-800">
          <Users class="h-4 w-4 text-[#0066b3]" /> Target Pengguna
        </div>
        <p class="whitespace-pre-line text-sm leading-relaxed text-slate-600">{{ about.target_user }}</p>
      </div>
    </div>
  </div>
</template>

