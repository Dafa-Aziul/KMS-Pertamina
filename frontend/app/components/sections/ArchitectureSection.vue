<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  Network,
  Trash2,
  Pencil,
  FileText,
  ExternalLink,
  Maximize2,
  X,
  Loader2,
  Image as ImageIcon,
  Plus,
  Database,
  Layers,
} from 'lucide-vue-next'
import EmptyState from '~/components/ui/EmptyState.vue'
import { assetUrl } from '~/composables/useApi'
import { formatFileSize } from '~/utils/format'

const props = defineProps<{
  architecture: any[]
  diagrams?: any[]
  uploading?: boolean
  editable?: boolean
}>()

const emit = defineEmits<{
  (e: 'add-layer'): void
  (e: 'delete', layer: any): void
  (e: 'edit', layer: any): void
  (e: 'upload-diagrams', payload: { files: File[]; diagramType: string }): void
  (e: 'delete-diagram', diagram: any): void
}>()

const LAYER_LABELS: Record<string, string> = {
  PRESENTATION: 'Presentation',
  FRONTEND: 'Presentation',
  APPLICATION: 'Application',
  BACKEND: 'Application',
  AUTHENTICATION: 'Authentication',
  SECURITY: 'Authentication',
  DATA: 'Data',
  DATABASE: 'Data',
  KNOWLEDGE_MANAGEMENT: 'Knowledge Management',
  GOVERNANCE: 'Governance',
  INFRASTRUCTURE: 'Infrastructure',
  CLOUD: 'Infrastructure',
  INTEGRATION: 'Application',
}

const formatLayerLabel = (rawType?: string | null): string => {
  if (!rawType) return 'Application'
  const normalized = rawType.trim().toUpperCase().replace(/[\s-]+/g, '_')
  return LAYER_LABELS[normalized] || rawType
}

const sortedArchitecture = computed(() => {
  return [...(props.architecture || [])].sort(
    (a, b) => Number(a.layer_order || 0) - Number(b.layer_order || 0)
  )
})

const showArchitectureLayers = ref(true)
const selectedDiagramType = ref('ERD')
const fileInputRef = ref<HTMLInputElement | null>(null)
const isDragging = ref(false)

const DIAGRAM_TYPE_LABELS: Record<string, string> = {
  ERD: 'ERD / Skema Database',
  SYSTEM_ARCHITECTURE: 'Arsitektur Sistem',
  COMPONENT_INTEGRATION: 'Integrasi Komponen',
  OTHER: 'Diagram Lainnya',
}

const getDiagramBadgeClass = (type?: string) => {
  const val = (type || '').toUpperCase()
  if (val === 'ERD') {
    return 'bg-emerald-50 text-emerald-700 border-emerald-200'
  }
  if (val === 'COMPONENT_INTEGRATION') {
    return 'bg-amber-50 text-amber-700 border-amber-200'
  }
  return 'bg-blue-50 text-[#0066b3] border-blue-200'
}

const triggerFilePicker = () => {
  if (props.uploading) return
  fileInputRef.value?.click()
}

const handleSelectedFiles = (fileList: FileList | null) => {
  if (!fileList || fileList.length === 0 || props.uploading) return
  const files = Array.from(fileList)
  if (files.length > 0) {
    emit('upload-diagrams', { files, diagramType: selectedDiagramType.value })
  }
}

const onFileChange = (event: Event) => {
  const input = event.target as HTMLInputElement
  handleSelectedFiles(input.files)
  input.value = ''
}

const onDrop = (event: DragEvent) => {
  isDragging.value = false
  if (!props.editable || props.uploading) return
  handleSelectedFiles(event.dataTransfer?.files || null)
}

const lightboxImage = ref<{ url: string; title: string; subtitle?: string } | null>(null)
const openLightbox = (item: any) => {
  const fullUrl = assetUrl(item.file_url)
  if (fullUrl) {
    lightboxImage.value = {
      url: fullUrl,
      title: item.title || item.file_name || 'Diagram Arsitektur & ERD',
      subtitle: `${DIAGRAM_TYPE_LABELS[item.diagram_type] || item.diagram_type} · ${item.file_name} · ${formatFileSize(Number(item.file_size || 0))}`,
    }
  }
}
const closeLightbox = () => {
  lightboxImage.value = null
}
</script>

<template>
  <div class="divide-y divide-slate-200/80">
    <!-- 1. Galeri Diagram Arsitektur & Skema Database (ERD) -->
    <div class="p-6 space-y-4">
      <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div class="flex items-center gap-2">
            <Database class="w-4 h-4 text-[#0066b3]" aria-hidden="true" />
            <h3 class="text-sm font-bold text-slate-900">
              Diagram Arsitektur &amp; Skema Database (ERD)
            </h3>
            <span
              v-if="diagrams?.length"
              class="rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-600"
            >
              {{ diagrams.length }} diagram
            </span>
          </div>
          <p class="mt-0.5 text-xs text-slate-500">
            Visualisasi Entity Relationship Diagram (ERD), topologi arsitektur sistem, dan integrasi komponen aplikasi.
          </p>
        </div>

        <!-- Selector Kategori Diagram Saat Upload Manual -->
        <div v-if="editable" class="flex items-center gap-2 shrink-0">
          <label class="text-xs font-semibold text-slate-600 whitespace-nowrap">Tipe Unggahan:</label>
          <select
            v-model="selectedDiagramType"
            class="h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 outline-none focus:border-[#0066b3]"
          >
            <option value="ERD">ERD / Skema Database</option>
            <option value="SYSTEM_ARCHITECTURE">Arsitektur Sistem</option>
            <option value="COMPONENT_INTEGRATION">Integrasi Komponen</option>
            <option value="OTHER">Diagram Lainnya</option>
          </select>
        </div>
      </div>

      <!-- Multi-file Dropzone (Editable Mode Only) -->
      <div
        v-if="editable"
        @dragover.prevent="isDragging = true"
        @dragleave.prevent="isDragging = false"
        @drop.prevent="onDrop"
        @click="triggerFilePicker"
        class="rounded-2xl border-2 border-dashed p-5 text-center transition cursor-pointer"
        :class="[
          uploading
            ? 'border-blue-200 bg-blue-50/40 cursor-wait'
            : isDragging
              ? 'border-[#0066b3] bg-blue-50/60'
              : 'border-slate-200/90 bg-slate-50/60 hover:border-[#0066b3]/50 hover:bg-slate-50'
        ]"
      >
        <input
          ref="fileInputRef"
          type="file"
          multiple
          accept=".png,.jpg,.jpeg,.webp,.svg,.pdf"
          class="hidden"
          :disabled="uploading"
          @change="onFileChange"
        />
        <div class="flex flex-col items-center justify-center gap-1.5">
          <div class="grid h-10 w-10 place-items-center rounded-xl border border-slate-200 bg-white text-[#0066b3] shadow-2xs">
            <Loader2 v-if="uploading" class="w-5 h-5 animate-spin" />
            <ImageIcon v-else class="w-5 h-5" />
          </div>
          <p class="text-xs font-semibold text-slate-700">
            {{
              uploading
                ? 'Sedang mengunggah diagram arsitektur / ERD...'
                : `Klik atau seret berkas ${DIAGRAM_TYPE_LABELS[selectedDiagramType]} ke area ini`
            }}
          </p>
          <p class="text-[11px] text-slate-500">
            Mendukung PNG, JPG, WEBP, SVG, dan PDF (maks. 15 MB per berkas) · Atau hasilkan otomatis lewat fitur Auto-Generate dari Repo
          </p>
        </div>
      </div>

      <!-- Empty State for Diagrams -->
      <div
        v-if="!diagrams?.length"
        class="rounded-2xl border border-slate-200/80 bg-slate-50/60 px-6 py-8 text-center"
      >
        <p class="text-xs font-medium text-slate-500">
          {{
            editable
              ? 'Belum ada diagram ERD atau arsitektur sistem. Unggah berkas di atas atau gunakan tombol Generate SDD/UAT dari Repo.'
              : 'Belum ada diagram ERD atau arsitektur sistem pada versi ini.'
          }}
        </p>
      </div>

      <!-- Responsive Diagram Gallery Grid -->
      <div v-else class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div
          v-for="item in diagrams"
          :key="item.id"
          class="group flex flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white transition hover:border-blue-300 shadow-2xs"
        >
          <!-- Image Preview -->
          <button
            v-if="item.mime_type?.startsWith('image/')"
            type="button"
            @click="openLightbox(item)"
            class="relative h-48 w-full overflow-hidden border-b border-slate-100 bg-slate-100/80 cursor-pointer text-left"
            title="Klik untuk memperbesar diagram"
          >
            <img
              :src="assetUrl(item.file_url) || ''"
              :alt="item.title || item.file_name"
              class="h-full w-full object-contain p-2 transition duration-200 group-hover:scale-[1.02]"
              loading="lazy"
            />
            <span
              class="absolute left-2.5 top-2.5 inline-flex items-center rounded-lg border px-2 py-0.5 text-[10px] font-bold"
              :class="getDiagramBadgeClass(item.diagram_type)"
            >
              {{ DIAGRAM_TYPE_LABELS[item.diagram_type] || item.diagram_type }}
            </span>
            <span class="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-lg bg-slate-900/75 px-2 py-1 text-[11px] font-medium text-white opacity-0 transition group-hover:opacity-100">
              <Maximize2 class="w-3 h-3" />
              Perbesar
            </span>
          </button>

          <!-- PDF / Other Fallback -->
          <div
            v-else
            class="flex h-48 flex-col items-center justify-center gap-2.5 border-b border-slate-100 bg-slate-50/80 p-4"
          >
            <div class="grid h-12 w-12 place-items-center rounded-xl border border-blue-100 bg-blue-50 text-[#0066b3]">
              <FileText class="h-6 w-6" />
            </div>
            <span
              class="inline-flex items-center rounded-lg border px-2 py-0.5 text-[10px] font-bold"
              :class="getDiagramBadgeClass(item.diagram_type)"
            >
              {{ DIAGRAM_TYPE_LABELS[item.diagram_type] || item.diagram_type }}
            </span>
            <a
              :href="assetUrl(item.file_url) || '#'"
              target="_blank"
              rel="noopener noreferrer"
              class="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#0066b3] transition hover:border-[#0066b3]/40 hover:bg-blue-50/50"
            >
              <span>Buka / Unduh</span>
              <ExternalLink class="h-3.5 w-3.5" />
            </a>
          </div>

          <!-- Card Footer -->
          <div class="mt-auto flex items-start justify-between gap-2 bg-white p-3.5">
            <div class="min-w-0 flex-1">
              <p class="truncate text-xs font-bold text-slate-900" :title="item.title || item.file_name">
                {{ item.title || item.file_name }}
              </p>
              <p class="mt-0.5 text-[11px] text-slate-500">
                {{ item.file_name }} · {{ formatFileSize(Number(item.file_size || 0)) }}
              </p>
            </div>
            <button
              v-if="editable"
              type="button"
              :disabled="uploading"
              @click.stop="emit('delete-diagram', item)"
              class="shrink-0 rounded-lg p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-50 cursor-pointer"
              title="Hapus diagram ini"
            >
              <Trash2 class="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- 2. Daftar Layer Arsitektur Sistem -->
    <div class="p-6">
      <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div class="flex items-center gap-2">
            <Layers class="w-4 h-4 text-[#0066b3]" aria-hidden="true" />
            <h3 class="text-sm font-bold text-slate-900">Komponen &amp; Layer Arsitektur</h3>
            <span
              v-if="sortedArchitecture.length"
              class="rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-600"
            >
              {{ sortedArchitecture.length }} layer
            </span>
          </div>
          <p class="mt-0.5 text-xs text-slate-500">
            Daftar lapisan arsitektur, komponen utama, dan deskripsi fungsi teknis aplikasi pada versi ini.
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-3 shrink-0">
          <button
            v-if="editable && showArchitectureLayers"
            type="button"
            @click="emit('add-layer')"
            class="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0066b3] px-3.5 h-9 text-xs font-semibold text-white transition hover:bg-[#005291] cursor-pointer shrink-0"
          >
            <Plus class="w-3.5 h-3.5" aria-hidden="true" />
            <span>Tambah Layer</span>
          </button>

          <!-- Visibility Toggle Switch (ON/OFF) -->
          <div class="flex items-center gap-2">
            <span class="text-xs font-medium" :class="showArchitectureLayers ? 'text-slate-700' : 'text-slate-400'">
              {{ showArchitectureLayers ? 'Tampil' : 'Disembunyikan' }}
            </span>
            <button
              type="button"
              role="switch"
              :aria-checked="showArchitectureLayers"
              aria-label="Tampilkan atau sembunyikan tabel komponen dan layer arsitektur"
              class="relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0066b3]"
              :class="showArchitectureLayers ? 'bg-[#0066b3] border-[#0066b3]' : 'bg-slate-200 border-slate-300'"
              @click="showArchitectureLayers = !showArchitectureLayers"
            >
              <span
                class="inline-block h-4 w-4 rounded-full bg-white shadow-xs transition-transform duration-150"
                :class="showArchitectureLayers ? 'translate-x-5' : 'translate-x-1'"
                aria-hidden="true"
              ></span>
            </button>
          </div>
        </div>
      </div>

      <Transition name="fade">
        <div v-if="showArchitectureLayers" class="mt-4">
          <EmptyState
            v-if="!sortedArchitecture.length"
            :icon="Network"
            title="Belum ada layer arsitektur"
            description="Layer arsitektur aplikasi (Presentation, Application, Authentication, Data, Knowledge Management, Governance, Infrastructure) belum didokumentasikan pada versi ini."
          />

          <div
            v-else
            class="overflow-hidden rounded-xl border border-slate-200/80 bg-white"
          >
            <div class="overflow-x-auto">
              <table class="w-full min-w-[640px] border-collapse text-left">
                <thead>
                  <tr class="border-b border-slate-200/80 bg-slate-50/90 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <th scope="col" class="px-4 py-3 w-[22%]">Layer</th>
                    <th scope="col" class="px-4 py-3 w-[26%]">Component</th>
                    <th scope="col" class="px-4 py-3">Description</th>
                    <th v-if="editable" scope="col" class="px-4 py-3 w-[88px] text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100 text-xs sm:text-[13px]">
                  <tr
                    v-for="(layer, idx) in sortedArchitecture"
                    :key="layer.id"
                    class="align-top transition-colors hover:bg-blue-50/30"
                    :class="idx % 2 === 1 ? 'bg-slate-50/40' : 'bg-white'"
                  >
                    <td class="px-4 py-3.5 font-semibold text-slate-900 whitespace-nowrap">
                      <span class="inline-flex items-center gap-2">
                        <span class="text-[11px] font-mono text-slate-400 tabular-nums">{{ layer.layer_order }}.</span>
                        <span>{{ formatLayerLabel(layer.layer_type) }}</span>
                      </span>
                    </td>

                    <td class="px-4 py-3.5 font-semibold text-slate-800 leading-snug">
                      {{ layer.layer_name }}
                    </td>

                    <td class="px-4 py-3.5 text-slate-600 leading-relaxed">
                      {{ layer.description || 'Belum ada deskripsi komponen.' }}
                    </td>

                    <td v-if="editable" class="px-4 py-3.5 text-right whitespace-nowrap">
                      <div class="inline-flex items-center gap-1">
                        <button
                          type="button"
                          @click="emit('edit', layer)"
                          class="p-1.5 rounded-lg text-slate-400 hover:text-[#0066b3] hover:bg-blue-50 transition cursor-pointer"
                          title="Edit layer arsitektur ini"
                          aria-label="Edit layer arsitektur"
                        >
                          <Pencil class="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          @click="emit('delete', layer)"
                          class="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition cursor-pointer"
                          title="Hapus layer arsitektur ini"
                          aria-label="Hapus layer arsitektur"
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
      </Transition>
    </div>

    <!-- In-App Image Lightbox Modal -->
    <Teleport to="body">
      <div
        v-if="lightboxImage"
        class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4"
        @click.self="closeLightbox"
      >
        <div class="relative flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
          <div class="flex items-center justify-between border-b border-slate-100 bg-white px-5 py-3.5">
            <div class="min-w-0 pr-4">
              <h3 class="truncate text-sm font-bold text-slate-900">{{ lightboxImage.title }}</h3>
              <p v-if="lightboxImage.subtitle" class="truncate text-xs text-slate-500">{{ lightboxImage.subtitle }}</p>
            </div>
            <button
              type="button"
              @click="closeLightbox"
              class="rounded-xl p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              title="Tutup pratinjau"
            >
              <X class="h-5 w-5" />
            </button>
          </div>

          <div class="flex max-h-[75vh] items-center justify-center overflow-auto bg-slate-900 p-4">
            <img
              :src="lightboxImage.url"
              :alt="lightboxImage.title"
              class="max-h-[70vh] max-w-full rounded-lg object-contain shadow-lg bg-white p-2"
            />
          </div>

          <div class="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-5 py-2.5 text-xs text-slate-500">
            <span>Klik area gelap atau tombol silang untuk menutup</span>
            <a
              :href="lightboxImage.url"
              target="_blank"
              rel="noopener noreferrer"
              class="inline-flex items-center gap-1 font-semibold text-[#0066b3] hover:underline"
            >
              Buka Resolusi Penuh <ExternalLink class="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>
