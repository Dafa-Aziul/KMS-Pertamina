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
  X,
  Maximize2,
} from 'lucide-vue-next'
import EmptyState from '~/components/ui/EmptyState.vue'
import { assetUrl } from '~/composables/useApi'
import { formatDate } from '~/utils/format'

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
  <div v-else class="space-y-3.5 p-6">
    <div
      v-for="feature in features"
      :key="feature.id"
      class="overflow-hidden rounded-2xl border border-slate-200/80 bg-white transition shadow-2xs"
    >
      <!-- Feature Header Bar -->
      <div class="flex items-center justify-between p-4 sm:p-5 hover:bg-slate-50/60 transition">
        <button
          type="button"
          class="flex flex-1 items-start gap-3.5 text-left cursor-pointer min-w-0"
          :aria-expanded="isExpanded(feature.id)"
          @click="toggle(feature.id)"
        >
          <div class="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-blue-50 text-[#0066b3] border border-blue-100 shadow-2xs">
            <Zap class="h-4 w-4" />
          </div>
          <div class="min-w-0 flex-1">
            <p class="text-sm font-bold text-slate-900">{{ feature.feature_name }}</p>
            <p class="mt-0.5 text-xs leading-relaxed text-slate-500">{{ feature.description }}</p>
            <div class="mt-2.5 flex flex-wrap items-center gap-1.5">
              <span
                v-for="role in feature.roles || []"
                :key="role.id"
                class="rounded-[30px] border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-semibold text-slate-600"
              >
                {{ role.role_name }}
              </span>
              <span class="text-xs text-slate-400 font-medium">
                {{ feature.flows?.length || 0 }} flow · {{ feature.screens?.length || 0 }} screen
                <template v-if="feature.build_date"> · dibangun {{ formatDate(feature.build_date) }}</template>
              </span>
            </div>
          </div>
        </button>

        <div class="flex items-center gap-1.5 shrink-0 ml-3">
          <button
            v-if="editable"
            type="button"
            @click.stop="emit('edit-feature', feature)"
            class="p-1.5 rounded-lg text-slate-400 hover:text-[#0066b3] hover:bg-blue-50 transition cursor-pointer"
            title="Edit fitur ini"
          >
            <Pencil class="w-4 h-4" />
          </button>
          <button
            v-if="editable"
            type="button"
            @click.stop="emit('delete-feature', feature)"
            class="p-1.5 rounded-lg text-slate-300 hover:text-red-600 hover:bg-red-50 transition cursor-pointer"
            title="Hapus fitur ini beserta alur & layarnya"
          >
            <Trash2 class="w-4 h-4" />
          </button>
          <button
            type="button"
            @click="toggle(feature.id)"
            class="p-1.5 text-slate-400 hover:text-slate-600 cursor-pointer"
          >
            <ChevronDown class="h-4 w-4 transition" :class="{ 'rotate-180': isExpanded(feature.id) }" />
          </button>
        </div>
      </div>

      <!-- Expanded Feature Details: Flows & Screens -->
      <div v-if="isExpanded(feature.id)" class="space-y-6 border-t border-slate-200/80 bg-slate-50/40 p-5">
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

          <p v-if="!feature.flows?.length" class="text-xs text-slate-400 py-2">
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

                <div v-if="flow.source_url" class="mt-2 pt-2 border-t border-slate-100">
                  <a
                    :href="flow.source_url"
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

          <p v-if="!feature.screens?.length" class="text-xs text-slate-400 py-2">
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
    </div>

    <!-- In-App Image Lightbox Modal -->
    <Teleport to="body">
      <Transition name="kms-modal">
        <div
          v-if="lightboxImage"
          class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4"
          @click.self="closeLightbox"
        >
          <div class="kms-modal-panel relative max-h-[92vh] max-w-4xl w-full rounded-2xl bg-white overflow-hidden shadow-2xl flex flex-col">
          <!-- Lightbox Header -->
          <div class="flex items-center justify-between px-5 py-3.5 border-b border-slate-100 bg-white">
            <div class="min-w-0 pr-4">
              <h3 class="text-sm font-bold text-slate-900 truncate">{{ lightboxImage.title }}</h3>
              <p v-if="lightboxImage.subtitle" class="text-xs text-slate-400 truncate">{{ lightboxImage.subtitle }}</p>
            </div>
            <button
              type="button"
              @click="closeLightbox"
              class="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
              title="Tutup pratinjau"
            >
              <X class="w-5 h-5" />
            </button>
          </div>

          <!-- Lightbox Image View -->
          <div class="p-4 bg-slate-900 flex items-center justify-center max-h-[75vh] overflow-auto">
            <img
              :src="lightboxImage.url"
              :alt="lightboxImage.title"
              class="max-h-[70vh] max-w-full object-contain rounded-lg shadow-lg bg-white p-3"
            />
          </div>

          <!-- Lightbox Footer -->
          <div class="px-5 py-2.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>Klik luar atau tombol silang untuk menutup</span>
            <a
              :href="lightboxImage.url"
              target="_blank"
              rel="noopener noreferrer"
              class="inline-flex items-center gap-1 text-[#0066b3] font-semibold hover:underline"
            >
              Buka Ukuran Asli <ExternalLink class="w-3.5 h-3.5" />
            </a>
          </div>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>
