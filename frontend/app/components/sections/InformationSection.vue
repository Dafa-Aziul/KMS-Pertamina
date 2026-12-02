<script setup lang="ts">
import { Info, Pencil, FileCheck2, Shield, Database } from 'lucide-vue-next'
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

const showInformationLayer = ref(true)

interface InformationLayerRow {
  domain: string
  items: string[]
  purpose: string
}

const informationLayerRows = computed<InformationLayerRow[]>(() => {
  const app = props.app || {}
  const s = props.sectionsData || {}
  const info = props.information || s.information || {}
  const version = props.currentVersion || app.active_version || null

  const rolesList = (s.roles || []).map((r: any) => r.role_name).filter(Boolean)
  const techList = (s.tech_stacks || []).map((t: any) => t.name || t.technology_name).filter(Boolean)
  const teamCount = (s.team || []).length
  const memberCount = (app.members || []).length
  const featuresCount = (s.features || []).length
  const docsCount = (s.documents || []).length
  const diagramsCount = (s.architecture_diagrams || []).length
  const archCount = (s.architecture || []).length
  const linksCount = (s.links || []).length

  const userItems: string[] = []
  if (app.pic?.name) userItems.push(`PIC: ${app.pic.name}`)
  if (rolesList.length) {
    userItems.push(
      `Peran: ${rolesList.slice(0, 4).join(', ')}${rolesList.length > 4 ? ` (+${rolesList.length - 4})` : ''}`
    )
  }
  if (memberCount > 0) userItems.push(`${memberCount} anggota akses aplikasi`)
  if (teamCount > 0) userItems.push(`${teamCount} personel tim pengembang`)
  if (!userItems.length) userItems.push('Belum ada data peran atau pengguna tercatat pada versi ini')

  const orgItems: string[] = []
  if (app.division) orgItems.push(`Divisi: ${app.division}`)
  if (info.business_requestor) orgItems.push(`Requestor: ${info.business_requestor}`)
  if (info.business_user) orgItems.push(`Business User: ${info.business_user}`)
  if (info.coverage_area) orgItems.push(`Cakupan: ${info.coverage_area}`)
  if (!orgItems.length) orgItems.push('Belum ada metadata organisasi tambahan pada seksi Information')

  const knowledgeItems: string[] = [
    `${featuresCount} fitur terdokumentasi`,
    `${archCount} layer & ${diagramsCount} diagram arsitektur`,
    `${docsCount} berkas dokumen teknis`,
  ]
  if (s.about?.overview) knowledgeItems.unshift('Ringkasan sistem & objektif (About)')

  const projectItems: string[] = []
  if (app.project_name) projectItems.push(`Proyek: ${app.project_name}`)
  if (app.application_name) projectItems.push(`Aplikasi: ${app.application_name}`)
  if (app.application_type) projectItems.push(`Tipe: ${app.application_type}`)
  if (app.development_status) projectItems.push(`Status: ${app.development_status}`)

  const workflowItems: string[] = []
  if (version?.version_number) workflowItems.push(`Versi v${version.version_number} (${version.status || 'DRAFT'})`)
  if (app.approval_tier_target) workflowItems.push(`Target Approval: ${app.approval_tier_target}`)
  if (!workflowItems.length) workflowItems.push('Siklus versi DRAFT -> IN_REVIEW -> PUBLISHED')

  const auditItems: string[] = [
    'Log persetujuan berjenjang (version_approval_logs)',
    'Tanda tangan integritas snapshot HMAC-SHA256',
  ]
  if (docsCount > 0) auditItems.push(`Sidik jari SHA-256 pada ${docsCount} dokumen terunggah`)

  const systemItems: string[] = []
  if (techList.length) {
    systemItems.push(
      `Tech Stack: ${techList.slice(0, 5).join(', ')}${techList.length > 5 ? ` (+${techList.length - 5})` : ''}`
    )
  }
  if (linksCount > 0) systemItems.push(`${linksCount} tautan environment / repositori`)
  if (info.application_landscape) systemItems.push(`Lanskap: ${info.application_landscape}`)
  if (!systemItems.length) systemItems.push('Belum ada tech stack atau tautan sistem tercatat pada versi ini')

  return [
    {
      domain: 'User',
      items: userItems,
      purpose: 'Mengidentifikasi penanggung jawab (PIC), peran pengguna aplikasi, serta keanggotaan tim yang berwenang mengakses dan mengelola dokumentasi.',
    },
    {
      domain: 'Organization',
      items: orgItems,
      purpose: 'Memetakan kepemilikan divisi, pemilik proses bisnis, dan cakupan unit organisasi sebagai dasar tata kelola dan isolasi akses.',
    },
    {
      domain: 'Knowledge',
      items: knowledgeItems,
      purpose: 'Menghimpun aset pengetahuan teknis aplikasi pada 10 seksi dokumentasi untuk referensi operasional, serah terima, dan pencarian internal.',
    },
    {
      domain: 'Projects',
      items: projectItems.length ? projectItems : ['Metadata proyek dan identitas aplikasi'],
      purpose: 'Menghubungkan aplikasi dengan wadah proyek induk, kategori sistem, dan status siklus pengembangan saat ini.',
    },
    {
      domain: 'Workflow',
      items: workflowItems,
      purpose: 'Mengendalikan alur review berjenjang dan status rilis versi dokumentasi sebelum dikunci permanen sebagai referensi resmi.',
    },
    {
      domain: 'Audit',
      items: auditItems,
      purpose: 'Menjamin ketertelusuran persetujuan, keaslian berkas lampiran, dan deteksi perubahan tidak sah (tamper detection) pada snapshot.',
    },
    {
      domain: 'System',
      items: systemItems,
      purpose: 'Mendokumentasikan komponen teknologi aktual, tautan operasional, dan posisi aplikasi dalam lanskap sistem perusahaan.',
    },
  ]
})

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
  <div class="space-y-6 p-6">
    <EmptyState
      v-if="!information"
      :icon="Info"
      title="Information belum diisi"
      description="Status operasional, demografi aplikasi PREMCO, kodifikasi RFC, dan checklist keamanan belum didokumentasikan."
    />

    <template v-else>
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
    </template>

    <!-- 4. Pemetaan Information Layer -->
    <div class="pt-4 border-t border-slate-200/80">
      <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div class="flex items-center gap-2">
            <Database class="w-4 h-4 text-[#0066b3]" aria-hidden="true" />
            <h3 class="text-sm font-bold text-slate-900">Pemetaan Information Layer</h3>
          </div>
          <p class="mt-0.5 text-xs text-slate-500">
            Klasifikasi domain informasi aktual aplikasi meliputi pengguna, organisasi, pengetahuan, proyek, alur kerja, audit, dan sistem.
          </p>
        </div>

        <!-- Visibility Toggle Switch (ON/OFF) -->
        <div class="flex items-center gap-2 shrink-0">
          <span class="text-xs font-medium" :class="showInformationLayer ? 'text-slate-700' : 'text-slate-400'">
            {{ showInformationLayer ? 'Tampil' : 'Disembunyikan' }}
          </span>
          <button
            type="button"
            role="switch"
            :aria-checked="showInformationLayer"
            aria-label="Tampilkan atau sembunyikan tabel Information Layer"
            class="relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0066b3]"
            :class="showInformationLayer ? 'bg-[#0066b3] border-[#0066b3]' : 'bg-slate-200 border-slate-300'"
            @click="showInformationLayer = !showInformationLayer"
          >
            <span
              class="inline-block h-4 w-4 rounded-full bg-white shadow-xs transition-transform duration-150"
              :class="showInformationLayer ? 'translate-x-5' : 'translate-x-1'"
              aria-hidden="true"
            ></span>
          </button>
        </div>
      </div>

      <Transition name="fade">
        <div v-if="showInformationLayer" class="mt-3 overflow-hidden rounded-xl border border-slate-200/80 bg-white">
          <div class="overflow-x-auto">
            <table class="w-full min-w-[640px] border-collapse text-left">
              <thead>
                <tr class="border-b border-slate-200/80 bg-slate-50/90 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th scope="col" class="px-4 py-3 w-[18%]">Information Domain</th>
                  <th scope="col" class="px-4 py-3 w-[38%]">Information / Data</th>
                  <th scope="col" class="px-4 py-3 w-[44%]">Purpose</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100 text-xs sm:text-[13px]">
                <tr
                  v-for="(row, idx) in informationLayerRows"
                  :key="row.domain"
                  class="align-top transition-colors hover:bg-blue-50/30"
                  :class="idx % 2 === 1 ? 'bg-slate-50/40' : 'bg-white'"
                >
                  <td class="px-4 py-3.5 font-semibold text-slate-900 whitespace-nowrap">
                    {{ row.domain }}
                  </td>

                  <td class="px-4 py-3.5 text-slate-700 leading-relaxed">
                    <ul class="space-y-1 list-none m-0 p-0">
                      <li v-for="(entry, eIdx) in row.items" :key="eIdx" class="flex items-start gap-2">
                        <span class="mt-1.5 h-1 w-1 rounded-full bg-slate-400 shrink-0" aria-hidden="true"></span>
                        <span>{{ entry }}</span>
                      </li>
                    </ul>
                  </td>

                  <td class="px-4 py-3.5 text-slate-600 leading-relaxed">
                    {{ row.purpose }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </Transition>
    </div>
  </div>
</template>
