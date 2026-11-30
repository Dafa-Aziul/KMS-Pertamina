<script setup lang="ts">
import { ref } from 'vue'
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
            <Database class="w-4 h-4 text-[#0066b3]" />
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
        <div v-if="editable" class="flex items-center gap-2">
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
    <div class="p-6 space-y-4">
      <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div class="flex items-center gap-2">
            <Layers class="w-4 h-4 text-[#0066b3]" />
            <h3 class="text-sm font-bold text-slate-900">Komponen &amp; Layer Arsitektur</h3>
            <span
              v-if="architecture?.length"
              class="rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-600"
            >
              {{ architecture.length }} layer
            </span>
          </div>
          <p class="mt-0.5 text-xs text-slate-500">
            Susunan lapisan arsitektur aplikasi dari antarmuka pengguna (Presentation), layanan bisnis (Backend), hingga penyimpanan data.
          </p>
        </div>

        <button
          v-if="editable"
          type="button"
          @click="emit('add-layer')"
          class="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0066b3] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#005291] cursor-pointer shrink-0"
        >
          <Plus class="w-4 h-4" />
          <span>Tambah Layer</span>
        </button>
      </div>

      <EmptyState
        v-if="!architecture?.length"
        :icon="Network"
        title="Belum ada layer arsitektur"
        description="Layer arsitektur sistem (Frontend, Backend, Database, Cloud) belum didokumentasikan di versi ini."
      />
      <div v-else class="space-y-3">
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

            <div v-if="editable" class="flex items-center gap-1 shrink-0">
              <button
                type="button"
                @click="emit('edit', layer)"
                class="p-2 rounded-xl text-slate-400 hover:text-[#0066b3] hover:bg-blue-50 transition cursor-pointer shrink-0 shadow-2xs"
                title="Edit layer arsitektur ini"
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
