<script setup lang="ts">
import { Info, Pencil, FileCheck2, Shield, Globe } from 'lucide-vue-next'
import EmptyState from '~/components/ui/EmptyState.vue'
import { formatDate } from '~/utils/format'

const props = defineProps<{
  information: any | null
  editable?: boolean
}>()

const emit = defineEmits<{
  (e: 'edit'): void
}>()

const operationalFields = computed(() => {
  const info = props.information
  if (!info) return []
  return [
    { label: 'Status Operasional', value: info.status || '-' },
    { label: 'Pertama Dikembangkan', value: formatDate(info.first_developed) },
    { label: 'Terakhir Diperbarui', value: formatDate(info.last_updated) },
    { label: 'Estimasi Pengguna (Projected Users)', value: info.total_users || '-' },
    { label: 'Pengembang / Kolaborasi', value: info.developer || '-' },
    { label: 'Tipe Sistem (Dev System Type)', value: info.dev_system_type || 'NON ERP' },
  ]
})

const demographicAndCodificationFields = computed(() => {
  const info = props.information
  if (!info) return []
  return [
    { label: 'No. Solution Design (SDD)', value: info.solution_design_no || '*(diisi manual)*' },
    { label: 'Nomor RFC', value: info.rfc_number || '*(diisi manual)*' },
    { label: 'Nomor Work Order (UAT)', value: info.work_order_number || '*(diisi manual)*' },
    { label: 'Klasifikasi Dokumen', value: info.document_classification || 'Internal' },
    { label: 'Kodifikasi Business Relationship', value: info.business_relationship_no || '*(diisi manual)*' },
    { label: 'Kodifikasi Business IT Solution', value: info.business_it_solution_no || '*(diisi manual)*' },
    { label: 'Proses Value Chain', value: info.value_chain || '*(diisi manual)*' },
    { label: 'Application Landscape', value: info.application_landscape || '*(diisi manual)*' },
    { label: 'Business Requestor', value: info.business_requestor || '*(diisi manual)*' },
    { label: 'Business User', value: info.business_user || '*(diisi manual)*' },
    { label: 'Nilai Proyek / Value (Rp)', value: info.value_rp || '*(diisi manual)*' },
    { label: 'Area Cakupan (Coverage Area)', value: info.coverage_area || '*(diisi manual)*' },
  ]
})

const accessAndSecurityFields = computed(() => {
  const info = props.information
  if (!info) return []
  return [
    {
      label: 'Akses Internal (Intranet/VPN)',
      value: `${info.access_internal || 'YES'}${info.access_internal_remark ? ' — ' + info.access_internal_remark : ''}`,
    },
    {
      label: 'Published to Internet',
      value: `${info.access_published_internet || 'NO'}${info.access_published_internet_remark ? ' — ' + info.access_published_internet_remark : ''}`,
    },
    { label: 'Penetration Test', value: info.security_penetration_test || '*(diisi manual)*' },
    { label: 'Secure Coding Practice', value: info.security_secure_coding || '*(diisi manual)*' },
    { label: 'Reverse Proxy', value: info.security_reverse_proxy || '*(diisi manual)*' },
  ]
})
</script>

<template>
  <EmptyState
    v-if="!information"
    :icon="Info"
    title="Information belum diisi"
    description="Status operasional, demografi aplikasi PREMCO, kodifikasi RFC, dan checklist keamanan belum didokumentasikan."
  />
  <div v-else class="space-y-6 p-6">
    <div v-if="editable" class="flex justify-end">
      <button
        type="button"
        @click="emit('edit')"
        class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold text-[#0066b3] bg-blue-50 hover:bg-blue-100 border border-blue-200/60 transition cursor-pointer shadow-2xs"
        title="Edit Informasi & Metadata PREMCO"
      >
        <Pencil class="w-3.5 h-3.5" />
        <span>Edit Informasi &amp; Metadata PREMCO</span>
      </button>
    </div>

    <!-- 1. Informasi Operasional Utama -->
    <div class="space-y-3">
      <div class="flex items-center gap-2">
        <Info class="w-4 h-4 text-[#0066b3]" />
        <h3 class="text-sm font-bold text-slate-900">Informasi Operasional Aplikasi</h3>
      </div>
      <dl class="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
        <div
          v-for="field in operationalFields"
          :key="field.label"
          class="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs hover:border-blue-300 transition"
        >
          <dt class="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{{ field.label }}</dt>
          <dd class="mt-1.5 text-sm font-bold text-slate-900">{{ field.value }}</dd>
        </div>
      </dl>
    </div>

    <!-- 2. Kodifikasi Dokumen & Demografi PREMCO -->
    <div class="space-y-3 pt-2 border-t border-slate-100">
      <div class="flex items-center gap-2">
        <FileCheck2 class="w-4 h-4 text-[#0066b3]" />
        <h3 class="text-sm font-bold text-slate-900">Kodifikasi Sampul &amp; Demografi Aplikasi (Standar PREMCO)</h3>
      </div>
      <dl class="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
        <div
          v-for="field in demographicAndCodificationFields"
          :key="field.label"
          class="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs"
        >
          <dt class="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{{ field.label }}</dt>
          <dd
            class="mt-1.5 text-xs font-semibold"
            :class="field.value === '*(diisi manual)*' ? 'text-slate-400 italic' : 'text-slate-800'"
          >
            {{ field.value }}
          </dd>
        </div>
      </dl>
    </div>

    <!-- 3. Akses Jaringan & Checklist Keamanan Aplikasi -->
    <div class="space-y-3 pt-2 border-t border-slate-100">
      <div class="flex items-center gap-2">
        <Shield class="w-4 h-4 text-[#0066b3]" />
        <h3 class="text-sm font-bold text-slate-900">How to Access &amp; Checklist Keamanan (Application Security)</h3>
      </div>
      <dl class="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
        <div
          v-for="field in accessAndSecurityFields"
          :key="field.label"
          class="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs"
        >
          <dt class="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{{ field.label }}</dt>
          <dd
            class="mt-1.5 text-xs font-semibold"
            :class="field.value === '*(diisi manual)*' ? 'text-slate-400 italic' : 'text-slate-800'"
          >
            {{ field.value }}
          </dd>
        </div>
      </dl>
    </div>
  </div>
</template>
