<script setup lang="ts">
import { Info, Pencil, FileCheck2, Shield } from 'lucide-vue-next'
import EmptyState from '~/components/ui/EmptyState.vue'
import { formatDate } from '~/utils/format'

const props = defineProps<{
  information: any | null
  app?: any
  sectionsData?: any
  currentVersion?: any
  editable?: boolean
}>()

const emit = defineEmits<{
  (e: 'edit'): void
}>()

// Toggle UI Lama (Card) vs UI Baru (Tabel)
const isTableView = ref(false)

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

const tableGroups = computed(() => [
  {
    id: 'operational',
    title: 'Informasi Operasional Aplikasi',
    icon: Info,
    fields: operationalFields.value,
  },
  {
    id: 'demographic',
    title: 'Kodifikasi Sampul & Demografi Aplikasi (Standar PREMCO)',
    icon: FileCheck2,
    fields: demographicAndCodificationFields.value,
  },
  {
    id: 'security',
    title: 'How to Access & Checklist Keamanan (Application Security)',
    icon: Shield,
    fields: accessAndSecurityFields.value,
  },
])
</script>

<template>
  <EmptyState
    v-if="!information"
    :icon="Info"
    title="Information belum diisi"
    description="Status operasional, demografi aplikasi PREMCO, kodifikasi RFC, dan checklist keamanan belum didokumentasikan."
  />

  <div v-else class="space-y-6 p-6">
    <!-- Top Control Bar: Toggle UI Lama (Card) <-> UI Baru (Tabel) + Edit Action -->
    <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
      <div class="flex items-center gap-2.5">
        <span
          class="text-xs font-semibold transition-colors"
          :class="!isTableView ? 'text-[#0066b3]' : 'text-slate-400'"
        >
          Card
        </span>
        <button
          type="button"
          role="switch"
          :aria-checked="isTableView"
          aria-label="Ganti tampilan antara Card dan Tabel"
          class="relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0066b3]"
          :class="isTableView ? 'bg-[#0066b3] border-[#0066b3]' : 'bg-slate-200 border-slate-300'"
          @click="isTableView = !isTableView"
        >
          <span
            class="inline-block h-4 w-4 rounded-full bg-white shadow-xs transition-transform duration-150"
            :class="isTableView ? 'translate-x-5' : 'translate-x-1'"
            aria-hidden="true"
          ></span>
        </button>
        <span
          class="text-xs font-semibold transition-colors"
          :class="isTableView ? 'text-[#0066b3]' : 'text-slate-400'"
        >
          Tabel
        </span>
      </div>

      <button
        v-if="editable"
        type="button"
        @click="emit('edit')"
        class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold text-[#0066b3] bg-blue-50 hover:bg-blue-100 border border-blue-200/60 transition cursor-pointer shadow-2xs"
        title="Edit Informasi & Metadata PREMCO"
      >
        <Pencil class="w-3.5 h-3.5" aria-hidden="true" />
        <span>Edit Informasi &amp; Metadata PREMCO</span>
      </button>
    </div>

    <Transition name="fade" mode="out-in">
      <!-- UI LAMA: CARD VIEW -->
      <div v-if="!isTableView" key="card-view" class="space-y-6">
        <!-- 1. Informasi Operasional Utama -->
        <div class="space-y-3">
          <div class="flex items-center gap-2">
            <Info class="w-4 h-4 text-[#0066b3]" aria-hidden="true" />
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
            <FileCheck2 class="w-4 h-4 text-[#0066b3]" aria-hidden="true" />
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
            <Shield class="w-4 h-4 text-[#0066b3]" aria-hidden="true" />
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

      <!-- UI BARU: TABLE VIEW -->
      <div v-else key="table-view" class="space-y-6">
        <div
          v-for="group in tableGroups"
          :key="group.id"
          class="space-y-2.5"
        >
          <div class="flex items-center gap-2">
            <component :is="group.icon" class="w-4 h-4 text-[#0066b3]" aria-hidden="true" />
            <h3 class="text-sm font-bold text-slate-900">{{ group.title }}</h3>
          </div>

          <div class="overflow-hidden rounded-xl border border-slate-200/80 bg-white">
            <div class="overflow-x-auto">
              <table class="w-full min-w-[540px] border-collapse text-left">
                <thead>
                  <tr class="border-b border-slate-200/80 bg-slate-50/90 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <th scope="col" class="px-4 py-3 w-[38%]">Atribut / Field</th>
                    <th scope="col" class="px-4 py-3">Nilai / Keterangan</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100 text-xs sm:text-[13px]">
                  <tr
                    v-for="(field, idx) in group.fields"
                    :key="field.label"
                    class="transition-colors hover:bg-blue-50/30"
                    :class="idx % 2 === 1 ? 'bg-slate-50/40' : 'bg-white'"
                  >
                    <td class="px-4 py-3 font-medium text-slate-600">
                      {{ field.label }}
                    </td>
                    <td
                      class="px-4 py-3 font-semibold"
                      :class="field.value === '*(diisi manual)*' ? 'text-slate-400 italic font-normal' : 'text-slate-900'"
                    >
                      {{ field.value }}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>
