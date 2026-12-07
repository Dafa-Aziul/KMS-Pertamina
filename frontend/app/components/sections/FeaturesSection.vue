<script setup lang="ts">
import { ref } from 'vue'
import {
  Zap,
  Workflow,
  MonitorSmartphone,
  ChevronDown,
  ExternalLink,
  Plus,
  Trash2,
  Pencil,
  Maximize2,
} from 'lucide-vue-next'
import EmptyState from '~/components/ui/EmptyState.vue'
import ImageLightbox from '~/components/ui/ImageLightbox.vue'
import { assetUrl } from '~/composables/useApi'
import { formatDate } from '~/utils/format'
import { safeExternalUrl } from '~/utils/sanitize'

const props = defineProps<{
  features: any[]
  editable?: boolean
}>()

const emit = defineEmits<{
  (e: 'delete-feature', feature: any): void
  (e: 'edit-feature', feature: any): void
  (e: 'add-flow', feature: any): void
  (e: 'delete-flow', payload: { feature: any; flow: any }): void
  (e: 'add-screen', feature: any): void
  (e: 'delete-screen', payload: { feature: any; screen: any }): void
}>()

const expandedIds = ref<string[]>([])
const isExpanded = (id: string) => expandedIds.value.includes(id)
const toggle = (id: string) => {
  if (isExpanded(id)) {
    expandedIds.value = expandedIds.value.filter((item) => item !== id)
  } else {
    expandedIds.value = [...expandedIds.value, id]
  }
}

// In-app Lightbox Preview
const lightboxImage = ref<{ url: string; title: string; subtitle?: string } | null>(null)
const openLightbox = (url: string, title: string, subtitle?: string) => {
  const fullUrl = assetUrl(url)
  if (fullUrl) {
    lightboxImage.value = { url: fullUrl, title, subtitle }
  }
}
const closeLightbox = () => {
  lightboxImage.value = null
}
</script>

<template>
  <EmptyState
    v-if="!features.length"
    :icon="Zap"
    title="Belum ada fitur"
    description="Fitur aplikasi beserta Activity Diagram dan mockup layarnya belum didokumentasikan."
  />
  <div v-else class="p-6">
    <div class="overflow-hidden rounded-xl border border-slate-200/80 bg-white">
      <div class="overflow-x-auto">
        <table class="w-full min-w-[780px] border-collapse text-left">
          <thead>
            <tr class="border-b border-slate-200/80 bg-slate-50/90 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <th scope="col" class="px-4 py-3 w-[48px]">No</th>
              <th scope="col" class="px-4 py-3 w-[34%]">Nama Fitur &amp; Deskripsi</th>
              <th scope="col" class="px-4 py-3 w-[22%]">Peran Terkait</th>
              <th scope="col" class="px-4 py-3 w-[16%]">Diagram &amp; Layar</th>
              <th scope="col" class="px-4 py-3 w-[13%]">Tgl Bangun</th>
              <th scope="col" class="px-4 py-3 w-[112px] text-right">Aksi</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 text-xs sm:text-[13px]">
            <template v-for="(feature, idx) in features" :key="feature.id">
              <tr
                class="align-top transition-colors hover:bg-blue-50/30 cursor-pointer"
                :class="[
                  isExpanded(feature.id)
                    ? 'bg-blue-50/40'
                    : idx % 2 === 1
                      ? 'bg-slate-50/40'
                      : 'bg-white',
                ]"
                @click="toggle(feature.id)"
              >
                <td class="px-4 py-3.5 font-mono text-xs text-slate-400 tabular-nums">
                  {{ idx + 1 }}
                </td>
                <td class="px-4 py-3.5">
                  <p class="font-semibold text-slate-900 leading-snug">{{ feature.feature_name }}</p>
                  <p v-if="feature.description" class="mt-1 text-xs leading-relaxed text-slate-500">
                    {{ feature.description }}
                  </p>
                </td>
                <td class="px-4 py-3.5">
                  <div v-if="feature.roles?.length" class="flex flex-wrap gap-1.5">
                    <span
                      v-for="role in feature.roles"
                      :key="role.id"
                      class="inline-flex items-center rounded-md border border-slate-200/80 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                    >
                      {{ role.role_name }}
                    </span>
                  </div>
                  <span v-else class="text-xs text-slate-400">-</span>
                </td>
                <td class="px-4 py-3.5 whitespace-nowrap">
                  <div class="flex flex-col gap-1 text-[11px] font-medium text-slate-600">
                    <span class="inline-flex items-center gap-1.5">
                      <Workflow class="h-3.5 w-3.5 text-[#0066b3]" aria-hidden="true" />
                      {{ feature.flows?.length || 0 }} flow
                    </span>
                    <span class="inline-flex items-center gap-1.5">
                      <MonitorSmartphone class="h-3.5 w-3.5 text-[#0066b3]" aria-hidden="true" />
                      {{ feature.screens?.length || 0 }} screen
                    </span>
                  </div>
                </td>
                <td class="px-4 py-3.5 whitespace-nowrap font-mono text-xs text-slate-600">
                  {{ feature.build_date ? formatDate(feature.build_date) : '-' }}
                </td>
                <td class="px-4 py-3.5 text-right whitespace-nowrap" @click.stop>
                  <div class="inline-flex items-center gap-1">
                    <button
                      v-if="editable"
                      type="button"
                      @click="emit('edit-feature', feature)"
                      class="p-1.5 rounded-lg text-slate-400 hover:text-[#0066b3] hover:bg-blue-50 transition cursor-pointer"
                      title="Edit fitur ini"
                      aria-label="Edit fitur"
                    >
                      <Pencil class="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      v-if="editable"
                      type="button"
                      @click="emit('delete-feature', feature)"
                      class="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition cursor-pointer"
                      title="Hapus fitur ini beserta alur & layarnya"
                      aria-label="Hapus fitur"
                    >
                      <Trash2 class="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      :aria-expanded="isExpanded(feature.id)"
                      @click="toggle(feature.id)"
                      class="p-1.5 rounded-lg text-slate-400 hover:text-[#0066b3] hover:bg-blue-50 transition cursor-pointer"
                      :title="isExpanded(feature.id) ? 'Sembunyikan detail alur & layar' : 'Lihat detail alur & layar'"
                      aria-label="Toggle detail fitur"
                    >
                      <ChevronDown class="h-4 w-4 transition-transform" :class="{ 'rotate-180 text-[#0066b3]': isExpanded(feature.id) }" />
                    </button>
                  </div>
                </td>
              </tr>

              <!-- Expanded Feature Details Row: Flows & Screens -->
              <tr v-if="isExpanded(feature.id)" class="bg-slate-50/70">
                <td colspan="6" class="px-5 py-5">
                  <div class="space-y-6">
                    <!-- 1. PROCESS FLOWS -->
                    <div>
                      <div class="mb-3 flex items-center justify-between">
                        <p class="flex items-center gap-1.5 text-xs font-bold text-slate-700 uppercase tracking-wider">
                          <Workflow class="h-4 w-4 text-[#0066b3]" /> Activity Diagram ({{ feature.flows?.length || 0 }})
                        </p>
                        <button
                          v-if="editable"
                          type="button"
                          @click="emit('add-flow', feature)"
                          class="inline-flex items-center gap-1 rounded-lg border border-[#0066b3]/30 bg-blue-50/80 px-2.5 py-1 text-[11px] font-bold text-[#0066b3] hover:bg-blue-100 transition cursor-pointer"
                        >
                          <Plus class="w-3 h-3" />
                          <span>Tambah Alur</span>
                        </button>
                      </div>

                      <p v-if="!feature.flows?.length" class="text-xs text-slate-400 py-1">
                        Belum ada Activity Diagram untuk fitur ini.
                      </p>

                      <div v-else class="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                        <figure
                          v-for="flow in feature.flows"
                          :key="flow.id"
                          class="overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-2xs hover:border-blue-200 transition relative group"
                        >
                          <div
                            v-if="flow.preview_url"
                            class="relative h-32 w-full bg-white cursor-pointer overflow-hidden"
                            @click="openLightbox(flow.preview_url, flow.flow_name, flow.flow_type)"
                          >
                            <img
                              :src="assetUrl(flow.preview_url)!"
                              :alt="flow.flow_name"
                              class="h-full w-full object-contain transition duration-200 group-hover:scale-105"
                              loading="lazy"
                            />
                            <div class="absolute inset-0 bg-slate-900/20 opacity-0 group-hover:opacity-100 transition flex items-center justify-center text-white">
                              <Maximize2 class="w-5 h-5 drop-shadow-sm" />
                            </div>
                          </div>

                          <figcaption class="p-3.5">
                            <div class="flex items-start justify-between gap-2">
                              <div class="min-w-0">
                                <p class="text-xs font-bold text-slate-900 truncate">{{ flow.flow_name }}</p>
                                <span class="inline-block rounded bg-blue-50 px-1.5 py-0.5 text-[9px] font-bold text-[#0066b3] mt-0.5">
                                  {{ flow.flow_type }}
                                </span>
                              </div>
                              <button
                                v-if="editable"
                                type="button"
                                @click.stop="emit('delete-flow', { feature, flow })"
                                class="p-1 rounded text-slate-300 hover:text-red-600 hover:bg-red-50 transition cursor-pointer shrink-0"
                                title="Hapus alur ini"
                              >
                                <Trash2 class="w-3.5 h-3.5" />
                              </button>
                            </div>

                            <p v-if="flow.description" class="text-[11px] text-slate-500 mt-1 line-clamp-2 leading-relaxed">
                              {{ flow.description }}
                            </p>

                            <div v-if="safeExternalUrl(flow.source_url)" class="mt-2 pt-2 border-t border-slate-100">
                              <a
                                :href="safeExternalUrl(flow.source_url)!"
                                target="_blank"
                                rel="noopener noreferrer"
                                class="inline-flex items-center gap-1 text-xs font-semibold text-[#0066b3] hover:underline"
                              >
                                Buka Sumber External <ExternalLink class="h-3.5 w-3.5" />
                              </a>
                            </div>
                          </figcaption>
                        </figure>
                      </div>
                    </div>

                    <!-- 2. SCREEN MOCKUPS -->
                    <div>
                      <div class="mb-3 flex items-center justify-between">
                        <p class="flex items-center gap-1.5 text-xs font-bold text-slate-700 uppercase tracking-wider">
                          <MonitorSmartphone class="h-4 w-4 text-[#0066b3]" /> Mockup Tampilan Layar ({{ feature.screens?.length || 0 }})
                        </p>
                        <button
                          v-if="editable"
                          type="button"
                          @click="emit('add-screen', feature)"
                          class="inline-flex items-center gap-1 rounded-lg border border-[#0066b3]/30 bg-blue-50/80 px-2.5 py-1 text-[11px] font-bold text-[#0066b3] hover:bg-blue-100 transition cursor-pointer"
                        >
                          <Plus class="w-3 h-3" />
                          <span>Tambah Mockup</span>
                        </button>
                      </div>

                      <p v-if="!feature.screens?.length" class="text-xs text-slate-400 py-1">
                        Belum ada mockup layar untuk fitur ini.
                      </p>

                      <div v-else class="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                        <figure
                          v-for="screen in feature.screens"
                          :key="screen.id"
                          class="overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-2xs hover:border-blue-200 transition relative group"
                        >
                          <div
                            v-if="screen.image_url"
                            class="relative h-32 w-full bg-white cursor-pointer overflow-hidden"
                            @click="openLightbox(screen.image_url, screen.screen_name, screen.description)"
                          >
                            <img
                              :src="assetUrl(screen.image_url)!"
                              :alt="screen.screen_name"
                              class="h-full w-full object-contain transition duration-200 group-hover:scale-105"
                              loading="lazy"
                            />
                            <div class="absolute inset-0 bg-slate-900/20 opacity-0 group-hover:opacity-100 transition flex items-center justify-center text-white">
                              <Maximize2 class="w-5 h-5 drop-shadow-sm" />
                            </div>
                          </div>

                          <figcaption class="p-3.5">
                            <div class="flex items-start justify-between gap-2">
                              <p class="text-xs font-bold text-slate-900 truncate">{{ screen.screen_name }}</p>
                              <button
                                v-if="editable"
                                type="button"
                                @click.stop="emit('delete-screen', { feature, screen })"
                                class="p-1 rounded text-slate-300 hover:text-red-600 hover:bg-red-50 transition cursor-pointer shrink-0"
                                title="Hapus mockup ini"
                              >
                                <Trash2 class="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <p v-if="screen.description" class="text-xs text-slate-500 mt-1 line-clamp-2 leading-relaxed">
                              {{ screen.description }}
                            </p>
                          </figcaption>
                        </figure>
                      </div>
                    </div>
                  </div>
                </td>
              </tr>
            </template>
          </tbody>
        </table>
      </div>
    </div>

    <!-- In-App Image Lightbox Modal -->
    <ImageLightbox :image="lightboxImage" @close="closeLightbox" />
  </div>
</template>
