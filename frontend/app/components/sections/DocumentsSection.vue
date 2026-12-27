<script setup lang="ts">
import { FileText, Download, ShieldCheck, Trash2, AlertCircle } from 'lucide-vue-next'
import EmptyState from '~/components/ui/EmptyState.vue'
import { formatFileSize, formatDate } from '~/utils/format'

const props = defineProps<{
  appId: string
  versionId: string
  documents: any[]
  editable?: boolean
}>()

const emit = defineEmits<{
  (e: 'delete', doc: any): void
}>()

const { downloadApiFile } = useApi()
const route = useRoute()
const highlightDocId = computed(() => (route.query.highlight_doc || '') as string)
const isDownloading = ref<string | null>(null)
const downloadError = ref<string | null>(null)

const downloadDoc = async (doc: any) => {
  isDownloading.value = doc.id
  downloadError.value = null
  try {
    await downloadApiFile(
      `/applications/${props.appId}/versions/${props.versionId}/documents/${doc.id}/download`,
      doc.file_name || `${doc.document_name}.pdf`
    )
  } catch (err: any) {
    downloadError.value = err?.message || 'Gagal mengunduh dokumen teknis.'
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

    <div class="overflow-hidden rounded-xl border border-slate-200/80 bg-white">
      <div class="overflow-x-auto">
        <table class="w-full min-w-[820px] border-collapse text-left">
          <thead>
            <tr class="border-b border-slate-200/80 bg-slate-50/90 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <th scope="col" class="px-4 py-3 w-[48px]">No</th>
              <th scope="col" class="px-4 py-3 w-[28%]">Nama Dokumen &amp; Ringkasan</th>
              <th scope="col" class="px-4 py-3 w-[15%]">Kategori &amp; Versi</th>
              <th scope="col" class="px-4 py-3 w-[22%]">Info Berkas</th>
              <th scope="col" class="px-4 py-3 w-[18%]">Integritas SHA-256</th>
              <th scope="col" class="px-4 py-3 w-[132px] text-right">Aksi</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 text-xs sm:text-[13px]">
            <tr
              v-for="(doc, idx) in documents"
              :key="doc.id"
              class="align-top transition-colors hover:bg-blue-50/30"
              :class="[
                doc.id === highlightDocId
                  ? 'bg-blue-50/50 ring-1 ring-inset ring-[#0066b3]/40'
                  : idx % 2 === 1
                    ? 'bg-slate-50/40'
                    : 'bg-white',
              ]"
            >
              <td class="px-4 py-3.5 font-mono text-xs text-slate-400 tabular-nums">
                {{ idx + 1 }}
              </td>
              <td class="px-4 py-3.5">
                <div class="flex flex-wrap items-center gap-1.5">
                  <span class="font-semibold text-slate-900 leading-snug">{{ doc.document_name }}</span>
                  <span
                    v-if="doc.id === highlightDocId"
                    class="rounded-md bg-[#0066b3] px-2 py-0.5 text-[10px] font-semibold text-white"
                  >
                    Rujukan Terpilih
                  </span>
                </div>
                <p v-if="doc.summary" class="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-500">
                  {{ doc.summary }}
                </p>
              </td>
              <td class="px-4 py-3.5 whitespace-nowrap">
                <div class="flex flex-wrap items-center gap-1.5">
                  <span class="inline-flex items-center rounded-md border border-blue-200/80 bg-blue-50 px-2 py-0.5 font-mono text-[11px] font-bold text-[#0066b3]">
                    {{ doc.category }}
                  </span>
                  <span
                    v-if="doc.version_number"
                    class="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] text-slate-600"
                  >
                    v{{ doc.version_number }}
                  </span>
                </div>
              </td>
              <td class="px-4 py-3.5 text-xs text-slate-600">
                <p class="font-medium text-slate-800 break-all">{{ doc.file_name }}</p>
                <p class="mt-0.5 text-[11px] text-slate-500">
                  {{ formatFileSize(doc.file_size) }}
                  <template v-if="doc.total_pages"> · {{ doc.total_pages }} Hal</template>
                </p>
                <p class="mt-0.5 text-[11px] text-slate-400">
                  Diperbarui {{ formatDate(doc.last_updated) }}
                </p>
              </td>
              <td class="px-4 py-3.5">
                <div v-if="doc.file_hash" class="inline-flex items-center gap-1.5 font-mono text-[11px] text-slate-600" :title="doc.file_hash">
                  <ShieldCheck class="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
                  <span class="rounded border border-slate-200/70 bg-slate-50 px-1.5 py-0.5">
                    {{ doc.file_hash.slice(0, 10) }}...{{ doc.file_hash.slice(-6) }}
                  </span>
                </div>
                <span v-else class="text-xs text-slate-400">-</span>
              </td>
              <td class="px-4 py-3.5 text-right whitespace-nowrap">
                <div class="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    :disabled="isDownloading === doc.id"
                    class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#0066b3]/40 hover:bg-blue-50/50 hover:text-[#0066b3] transition cursor-pointer disabled:opacity-60"
                    @click="downloadDoc(doc)"
                  >
                    <Download class="h-3.5 w-3.5" :class="{ 'animate-bounce': isDownloading === doc.id }" aria-hidden="true" />
                    <span>{{ isDownloading === doc.id ? 'Unduh...' : 'Unduh' }}</span>
                  </button>
                  <button
                    v-if="editable"
                    type="button"
                    @click="emit('delete', doc)"
                    class="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition cursor-pointer"
                    title="Hapus berkas dokumen draf ini"
                    aria-label="Hapus dokumen"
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
