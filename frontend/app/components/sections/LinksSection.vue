<script setup lang="ts">
import { Link2, ExternalLink, Trash2, Pencil } from 'lucide-vue-next'
import EmptyState from '~/components/ui/EmptyState.vue'
import { safeExternalUrl } from '~/utils/sanitize'

defineProps<{
  links: any[]
  editable?: boolean
}>()

const emit = defineEmits<{
  (e: 'delete', link: any): void
  (e: 'edit', link: any): void
}>()
</script>

<template>
  <EmptyState
    v-if="!links.length"
    :icon="Link2"
    title="Belum ada link"
    description="URL produksi, staging, repository, desain, dan dokumentasi API belum ditambahkan."
  />
  <div v-else class="grid grid-cols-1 gap-4 p-6 md:grid-cols-2">
    <div
      v-for="link in links"
      :key="link.id"
      class="group relative flex flex-col justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 transition hover:border-blue-300 shadow-2xs"
    >
      <div class="flex items-start justify-between gap-3">
        <a
          :href="safeExternalUrl(link.url) || undefined"
          :target="safeExternalUrl(link.url) ? '_blank' : undefined"
          rel="noopener noreferrer"
          class="min-w-0 flex-1 group/title"
        >
          <div class="flex items-center gap-2">
            <p class="truncate text-sm font-bold text-slate-900 group-hover/title:text-[#0066b3] transition">
              {{ link.label }}
            </p>
            <ExternalLink class="h-4 w-4 shrink-0 text-slate-400 group-hover/title:text-[#0066b3] transition" />
          </div>
          <div class="mt-1">
            <span class="inline-flex rounded-[30px] border border-blue-200/80 bg-blue-50 px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wider text-[#0066b3]">
              {{ link.link_type }}
            </span>
          </div>
        </a>

        <!-- Action Buttons (Only in Editable Mode) -->
        <div v-if="editable" class="flex items-center gap-1 shrink-0">
          <button
            type="button"
            @click.stop="emit('edit', link)"
            class="p-2 rounded-xl text-slate-400 hover:text-[#0066b3] hover:bg-blue-50 transition cursor-pointer shadow-2xs"
            title="Edit tautan ini"
          >
            <Pencil class="w-4 h-4" />
          </button>
          <button
            type="button"
            @click.stop="emit('delete', link)"
            class="p-2 rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 transition cursor-pointer shadow-2xs"
            title="Hapus tautan ini"
          >
            <Trash2 class="w-4 h-4" />
          </button>
        </div>
      </div>

      <div class="pt-1">
        <a
          :href="safeExternalUrl(link.url) || undefined"
          :target="safeExternalUrl(link.url) ? '_blank' : undefined"
          rel="noopener noreferrer"
          class="inline-block max-w-full"
        >
          <code class="block truncate rounded-xl border border-slate-200/60 bg-slate-50 px-3 py-2 text-xs font-mono text-slate-700 hover:bg-blue-50/50 hover:text-[#0066b3] transition">
            {{ link.url }}
          </code>
        </a>
      </div>
    </div>
  </div>
</template>
