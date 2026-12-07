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
  <div v-else class="p-6">
    <div class="overflow-hidden rounded-xl border border-slate-200/80 bg-white">
      <div class="overflow-x-auto">
        <table class="w-full min-w-[680px] border-collapse text-left">
          <thead>
            <tr class="border-b border-slate-200/80 bg-slate-50/90 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <th scope="col" class="px-4 py-3 w-[52px]">No</th>
              <th scope="col" class="px-4 py-3 w-[24%]">Label Tautan</th>
              <th scope="col" class="px-4 py-3 w-[16%]">Kategori</th>
              <th scope="col" class="px-4 py-3">URL / Alamat</th>
              <th scope="col" class="px-4 py-3 w-[112px] text-right">Aksi</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 text-xs sm:text-[13px]">
            <tr
              v-for="(link, idx) in links"
              :key="link.id"
              class="align-middle transition-colors hover:bg-blue-50/30"
              :class="idx % 2 === 1 ? 'bg-slate-50/40' : 'bg-white'"
            >
              <td class="px-4 py-3.5 font-mono text-xs text-slate-400 tabular-nums">
                {{ idx + 1 }}
              </td>
              <td class="px-4 py-3.5 font-semibold text-slate-900">
                <a
                  :href="safeExternalUrl(link.url) || undefined"
                  :target="safeExternalUrl(link.url) ? '_blank' : undefined"
                  rel="noopener noreferrer"
                  class="hover:text-[#0066b3] transition"
                >
                  {{ link.label }}
                </a>
              </td>
              <td class="px-4 py-3.5 whitespace-nowrap">
                <span class="inline-flex items-center rounded-md border border-blue-200/80 bg-blue-50 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-[#0066b3]">
                  {{ link.link_type }}
                </span>
              </td>
              <td class="px-4 py-3.5 max-w-md">
                <a
                  :href="safeExternalUrl(link.url) || undefined"
                  :target="safeExternalUrl(link.url) ? '_blank' : undefined"
                  rel="noopener noreferrer"
                  class="inline-flex items-center gap-1.5 max-w-full font-mono text-xs text-slate-600 hover:text-[#0066b3] transition"
                  :title="link.url"
                >
                  <span class="truncate">{{ link.url }}</span>
                </a>
              </td>
              <td class="px-4 py-3.5 text-right whitespace-nowrap">
                <div class="inline-flex items-center gap-1">
                  <a
                    v-if="safeExternalUrl(link.url)"
                    :href="safeExternalUrl(link.url) || undefined"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="p-1.5 rounded-lg text-slate-400 hover:text-[#0066b3] hover:bg-blue-50 transition"
                    title="Buka tautan di tab baru"
                    aria-label="Buka tautan di tab baru"
                  >
                    <ExternalLink class="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                  <button
                    v-if="editable"
                    type="button"
                    @click.stop="emit('edit', link)"
                    class="p-1.5 rounded-lg text-slate-400 hover:text-[#0066b3] hover:bg-blue-50 transition cursor-pointer"
                    title="Edit tautan ini"
                    aria-label="Edit tautan"
                  >
                    <Pencil class="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button
                    v-if="editable"
                    type="button"
                    @click.stop="emit('delete', link)"
                    class="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition cursor-pointer"
                    title="Hapus tautan ini"
                    aria-label="Hapus tautan"
                  >
                    <Trash2 class="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>
