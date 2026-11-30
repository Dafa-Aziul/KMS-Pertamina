<script setup lang="ts">
import { FileText, Download, ShieldCheck, Trash2, AlertCircle } from 'lucide-vue-next'
import EmptyState from '~/components/ui/EmptyState.vue'
import BookmarkButton from '~/components/ui/BookmarkButton.vue'
import { getApiBaseUrl } from '~/composables/useApi'
import { formatFileSize, formatDate } from '~/utils/format'

const props = defineProps<{
  appId: string
  appName?: string
  projectId?: string
  projectName?: string
  versionId: string
  documents: any[]
  editable?: boolean
}>()

const emit = defineEmits<{
  (e: 'delete', doc: any): void
}>()

const route = useRoute()
const highlightDocId = computed(() => (route.query.highlight_doc || '') as string)
const isDownloading = ref<string | null>(null)
const downloadError = ref<string | null>(null)

const downloadDoc = async (doc: any) => {
  isDownloading.value = doc.id
  downloadError.value = null
  try {
    const baseUrl = getApiBaseUrl()
    const url = `${baseUrl}/applications/${props.appId}/versions/${props.versionId}/documents/${doc.id}/download`
    const blob = await $fetch<Blob>(url, {
      credentials: 'include',
      responseType: 'blob',
    })
    const downloadUrl = window.URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = downloadUrl
    a.download = doc.file_name || `${doc.document_name}.pdf`
    document.body.appendChild(a)
    a.click()
    a.remove()
    window.URL.revokeObjectURL(downloadUrl)
  } catch (err: any) {
    downloadError.value = err.message || 'Gagal mengunduh dokumen teknis.'
  } finally {
    isDownloading.value = null
  }
}
</script>

<template>
  <EmptyState
    v-if="!documents?.length"
    :icon="FileText"
    title="Belum ada berkas dokumen teknis"
    description="FSD, BRD, SOP, User Guide, atau arsitektur PDF dengan sidik jari kriptografi SHA-256 belum diunggah."
  />
  <div v-else class="space-y-3 p-6">
    <!-- Download Error Alert Banner -->
    <div
      v-if="downloadError"
      class="flex items-center justify-between gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs"
    >
      <div class="flex items-center gap-2">
        <AlertCircle class="w-4 h-4 shrink-0 text-red-500" />
        <span>{{ downloadError }}</span>
      </div>
      <button
        type="button"
        @click="downloadError = null"
        class="text-red-500 hover:text-red-700 font-bold text-xs cursor-pointer"
      >
        Tutup
      </button>
    </div>

    <div
      v-for="doc in documents"
      :key="doc.id"
      class="flex flex-col justify-between gap-4 rounded-2xl border p-5 shadow-2xs transition sm:flex-row sm:items-center"
      :class="[
        doc.id === highlightDocId
          ? 'border-[#0066b3] bg-blue-50/30 ring-2 ring-[#0066b3]/30'
          : 'border-slate-200/80 bg-white hover:border-blue-300'
      ]"
    >
      <div class="flex items-start gap-3.5 min-w-0">
        <div class="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-blue-50 text-[#0066b3] border border-blue-100 shadow-2xs">
          <FileText class="h-5 w-5" />
        </div>
        <div class="min-w-0">
          <div class="flex items-center gap-2 flex-wrap">
            <h4 class="text-sm font-bold text-slate-900">{{ doc.document_name }}</h4>
            <span class="rounded-[30px] border border-blue-200/80 bg-blue-50 px-2.5 py-0.5 font-mono text-xs font-bold text-[#0066b3]">
              {{ doc.category }}
            </span>
            <span v-if="doc.version_number" class="rounded-[30px] border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-xs text-slate-600">
              v{{ doc.version_number }}
            </span>
            <span v-if="doc.id === highlightDocId" class="rounded-[30px] bg-[#0066b3] text-white px-2.5 py-0.5 text-xs font-semibold animate-pulse">
              Rujukan Terpilih
            </span>
          </div>

          <p v-if="doc.summary" class="mt-1 line-clamp-2 text-xs text-slate-600">
            {{ doc.summary }}
          </p>

          <div class="mt-2.5 flex flex-wrap items-center gap-3 text-xs text-slate-500 font-medium">
            <span>{{ doc.file_name }}</span>
            <span>•</span>
            <span>{{ formatFileSize(doc.file_size) }}</span>
            <span v-if="doc.total_pages">• {{ doc.total_pages }} Halaman</span>
            <span>•</span>
            <span>Diperbarui {{ formatDate(doc.last_updated) }}</span>
          </div>

          <!-- Cryptographic SHA-256 Fingerprint -->
          <div v-if="doc.file_hash" class="mt-2.5 flex items-center gap-2 font-mono text-xs text-slate-600">
            <ShieldCheck class="h-4 w-4 shrink-0 text-emerald-600" />
            <span class="truncate rounded-lg border border-slate-200/60 bg-slate-50 px-2 py-0.5 text-slate-700 max-w-sm" :title="doc.file_hash">
              SHA-256: {{ doc.file_hash.slice(0, 16) }}...{{ doc.file_hash.slice(-8) }}
            </span>
          </div>
        </div>
      </div>

      <!-- Action Buttons -->
      <div class="shrink-0 flex items-center gap-2 self-end sm:self-center">
        <BookmarkButton
          size="md"
          :item-id="doc.id"
          item-type="DOCUMENT"
          :meta="{
            title: doc.document_name,
            description: doc.summary,
            document_category: doc.category,
            document_date: doc.last_updated,
            file_name: doc.file_name,
            application_id: appId,
            application_name: appName,
            project_id: projectId,
            project_name: projectName,
            version_id: versionId,
            route: `/applications/${appId}?tab=documents&highlight_doc=${doc.id}`,
          }"
        />

        <button
          type="button"
          :disabled="isDownloading === doc.id"
          class="button button-secondary text-xs h-9 px-3.5 rounded-xl shadow-2xs cursor-pointer"
          @click="downloadDoc(doc)"
        >
          <Download class="h-3.5 w-3.5" :class="{ 'animate-bounce': isDownloading === doc.id }" />
          <span>{{ isDownloading === doc.id ? 'Mengunduh...' : 'Unduh Berkas' }}</span>
        </button>

        <button
          v-if="editable"
          type="button"
          @click="emit('delete', doc)"
          class="p-2 rounded-xl border border-red-200 text-slate-400 hover:text-red-600 hover:bg-red-50 transition cursor-pointer"
          title="Hapus berkas dokumen draf ini"
        >
          <Trash2 class="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  </div>
</template>
