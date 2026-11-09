<script setup lang="ts">
import { FileText, Download, ShieldCheck, Hash, Eye } from 'lucide-vue-next'
import EmptyState from '~/components/ui/EmptyState.vue'

const props = defineProps<{
  appId: string
  versionId: string
  documents: any[]
}>()

const isDownloading = ref<string | null>(null)

const downloadDoc = async (doc: any) => {
  isDownloading.value = doc.id
  try {
    const url = `${API_BASE_URL}/applications/${props.appId}/versions/${props.versionId}/documents/${doc.id}/download`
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
    alert(err.message || 'Gagal mengunduh dokumen teknis.')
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
    <div
      v-for="doc in documents"
      :key="doc.id"
      class="flex flex-col justify-between gap-4 rounded-xl border border-[#eaf1f6] bg-white p-4.5 shadow-xs transition hover:border-blue-300 sm:flex-row sm:items-center"
    >
      <div class="flex items-start gap-3.5 min-w-0">
        <div class="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-[#0066b3]">
          <FileText class="h-5 w-5" />
        </div>
        <div class="min-w-0">
          <div class="flex items-center gap-2 flex-wrap">
            <h4 class="text-xs font-bold text-slate-800">{{ doc.document_name }}</h4>
            <span class="rounded bg-blue-100/60 px-2 py-0.5 font-mono text-[9px] font-bold text-[#0066b3]">
              {{ doc.category }}
            </span>
            <span v-if="doc.version_number" class="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[9px] text-slate-600">
              v{{ doc.version_number }}
            </span>
          </div>

          <p v-if="doc.summary" class="mt-1 line-clamp-2 text-[11px] text-slate-500">
            {{ doc.summary }}
          </p>

          <div class="mt-2 flex flex-wrap items-center gap-3 text-[10px] text-slate-400">
            <span>{{ doc.file_name }}</span>
            <span>•</span>
            <span>{{ formatFileSize(doc.file_size) }}</span>
            <span v-if="doc.total_pages">• {{ doc.total_pages }} Halaman</span>
            <span>•</span>
            <span>Diperbarui {{ formatDate(doc.last_updated) }}</span>
          </div>

          <!-- Cryptographic SHA-256 Fingerprint -->
          <div v-if="doc.file_hash" class="mt-2.5 flex items-center gap-1.5 font-mono text-[9px] text-slate-600">
            <ShieldCheck class="h-3.5 w-3.5 shrink-0 text-emerald-600" />
            <span class="truncate rounded bg-slate-100 px-1.5 py-0.5 text-slate-600 max-w-sm" :title="doc.file_hash">
              SHA-256: {{ doc.file_hash.slice(0, 16) }}...{{ doc.file_hash.slice(-8) }}
            </span>
          </div>
        </div>
      </div>

      <!-- Action Button -->
      <div class="shrink-0 flex items-center gap-2 self-end sm:self-center">
        <button
          type="button"
          :disabled="isDownloading === doc.id"
          class="button button-secondary text-xs"
          @click="downloadDoc(doc)"
        >
          <Download class="h-3.5 w-3.5" :class="{ 'animate-bounce': isDownloading === doc.id }" />
          <span>{{ isDownloading === doc.id ? 'Mengunduh...' : 'Unduh Berkas' }}</span>
        </button>
      </div>
    </div>
  </div>
</template>

