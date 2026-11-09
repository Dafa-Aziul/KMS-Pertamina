<script setup lang="ts">
import { Network, Layers } from 'lucide-vue-next'
import EmptyState from '~/components/ui/EmptyState.vue'

defineProps<{ architecture: any[] }>()
</script>

<template>
  <EmptyState
    v-if="!architecture?.length"
    :icon="Network"
    title="Belum ada layer arsitektur"
    description="Layer arsitektur sistem (Frontend, Backend, Database, Cloud) belum didokumentasikan di versi ini."
  />
  <div v-else class="space-y-4 p-6">
    <div
      v-for="layer in architecture"
      :key="layer.id"
      class="rounded-xl border border-blue-100 bg-white p-4 transition hover:border-blue-300"
    >
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-3">
          <span class="grid h-7 w-7 place-items-center rounded-lg bg-[#0066b3] text-xs font-bold text-white">
            {{ layer.layer_order }}
          </span>
          <div>
            <h4 class="text-sm font-bold text-slate-800">{{ layer.layer_name }}</h4>
            <span class="rounded bg-blue-100/70 px-2 py-0.5 text-[10px] font-semibold text-[#0066b3]">
              {{ layer.layer_type }}
            </span>
          </div>
        </div>
      </div>
      <p v-if="layer.description" class="mt-3 text-xs leading-relaxed text-slate-600">
        {{ layer.description }}
      </p>
    </div>
  </div>
</template>

