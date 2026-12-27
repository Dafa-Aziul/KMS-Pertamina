<script setup lang="ts">
import { ref } from 'vue'
import {
  UserCog,
  Trash2,
  Pencil,
  Upload,
  FileText,
  ExternalLink,
  Maximize2,
  Loader2,
  Image as ImageIcon,
  Plus,
} from 'lucide-vue-next'
import EmptyState from '~/components/ui/EmptyState.vue'
import ImageLightbox from '~/components/ui/ImageLightbox.vue'
import { assetUrl } from '~/composables/useApi'
import { formatFileSize } from '~/utils/format'

// These are business roles inside the documented application, not KMS RBAC roles.
const props = defineProps<{
  roles: any[]
  features?: any[]
  attachments?: any[]
  uploading?: boolean
  editable?: boolean
}>()

const emit = defineEmits<{
  (e: 'add-role'): void
  (e: 'delete', role: any): void
  (e: 'edit', role: any): void
  (e: 'select-feature', feature: any): void
  (e: 'upload-attachments', files: File[]): void
  (e: 'delete-attachment', attachment: any): void
}>()

const getFeaturesForRole = (roleId: string) => {
  if (!props.features?.length) return []
  return props.features.filter((f: any) =>
    Array.isArray(f.roles) && f.roles.some((r: any) => r.id === roleId)
  )
}

const getAccessBadgeClass = (level?: string) => {
  const val = (level || '').toLowerCase()
  if (val.includes('full') || val.includes('admin') || val.includes('all')) {
    return 'bg-emerald-50 text-emerald-700'
  }
  if (val.includes('approv') || val.includes('review') || val.includes('mod')) {
    return 'bg-amber-50 text-amber-700'
  }
  if (val.includes('limit') || val.includes('read') || val.includes('view') || val.includes('basic')) {
    return 'bg-rose-50 text-rose-700'
  }
  return 'bg-blue-50 text-[#0066B3]'
}

const fileInputRef = ref<HTMLInputElement | null>(null)
const isDragging = ref(false)

const triggerFilePicker = () => {
  if (props.uploading) return
  fileInputRef.value?.click()
}

const handleSelectedFiles = (fileList: FileList | null) => {
  if (!fileList || fileList.length === 0 || props.uploading) return
  const files = Array.from(fileList)
  if (files.length > 0) {
    emit('upload-attachments', files)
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

// In-App Image Lightbox Preview
const lightboxImage = ref<{ url: string; title: string; subtitle?: string } | null>(null)
const openLightbox = (item: any) => {
  const fullUrl = assetUrl(item.file_url)
  if (fullUrl) {
    lightboxImage.value = {
      url: fullUrl,
      title: item.title || item.file_name || 'Diagram Use Case',
      subtitle: item.file_size ? `${item.file_name} · ${formatFileSize(Number(item.file_size))}` : item.file_name,
    }
  }
}
const closeLightbox = () => {
  lightboxImage.value = null
}
</script>

<template>
  <div class="divide-y divide-slate-200/80">
    <!-- 1. Diagram Use Case & Lampiran -->
    <div class="p-6 space-y-4">
      <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div class="flex items-center gap-2">
            <h3 class="text-sm font-bold text-slate-900">Diagram Use Case &amp; Lampiran</h3>
            <span
              v-if="attachments?.length"
              class="rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-600"
            >
              {{ attachments.length }} berkas
            </span>
          </div>
          <p class="mt-0.5 text-xs text-slate-500">
            Dokumentasi visual use case multi-actor dalam format gambar (PNG, JPG, WEBP, SVG) atau PDF.
          </p>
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
            {{ uploading ? 'Sedang mengunggah berkas use case...' : 'Klik atau seret beberapa berkas sekaligus ke area ini' }}
          </p>
          <p class="text-[11px] text-slate-500">
            Mendukung PNG, JPG, JPEG, WEBP, SVG, dan PDF (maks. 15 MB per berkas, hingga 10 berkas sekaligus)
          </p>
        </div>
      </div>

      <!-- Empty State -->
      <div
        v-if="!attachments?.length"
        class="rounded-2xl border border-slate-200/80 bg-slate-50/60 px-6 py-8 text-center"
      >
        <p class="text-xs font-medium text-slate-500">
          {{
            editable
              ? 'Belum ada diagram use case atau lampiran. Unggah gambar atau dokumen PDF di atas.'
              : 'Belum ada diagram use case atau lampiran pada versi ini.'
          }}
        </p>
      </div>

      <!-- Responsive Attachment Grid -->
      <div v-else class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div
          v-for="item in attachments"
          :key="item.id"
          class="group flex flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white transition hover:border-blue-300 shadow-2xs"
        >
          <!-- Image Attachment Preview -->
          <button
            v-if="item.mime_type?.startsWith('image/')"
            type="button"
            @click="openLightbox(item)"
            class="relative h-44 w-full overflow-hidden border-b border-slate-100 bg-white cursor-pointer text-left"
            title="Klik untuk memperbesar gambar"
          >
            <img
              :src="assetUrl(item.file_url) || ''"
              :alt="item.title || item.file_name"
              class="h-full w-full object-contain p-2 transition duration-200 group-hover:scale-[1.02]"
              loading="lazy"
            />
            <span class="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-lg bg-slate-900/75 px-2 py-1 text-[11px] font-medium text-white opacity-0 transition group-hover:opacity-100">
              <Maximize2 class="w-3 h-3" />
              Pratinjau
            </span>
          </button>

          <!-- PDF Attachment Card -->
          <div
            v-else-if="item.mime_type === 'application/pdf'"
            class="flex h-44 flex-col items-center justify-center gap-2.5 border-b border-slate-100 bg-slate-50/80 p-4"
          >
            <div class="grid h-12 w-12 place-items-center rounded-xl border border-red-100 bg-red-50 text-[#c8102e]">
              <FileText class="h-6 w-6" />
            </div>
            <span class="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Dokumen PDF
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

          <!-- Fallback Non-Image/Non-PDF Card -->
          <div
            v-else
            class="flex h-44 flex-col items-center justify-center gap-2 border-b border-slate-100 bg-slate-50/80 p-4"
          >
            <FileText class="h-8 w-8 text-slate-400" />
            <a
              :href="assetUrl(item.file_url) || '#'"
              target="_blank"
              rel="noopener noreferrer"
              class="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#0066b3] transition hover:border-[#0066b3]/40"
            >
              <span>Buka Berkas</span>
              <ExternalLink class="h-3.5 w-3.5" />
            </a>
          </div>

          <!-- Card Metadata Footer -->
          <div class="mt-auto flex items-start justify-between gap-2 bg-white p-3.5">
            <div class="min-w-0 flex-1">
              <p class="truncate text-xs font-semibold text-slate-900" :title="item.file_name || item.title">
                {{ item.file_name || item.title }}
              </p>
              <p class="mt-0.5 text-[11px] text-slate-500">
                {{ formatFileSize(Number(item.file_size)) }}
              </p>
            </div>
            <button
              v-if="editable"
              type="button"
              :disabled="uploading"
              @click.stop="emit('delete-attachment', item)"
              class="shrink-0 rounded-lg p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-50 cursor-pointer"
              title="Hapus lampiran"
            >
              <Trash2 class="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- 2. Application Roles Card Grid -->
    <div class="p-6 space-y-4">
      <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div class="flex items-center gap-2">
            <h3 class="text-sm font-bold text-slate-900">Daftar Peran Aplikasi</h3>
            <span
              v-if="roles.length"
              class="rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-600"
            >
              {{ roles.length }} peran
            </span>
          </div>
          <p class="mt-0.5 text-xs text-slate-500">
            Peran pengguna di dalam aplikasi beserta cakupan wewenang dan fitur yang dapat diakses.
          </p>
        </div>

        <button
          v-if="editable"
          type="button"
          @click="emit('add-role')"
          class="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0066b3] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#005291] cursor-pointer shrink-0"
        >
          <Plus class="w-4 h-4" />
          <span>Tambah Role</span>
        </button>
      </div>

      <EmptyState
        v-if="!roles.length"
        :icon="UserCog"
        title="Belum ada role aplikasi"
        description="Peran pengguna di dalam aplikasi ini (misal Admin, Operator, Auditor) belum didokumentasikan."
      />
      <div v-else class="overflow-hidden rounded-xl border border-slate-200/80 bg-white">
        <div class="overflow-x-auto">
          <table class="w-full min-w-[760px] border-collapse text-left">
            <thead>
              <tr class="border-b border-slate-200/80 bg-slate-50/90 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th scope="col" class="px-4 py-3 w-[48px]">No</th>
                <th scope="col" class="px-4 py-3 w-[20%]">Nama Peran</th>
                <th scope="col" class="px-4 py-3 w-[15%]">Level Akses</th>
                <th scope="col" class="px-4 py-3 w-[32%]">Deskripsi Cakupan</th>
                <th scope="col" class="px-4 py-3">Fitur yang Diakses</th>
                <th v-if="editable" scope="col" class="px-4 py-3 w-[88px] text-right">Aksi</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 text-xs sm:text-[13px]">
              <tr
                v-for="(role, idx) in roles"
                :key="role.id"
                class="align-top transition-colors hover:bg-blue-50/30"
                :class="idx % 2 === 1 ? 'bg-slate-50/40' : 'bg-white'"
              >
                <td class="px-4 py-3.5 font-mono text-xs text-slate-400 tabular-nums">
                  {{ idx + 1 }}
                </td>
                <td class="px-4 py-3.5 font-semibold text-slate-900 leading-snug">
                  {{ role.role_name }}
                </td>
                <td class="px-4 py-3.5 whitespace-nowrap">
                  <span
                    v-if="role.access_level"
                    class="inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold"
                    :class="getAccessBadgeClass(role.access_level)"
                  >
                    {{ role.access_level }}
                  </span>
                  <span v-else class="text-xs text-slate-400">-</span>
                </td>
                <td class="px-4 py-3.5 text-xs text-slate-600 leading-relaxed">
                  {{ role.description || 'Tidak ada deskripsi cakupan peran.' }}
                </td>
                <td class="px-4 py-3.5">
                  <div v-if="getFeaturesForRole(role.id).length" class="flex flex-wrap gap-1.5">
                    <button
                      v-for="feat in getFeaturesForRole(role.id)"
                      :key="feat.id"
                      type="button"
                      @click="emit('select-feature', feat)"
                      class="inline-flex items-center rounded-md border border-slate-200/80 bg-slate-50 hover:border-blue-200 hover:bg-blue-50 hover:text-[#0066B3] px-2 py-0.5 text-[11px] font-medium text-slate-700 transition cursor-pointer"
                      :title="`Lihat fitur ${feat.feature_name}`"
                    >
                      {{ feat.feature_name }}
                    </button>
                  </div>
                  <span v-else class="text-xs text-slate-400 italic">
                    Belum ada fitur tertaut
                  </span>
                </td>
                <td v-if="editable" class="px-4 py-3.5 text-right whitespace-nowrap">
                  <div class="inline-flex items-center gap-1">
                    <button
                      type="button"
                      @click.stop="emit('edit', role)"
                      class="p-1.5 rounded-lg text-slate-400 hover:text-[#0066B3] hover:bg-blue-50 transition cursor-pointer"
                      title="Edit peran ini"
                      aria-label="Edit peran"
                    >
                      <Pencil class="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      @click.stop="emit('delete', role)"
                      class="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition cursor-pointer"
                      title="Hapus peran ini"
                      aria-label="Hapus peran"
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

    <!-- In-App Image Lightbox Modal -->
    <ImageLightbox :image="lightboxImage" @close="closeLightbox" />
  </div>
</template>
