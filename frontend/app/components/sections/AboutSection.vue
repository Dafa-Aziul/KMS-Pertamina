<script setup lang="ts">
import { FileText, Target, Users, Pencil } from 'lucide-vue-next'
import EmptyState from '~/components/ui/EmptyState.vue'

defineProps<{
  about: any | null
  editable?: boolean
}>()

const emit = defineEmits<{
  (e: 'edit'): void
}>()
</script>

<template>
  <EmptyState
    v-if="!about"
    :icon="FileText"
    title="About belum diisi"
    description="Ringkasan, tujuan, dan target pengguna aplikasi belum didokumentasikan di versi ini."
  />
  <div v-else class="space-y-5 p-6">
    <div class="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs">
      <div class="flex items-center justify-between mb-2">
        <h3 class="text-xs font-bold uppercase tracking-wider text-slate-500">Ringkasan Sistem (Overview)</h3>
        <button
          v-if="editable"
          type="button"
          @click="emit('edit')"
          class="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-semibold text-[#0066b3] bg-blue-50 hover:bg-blue-100 border border-blue-200/60 transition cursor-pointer shadow-2xs"
          title="Sunting Ringkasan About"
        >
          <Pencil class="w-3.5 h-3.5" />
          <span>Edit</span>
        </button>
      </div>
      <p class="max-w-4xl whitespace-pre-line text-sm leading-relaxed text-slate-700">{{ about.overview }}</p>
    </div>
    <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
      <div class="rounded-2xl border border-slate-200/80 bg-slate-50/60 p-5 shadow-2xs">
        <div class="mb-2.5 flex items-center gap-2 text-sm font-bold text-slate-900">
          <Target class="h-4 w-4 text-[#0066b3]" />
          <span>Tujuan Aplikasi (Objective)</span>
        </div>
        <p class="whitespace-pre-line text-sm leading-relaxed text-slate-600">{{ about.objective }}</p>
      </div>
      <div class="rounded-2xl border border-slate-200/80 bg-slate-50/60 p-5 shadow-2xs">
        <div class="mb-2.5 flex items-center gap-2 text-sm font-bold text-slate-900">
          <Users class="h-4 w-4 text-[#0066b3]" />
          <span>Target Pengguna</span>
        </div>
        <p class="whitespace-pre-line text-sm leading-relaxed text-slate-600">{{ about.target_user }}</p>
      </div>
    </div>
  </div>
</template>

