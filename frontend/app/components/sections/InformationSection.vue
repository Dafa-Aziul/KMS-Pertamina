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

interface InfoField {
  label: string
  value: string
  description: string
  badgeTone?: 'emerald' | 'blue' | 'slate' | 'amber' | 'rose'
  badgeText?: string
  remark?: string
  isEmpty?: boolean
}

const isPlaceholderValue = (val?: string | null) => {
  if (!val) return true
  const trimmed = String(val).trim()
  return !trimmed || trimmed === '-' || trimmed === '*(diisi manual)*'
}

const getStatusTone = (val?: string | null): InfoField['badgeTone'] => {
  const upper = String(val || '').toUpperCase()
  if (['ACTIVE', 'PRODUCTION', 'LIVE', 'YES'].includes(upper)) return 'emerald'
  if (['INACTIVE', 'RETIRED', 'DECOMMISSIONED'].includes(upper)) return 'rose'
  if (['MAINTENANCE', 'DEVELOPMENT', 'STAGING'].includes(upper)) return 'amber'
  return 'slate'
}

const getBadgeClass = (tone?: InfoField['badgeTone']) => {
  switch (tone) {
    case 'emerald':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200/80'
    case 'blue':
      return 'bg-blue-50 text-[#0066b3] border-blue-200/80'
    case 'amber':
      return 'bg-amber-50 text-amber-700 border-amber-200/80'
    case 'rose':
      return 'bg-rose-50 text-rose-700 border-rose-200/80'
    default:
      return 'bg-slate-100 text-slate-600 border-slate-200/80'
  }
}

const operationalFields = computed<InfoField[]>(() => {
  const info = props.information
  if (!info) return []
  const statusVal = info.status || '-'
  const devTypeVal = info.dev_system_type || 'NON ERP'
  return [
    {
      label: 'Status Operasional',
      value: statusVal,
      badgeText: !isPlaceholderValue(info.status) ? statusVal : undefined,
      badgeTone: getStatusTone(statusVal),
      isEmpty: isPlaceholderValue(info.status),
      description: 'Menunjukkan kondisi siklus hidup operasional aplikasi saat ini di lingkungan Pertamina.',
    },
    {
      label: 'Pertama Dikembangkan',
      value: formatDate(info.first_developed),
      isEmpty: !info.first_developed,
      description: 'Tanggal awal pengembangan atau perilisan pertama sistem sebagai acuan usia aplikasi.',
    },
    {
      label: 'Terakhir Diperbarui',
      value: formatDate(info.last_updated),
      isEmpty: !info.last_updated,
      description: 'Tanggal pembaruan terakhir pada informasi dan konfigurasi dokumentasi aplikasi.',
    },
    {
      label: 'Estimasi Pengguna (Projected Users)',
      value: info.total_users || '-',
      isEmpty: isPlaceholderValue(info.total_users),
      description: 'Perkiraan jumlah pengguna aktif untuk kebutuhan kapasitas infrastruktur dan dukungan operasional.',
    },
    {
      label: 'Pengembang / Kolaborasi',
      value: info.developer || '-',
      isEmpty: isPlaceholderValue(info.developer),
      description: 'Tim internal IT maupun mitra vendor yang bertanggung jawab membangun dan memelihara aplikasi.',
    },
    {
      label: 'Tipe Sistem (Dev System Type)',
      value: devTypeVal,
      badgeText: devTypeVal,
      badgeTone: 'blue',
      isEmpty: false,
      description: 'Klasifikasi jenis sistem (ERP atau Non-ERP) untuk pemetaan portofolio dan standar tata kelola TI.',
    },
  ]
})

const demographicAndCodificationFields = computed<InfoField[]>(() => {
  const info = props.information
  if (!info) return []
  const classificationVal = info.document_classification || 'Internal'
  return [
    {
      label: 'No. Solution Design (SDD)',
      value: info.solution_design_no || '*(diisi manual)*',
      isEmpty: isPlaceholderValue(info.solution_design_no),
      description: 'Nomor registrasi resmi dokumen Solution Design Document (SDD) pada sampul standar PREMCO.',
    },
    {
      label: 'Nomor RFC',
      value: info.rfc_number || '*(diisi manual)*',
      isEmpty: isPlaceholderValue(info.rfc_number),
      description: 'Referensi Request for Change (RFC) sebagai dasar persetujuan perubahan atau pengembangan sistem.',
    },
    {
      label: 'Nomor Work Order (UAT)',
      value: info.work_order_number || '*(diisi manual)*',
      isEmpty: isPlaceholderValue(info.work_order_number),
      description: 'Nomor Work Order yang tertaut pada pelaksanaan User Acceptance Test (UAT) sebelum go-live.',
    },
    {
      label: 'Klasifikasi Dokumen',
      value: classificationVal,
      badgeText: classificationVal,
      badgeTone: 'blue',
      isEmpty: false,
      description: 'Tingkat kerahasiaan dokumen teknis untuk mengatur batas distribusi di lingkungan perusahaan.',
    },
    {
      label: 'Kodifikasi Business Relationship',
      value: info.business_relationship_no || '*(diisi manual)*',
      isEmpty: isPlaceholderValue(info.business_relationship_no),
      description: 'Kode identitas unit Business Relationship yang menaungi kebutuhan bisnis aplikasi.',
    },
    {
      label: 'Kodifikasi Business IT Solution',
      value: info.business_it_solution_no || '*(diisi manual)*',
      isEmpty: isPlaceholderValue(info.business_it_solution_no),
      description: 'Kode unit Business IT Solution sebagai pemilik solusi teknis pada dokumentasi PREMCO.',
    },
    {
      label: 'Proses Value Chain',
      value: info.value_chain || '*(diisi manual)*',
      isEmpty: isPlaceholderValue(info.value_chain),
      description: 'Pemetaan proses rantai nilai bisnis perusahaan yang didukung oleh aplikasi ini.',
    },
    {
      label: 'Application Landscape',
      value: info.application_landscape || '*(diisi manual)*',
      isEmpty: isPlaceholderValue(info.application_landscape),
      description: 'Posisi dan domain aplikasi di dalam peta lanskap sistem informasi korporat.',
    },
    {
      label: 'Business Requestor',
      value: info.business_requestor || '*(diisi manual)*',
      isEmpty: isPlaceholderValue(info.business_requestor),
      description: 'Fungsi atau unit bisnis yang mengajukan permintaan pengembangan maupun perubahan aplikasi.',
    },
    {
      label: 'Business User',
      value: info.business_user || '*(diisi manual)*',
      isEmpty: isPlaceholderValue(info.business_user),
      description: 'Kelompok pengguna operasional yang menggunakan aplikasi secara langsung dalam aktivitas harian.',
    },
    {
      label: 'Nilai Proyek / Value (Rp)',
      value: info.value_rp || '*(diisi manual)*',
      isEmpty: isPlaceholderValue(info.value_rp),
      description: 'Estimasi nilai investasi atau anggaran proyek sebagai informasi demografi dokumen SDD.',
    },
    {
      label: 'Area Cakupan (Coverage Area)',
      value: info.coverage_area || '*(diisi manual)*',
      isEmpty: isPlaceholderValue(info.coverage_area),
      description: 'Lingkup wilayah operasional, subholding, atau unit kerja yang dijangkau oleh layanan aplikasi.',
    },
  ]
})

const accessAndSecurityFields = computed<InfoField[]>(() => {
  const info = props.information
  if (!info) return []
  const internalVal = info.access_internal || 'YES'
  const internetVal = info.access_published_internet || 'NO'
  return [
    {
      label: 'Akses Internal (Intranet/VPN)',
      value: `${internalVal}${info.access_internal_remark ? ' — ' + info.access_internal_remark : ''}`,
      badgeText: internalVal,
      badgeTone: getStatusTone(internalVal),
      remark: info.access_internal_remark || undefined,
      isEmpty: false,
      description: 'Menentukan apakah aplikasi dapat diakses melalui jaringan internal korporat (Intranet/VPN).',
    },
    {
      label: 'Published to Internet',
      value: `${internetVal}${info.access_published_internet_remark ? ' — ' + info.access_published_internet_remark : ''}`,
      badgeText: internetVal,
      badgeTone: internetVal.toUpperCase() === 'YES' ? 'amber' : 'slate',
      remark: info.access_published_internet_remark || undefined,
      isEmpty: false,
      description: 'Menunjukkan eksposur aplikasi ke jaringan publik internet untuk evaluasi risiko keamanan.',
    },
    {
      label: 'Penetration Test',
      value: info.security_penetration_test || '*(diisi manual)*',
      isEmpty: isPlaceholderValue(info.security_penetration_test),
      description: 'Status pelaksanaan uji penetrasi keamanan aplikasi sebelum dirilis ke lingkungan produksi.',
    },
    {
      label: 'Secure Coding Practice',
      value: info.security_secure_coding || '*(diisi manual)*',
      isEmpty: isPlaceholderValue(info.security_secure_coding),
      description: 'Penerapan standar penulisan kode aman (OWASP/SAST) selama siklus pengembangan aplikasi.',
    },
    {
      label: 'Reverse Proxy',
      value: info.security_reverse_proxy || '*(diisi manual)*',
      isEmpty: isPlaceholderValue(info.security_reverse_proxy),
      description: 'Konfigurasi lapisan reverse proxy atau WAF yang melindungi trafik masuk menuju server aplikasi.',
    },
  ]
})

const tableGroups = computed(() => {
  const groups = [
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
  ]
  return groups.map((group) => {
    const filledCount = group.fields.filter((f) => !f.isEmpty).length
    return {
      ...group,
      filledCount,
      totalCount: group.fields.length,
    }
  })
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

      <!-- UI BARU: TABLE VIEW (3 KOLOM) -->
      <div v-else key="table-view" class="space-y-6">
        <div
          v-for="group in tableGroups"
          :key="group.id"
          class="space-y-2.5"
        >
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-2">
              <component :is="group.icon" class="w-4 h-4 text-[#0066b3]" aria-hidden="true" />
              <h3 class="text-sm font-bold text-slate-900">{{ group.title }}</h3>
            </div>
            <span
              class="inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold"
              :class="group.filledCount === group.totalCount
                ? 'border-emerald-200/80 bg-emerald-50 text-emerald-700'
                : 'border-slate-200 bg-slate-50 text-slate-600'"
            >
              {{ group.filledCount }}/{{ group.totalCount }} terisi
            </span>
          </div>

          <div class="overflow-hidden rounded-xl border border-slate-200/80 bg-white">
            <div class="overflow-x-auto">
              <table class="w-full min-w-[720px] border-collapse text-left">
                <thead>
                  <tr class="border-b border-slate-200/80 bg-slate-50/90 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <th scope="col" class="px-4 py-3 w-[27%]">Atribut / Field</th>
                    <th scope="col" class="px-4 py-3 w-[25%]">Nilai</th>
                    <th scope="col" class="px-4 py-3 w-[48%]">Keterangan / Penggunaan</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100 text-xs sm:text-[13px]">
                  <tr
                    v-for="(field, idx) in group.fields"
                    :key="field.label"
                    class="transition-colors hover:bg-blue-50/30 align-top"
                    :class="idx % 2 === 1 ? 'bg-slate-50/40' : 'bg-white'"
                  >
                    <td class="px-4 py-3 font-medium text-slate-700">
                      {{ field.label }}
                    </td>
                    <td class="px-4 py-3">
                      <template v-if="field.isEmpty">
                        <span class="inline-flex items-center rounded-md border border-slate-200/80 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-400">
                          Belum diisi
                        </span>
                      </template>
                      <template v-else-if="field.badgeText">
                        <div class="flex flex-wrap items-center gap-1.5">
                          <span
                            class="inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold tracking-wide"
                            :class="getBadgeClass(field.badgeTone)"
                          >
                            {{ field.badgeText }}
                          </span>
                          <span v-if="field.remark" class="text-xs text-slate-600">
                            {{ field.remark }}
                          </span>
                        </div>
                      </template>
                      <template v-else>
                        <span class="font-semibold text-slate-900">
                          {{ field.value }}
                        </span>
                      </template>
                    </td>
                    <td class="px-4 py-3 text-xs leading-relaxed text-slate-500">
                      {{ field.description }}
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
