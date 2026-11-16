<script setup lang="ts">
import { Network, Layers, Trash2, Pencil } from 'lucide-vue-next'
import EmptyState from '~/components/ui/EmptyState.vue'

defineProps<{
  architecture: any[]
  editable?: boolean
}>()

const emit = defineEmits<{
  (e: 'delete', layer: any): void
  (e: 'edit', layer: any): void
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
      class="group rounded-2xl border border-slate-200/80 bg-white p-5 transition hover:border-blue-300 shadow-2xs"
    >
      <div class="flex items-center justify-between gap-3">
        <div class="flex items-center gap-3.5 min-w-0">
          <span class="grid h-8 w-8 place-items-center rounded-xl bg-[#0066b3] text-sm font-bold text-white shrink-0 shadow-2xs">
            {{ layer.layer_order }}
          </span>
          <div class="min-w-0">
            <h4 class="text-sm font-bold text-slate-900 truncate">{{ layer.layer_name }}</h4>
            <div class="mt-1">
              <span class="inline-flex rounded-[30px] border border-blue-200/80 bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-[#0066b3]">
                {{ layer.layer_type }}
              </span>
            </div>
          </div>
        </div>

        <!-- Action Buttons (Only in Editable Mode) -->
        <div v-if="editable" class="flex items-center gap-1 shrink-0">
          <button
            type="button"
            @click="emit('edit', layer)"
            class="p-2 rounded-xl text-slate-400 hover:text-[#0066b3] hover:bg-blue-50 transition cursor-pointer shrink-0 shadow-2xs"
            title="Sunting layer arsitektur ini"
          >
            <Pencil class="w-4 h-4" />
          </button>
          <button
            type="button"
            @click="emit('delete', layer)"
            class="p-2 rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 transition cursor-pointer shrink-0 shadow-2xs"
            title="Hapus layer arsitektur ini"
          >
            <Trash2 class="w-4 h-4" />
          </button>
        </div>
      </div>

      <p v-if="layer.description" class="mt-3 text-sm leading-relaxed text-slate-600">
        {{ layer.description }}
      </p>
    </div>
  </div>
</template>
