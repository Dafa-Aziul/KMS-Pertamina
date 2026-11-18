<script setup lang="ts">
import {
  FileQuestion,
  ShieldAlert,
  Lock,
  ServerCrash,
  WifiOff,
  ArrowLeft,
  Home,
  RefreshCw,
  LogIn,
  ChevronDown,
} from 'lucide-vue-next'

const props = withDefaults(
  defineProps<{
    statusCode?: number
    statusMessage?: string
    message?: string
    url?: string
    stack?: string
    onPrimaryAction?: () => void
    onReload?: () => void
  }>(),
  {
    statusCode: 500,
    statusMessage: '',
    message: '',
    url: '',
    stack: '',
  }
)

const router = useRouter()
const isDev = import.meta.dev
const showDetails = ref(false)

interface ErrorMeta {
  code: number
  badge: string
  title: string
  description: string
  icon: any
  iconBg: string
  iconColor: string
  badgeClass: string
  primaryLabel: string
  primaryIcon: any
  isAuthError?: boolean
  showReload?: boolean
}

const normalizedCode = computed(() => {
  const code = Number(props.statusCode) || 500
  if (code === 404 || code === 403 || code === 401 || code === 503) return code
  if (code === 502 || code === 504) return 503
  return 500
})

const meta = computed<ErrorMeta>(() => {
  switch (normalizedCode.value) {
    case 404:
      return {
        code: 404,
        badge: 'KODE 404 • TIDAK DITEMUKAN',
        title: 'Halaman Tidak Ditemukan',
        description:
          'Halaman atau dokumen yang Anda tuju tidak tersedia, telah dipindahkan, atau sudah dihapus dari sistem KMS.',
        icon: FileQuestion,
        iconBg: 'bg-blue-50 border-blue-200/80',
        iconColor: 'text-[#0066B3]',
        badgeClass: 'bg-blue-50 text-[#0066B3] border-blue-200/80',
        primaryLabel: 'Kembali ke Dashboard',
        primaryIcon: Home,
      }
    case 403:
      return {
        code: 403,
        badge: 'KODE 403 • AKSES DITOLAK',
        title: 'Anda Tidak Memiliki Akses',
        description:
          'Peran atau hak akses akun Anda tidak mencukupi untuk membuka halaman atau sumber daya ini. Hubungi Administrator bila Anda memerlukan akses.',
        icon: ShieldAlert,
        iconBg: 'bg-red-50 border-red-200/80',
        iconColor: 'text-[#C8102E]',
        badgeClass: 'bg-red-50 text-[#C8102E] border-red-200/80',
        primaryLabel: 'Kembali ke Dashboard',
        primaryIcon: Home,
      }
    case 401:
      return {
        code: 401,
        badge: 'KODE 401 • AUTENTIKASI DIPERLUKAN',
        title: 'Sesi Anda Telah Berakhir',
        description:
          'Sesi login Anda sudah kedaluwarsa atau belum terautentikasi. Silakan masuk kembali untuk melanjutkan aktivitas di KMS.',
        icon: Lock,
        iconBg: 'bg-amber-50 border-amber-200/80',
        iconColor: 'text-amber-700',
        badgeClass: 'bg-amber-50 text-amber-700 border-amber-200/80',
        primaryLabel: 'Masuk Kembali',
        primaryIcon: LogIn,
        isAuthError: true,
      }
    case 503:
      return {
        code: 503,
        badge: 'KODE 503 • LAYANAN TIDAK TERSEDIA',
        title: 'Layanan Sedang Tidak Dapat Dijangkau',
        description:
          'Server KMS sedang dalam pemeliharaan atau mengalami gangguan koneksi sementara. Silakan coba muat ulang beberapa saat lagi.',
        icon: WifiOff,
        iconBg: 'bg-amber-50 border-amber-200/80',
        iconColor: 'text-amber-700',
        badgeClass: 'bg-amber-50 text-amber-700 border-amber-200/80',
        primaryLabel: 'Kembali ke Dashboard',
        primaryIcon: Home,
        showReload: true,
      }
    default:
      return {
        code: 500,
        badge: 'KODE 500 • KESALAHAN SISTEM',
        title: 'Terjadi Kesalahan pada Sistem',
        description:
          'Sistem mengalami kendala saat memproses permintaan Anda. Silakan muat ulang halaman atau kembali ke Dashboard.',
        icon: ServerCrash,
        iconBg: 'bg-red-50 border-red-200/80',
        iconColor: 'text-[#C8102E]',
        badgeClass: 'bg-red-50 text-[#C8102E] border-red-200/80',
        primaryLabel: 'Kembali ke Dashboard',
        primaryIcon: Home,
        showReload: true,
      }
  }
})

const handlePrimary = () => {
  if (props.onPrimaryAction) {
    props.onPrimaryAction()
    return
  }
  navigateTo(meta.value.isAuthError ? '/login' : '/dashboard')
}

const handleBack = () => {
  if (typeof window !== 'undefined' && window.history.length > 1) {
    router.back()
  } else {
    navigateTo('/dashboard')
  }
}

const handleReload = () => {
  if (props.onReload) {
    props.onReload()
    return
  }
  if (typeof window !== 'undefined') {
    window.location.reload()
  }
}
</script>

<template>
  <div class="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col justify-between font-sans antialiased">
    <!-- Top Brand Header -->
    <header class="w-full border-b border-slate-200/80 bg-white">
      <div class="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
        <NuxtLink to="/dashboard" class="flex items-center gap-3 text-decoration-none">
          <div class="w-9 h-9 rounded-xl bg-white border border-slate-200/80 flex items-center justify-center p-1 shadow-2xs">
            <img
              src="/images/LogoPertaminaBlue.png"
              alt="Logo KMS Pertamina"
              width="28"
              height="28"
              class="w-full h-full object-contain"
            />
          </div>
          <div>
            <p class="text-sm font-bold text-[#072B5E] leading-tight">KMS Pertamina</p>
            <p class="text-[11px] text-slate-500 leading-tight">Knowledge Management System</p>
          </div>
        </NuxtLink>

        <span class="text-[11px] font-semibold tracking-wide uppercase text-slate-400">
          v2.0.0-PROD
        </span>
      </div>
    </header>

    <!-- Main Centered Error Card -->
    <main class="flex-1 flex items-center justify-center px-4 py-10">
      <div class="w-full max-w-lg rounded-2xl bg-white border border-slate-200/80 shadow-[0_10px_35px_rgba(0,0,0,0.05)] p-7 sm:p-9">
        <div class="flex items-start gap-4">
          <div
            class="w-12 h-12 rounded-xl border flex items-center justify-center shrink-0"
            :class="[meta.iconBg, meta.iconColor]"
            aria-hidden="true"
          >
            <component :is="meta.icon" class="w-6 h-6" />
          </div>

          <div class="min-w-0 flex-1">
            <span
              class="inline-flex items-center rounded-lg border px-2.5 py-0.5 text-[10px] font-semibold tracking-wide uppercase"
              :class="meta.badgeClass"
            >
              {{ meta.badge }}
            </span>

            <h1 class="mt-2.5 text-2xl font-extrabold tracking-tight text-slate-900 leading-snug">
              {{ meta.title }}
            </h1>
          </div>
        </div>

        <p class="mt-4 text-sm text-slate-600 leading-relaxed">
          {{ meta.description }}
        </p>

        <!-- Custom contextual message if provided (e.g. from backend 403/404) -->
        <p
          v-if="message && message !== statusMessage && !message.includes('Page not found')"
          class="mt-3 rounded-xl bg-slate-50 border border-slate-200/80 px-3.5 py-2.5 text-xs text-slate-600"
        >
          {{ message }}
        </p>

        <!-- Action Buttons (rounded-xl per DESIGN.md) -->
        <div class="mt-6 pt-5 border-t border-slate-100 flex flex-wrap items-center gap-3">
          <button
            type="button"
            @click="handlePrimary"
            class="inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition cursor-pointer"
            :class="meta.isAuthError ? 'bg-[#C8102E] hover:bg-[#a60d25]' : 'bg-[#0066B3] hover:bg-[#072B5E]'"
          >
            <component :is="meta.primaryIcon" class="w-4 h-4" />
            <span>{{ meta.primaryLabel }}</span>
          </button>

          <button
            type="button"
            @click="handleBack"
            class="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-700 transition cursor-pointer"
          >
            <ArrowLeft class="w-4 h-4" />
            <span>Halaman Sebelumnya</span>
          </button>

          <button
            v-if="meta.showReload"
            type="button"
            @click="handleReload"
            class="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-700 transition cursor-pointer"
          >
            <RefreshCw class="w-4 h-4" />
            <span>Muat Ulang</span>
          </button>
        </div>

        <!-- Dev-Only Collapsible Technical Details -->
        <div v-if="isDev && (statusMessage || message || url || stack)" class="mt-5 pt-4 border-t border-slate-100">
          <button
            type="button"
            @click="showDetails = !showDetails"
            class="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 hover:text-slate-800 transition cursor-pointer"
          >
            <ChevronDown
              class="w-3.5 h-3.5 transition-transform duration-150"
              :class="{ 'rotate-180': showDetails }"
            />
            <span>Detail Teknis (Mode Development)</span>
          </button>

          <div
            v-if="showDetails"
            class="mt-2.5 rounded-xl bg-slate-900 text-slate-200 p-3.5 font-mono text-[11px] leading-relaxed overflow-x-auto space-y-1"
          >
            <p><span class="text-slate-400">statusCode:</span> {{ statusCode }}</p>
            <p v-if="statusMessage"><span class="text-slate-400">statusMessage:</span> {{ statusMessage }}</p>
            <p v-if="url"><span class="text-slate-400">url:</span> {{ url }}</p>
            <p v-if="message"><span class="text-slate-400">message:</span> {{ message }}</p>
          </div>
        </div>
      </div>
    </main>

    <!-- Corporate Footer -->
    <footer class="py-5 text-center text-xs text-slate-400">
      Knowledge Management System &bull; PT Pertamina Patra Niaga
    </footer>
  </div>
</template>
