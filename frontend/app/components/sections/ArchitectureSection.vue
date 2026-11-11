<script setup lang="ts">
import { Network, Layers, Trash2 } from 'lucide-vue-next'
import EmptyState from '~/components/ui/EmptyState.vue'

defineProps<{
  architecture: any[]
  editable?: boolean
}>()

const emit = defineEmits<{
  (e: 'delete', layer: any): void
}>()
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
      class="group rounded-xl border border-blue-100 bg-white p-4 transition hover:border-blue-300 shadow-2xs"
    >
      <div class="flex items-center justify-between gap-3">
        <div class="flex items-center gap-3 min-w-0">
          <span class="grid h-7 w-7 place-items-center rounded-lg bg-[#0066b3] text-xs font-bold text-white shrink-0">
            {{ layer.layer_order }}
          </span>
          <div class="min-w-0">
            <h4 class="text-sm font-bold text-slate-800 truncate">{{ layer.layer_name }}</h4>
            <span class="rounded bg-blue-100/70 px-2 py-0.5 text-[10px] font-semibold text-[#0066b3]">
              {{ layer.layer_type }}
            </span>
          </div>
        </div>

        <!-- Delete Button (Only in Draft Mode) -->
        <button
          v-if="editable"
          type="button"
          @click="emit('delete', layer)"
          class="p-1.5 rounded-lg text-slate-300 hover:text-red-600 hover:bg-red-50 transition cursor-pointer shrink-0"
          title="Hapus layer arsitektur ini"
        >
          <Trash2 class="w-4 h-4" />
        </button>
      </div>

      <p v-if="layer.description" class="mt-3 text-xs leading-relaxed text-slate-600">
        {{ layer.description }}
      </p>
    </div>
  </div>
</template>
