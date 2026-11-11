<script setup lang="ts">
import { Link2, ExternalLink, Trash2 } from 'lucide-vue-next'
import EmptyState from '~/components/ui/EmptyState.vue'

defineProps<{
  links: any[]
  editable?: boolean
}>()

const emit = defineEmits<{
  (e: 'delete', link: any): void
}>()
</script>

<template>
  <EmptyState
    v-if="!links.length"
    :icon="Link2"
    title="Belum ada link"
    description="URL produksi, staging, repository, desain, dan dokumentasi API belum ditambahkan."
  />
  <div v-else class="grid grid-cols-1 gap-3 p-6 md:grid-cols-2">
    <div
      v-for="link in links"
      :key="link.id"
      class="group relative flex flex-col justify-between gap-2 rounded-xl border border-[#eaf1f6] bg-white p-4 transition hover:border-blue-300 hover:shadow-xs"
    >
      <div class="flex items-start justify-between gap-3">
        <a
          :href="link.url"
          target="_blank"
          rel="noopener noreferrer"
          class="min-w-0 flex-1 group/title"
        >
          <div class="flex items-center gap-1.5">
            <p class="truncate text-sm font-semibold text-slate-800 group-hover/title:text-[#0066b3] transition">
              {{ link.label }}
            </p>
            <ExternalLink class="h-3.5 w-3.5 shrink-0 text-slate-300 group-hover/title:text-[#0066b3] transition" />
          </div>
          <p class="text-[11px] font-medium uppercase tracking-wider text-slate-400 mt-0.5">{{ link.link_type }}</p>
        </a>

        <!-- Delete Button (Only in Draft Mode) -->
        <button
          v-if="editable"
          type="button"
          @click.stop="emit('delete', link)"
          class="p-1.5 rounded-lg text-slate-300 hover:text-red-600 hover:bg-red-50 transition cursor-pointer shrink-0"
          title="Hapus tautan ini"
        >
          <Trash2 class="w-4 h-4" />
        </button>
      </div>

      <div class="pt-1">
        <a
          :href="link.url"
          target="_blank"
          rel="noopener noreferrer"
          class="inline-block max-w-full"
        >
          <code class="block truncate rounded-md bg-sky-50 px-2 py-1 text-[11px] text-sky-700 hover:bg-sky-100 transition">
            {{ link.url }}
          </code>
        </a>
      </div>
    </div>
  </div>
</template>
