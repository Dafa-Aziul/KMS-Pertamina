<script setup lang="ts">
import { Link2, ExternalLink } from 'lucide-vue-next'
import EmptyState from '~/components/ui/EmptyState.vue'

defineProps<{ links: any[] }>()
</script>

<template>
  <EmptyState
    v-if="!links.length"
    :icon="Link2"
    title="Belum ada link"
    description="URL produksi, staging, repository, desain, dan dokumentasi API belum ditambahkan."
  />
  <div v-else class="grid grid-cols-1 gap-3 p-6 md:grid-cols-2">
    <a
      v-for="link in links"
      :key="link.id"
      :href="link.url"
      target="_blank"
      rel="noopener noreferrer"
      class="group flex flex-col gap-2 rounded-xl border border-[#eaf1f6] p-4 transition hover:border-blue-300 hover:shadow-sm"
    >
      <div class="flex items-start justify-between gap-3">
        <div class="min-w-0">
          <p class="truncate text-sm font-semibold text-slate-800 group-hover:text-[#0066b3]">{{ link.label }}</p>
          <p class="text-[11px] font-medium uppercase tracking-wider text-slate-400">{{ link.link_type }}</p>
        </div>
        <ExternalLink class="h-4 w-4 shrink-0 text-slate-300 group-hover:text-[#0066b3]" />
      </div>
      <code class="truncate rounded-md bg-sky-50 px-2 py-1 text-[11px] text-sky-700">{{ link.url }}</code>
    </a>
  </div>
</template>

