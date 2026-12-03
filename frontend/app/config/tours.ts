import type { TourContext, TourKey, TourStepDefinition } from '~/types/tour'

export function resolveTourKeyFromPath(path: string): TourKey {
  const normalized = path.replace(/\/+$/, '') || '/'

  if (normalized === '/' || normalized === '/dashboard') return 'dashboard'
  if (normalized === '/projects') return 'projects'
  if (normalized.startsWith('/projects/')) return 'project-detail'
  if (normalized.startsWith('/applications/')) return 'application-detail'
  if (normalized === '/approvals') return 'approvals'
  if (normalized === '/approvals/audit') return 'audit'
  if (normalized === '/functions') return 'functions'
  if (normalized === '/roles') return 'roles'
  if (normalized === '/users') return 'users'
  return 'global'
}

const canAccessAudit = (ctx: TourContext) =>
  ctx.isSuperAdmin ||
  ctx.hasPermission('APPROVAL_VIEW_LOGS') ||
  ctx.hasPermission('APPROVAL_VERIFY_INTEGRITY')

const canAccessAdminMenu = (ctx: TourContext) =>
  ctx.isSuperAdmin ||
  ctx.hasPermission('FUNCTION_VIEW') ||
  ctx.hasPermission('manage_roles') ||
  ctx.hasPermission('manage_users')

const canFilterDivisions = (ctx: TourContext) =>
  ctx.isSuperAdmin || ctx.hasPermission('FUNCTION_VIEW')

const STEP_SIDEBAR: TourStepDefinition = {
  element: '[data-tour="sidebar-nav"]',
  title: 'Navigasi Utama KMS',
  description: (ctx) => {
    if (ctx.isSuperAdmin) {
      return 'Akses seluruh modul workspace, tata kelola persetujuan, hingga administrasi sistem dari panel navigasi ini.'
    }
    if (ctx.role === 'ROLE_VP') {
      return 'Jelajahi proyek lintas divisi, pantau progres dokumentasi, dan kelola antrean persetujuan VP dari menu ini.'
    }
    if (ctx.role === 'ROLE_MANAGER') {
      return 'Kelola proyek di divisi Anda, pantau aplikasi, serta akses menu persetujuan dan fitur yang didelegasikan kepada peran Anda.'
    }
    if (ctx.role === 'ROLE_PIC_PROJECT') {
      return 'Pantau proyek yang Anda pimpin, tinjau dokumentasi aplikasi, dan proses persetujuan tim dari menu ini.'
    }
    return 'Akses menu utama KMS dari sini. Daftar menu yang tampil otomatis menyesuaikan peran dan hak akses Anda.'
  },
  side: 'right',
  align: 'start',
}

const STEP_SEARCH: TourStepDefinition = {
  element: '[data-tour="header-search"]',
  panelElement: '[data-tour="header-search-dropdown"]',
  interactivePanel: 'header-search',
  title: 'Pencarian Cepat (Omnibox)',
  description:
    'Cari aplikasi, proyek, fitur, dokumen, atau halaman dengan cepat (Ctrl+K). Klik bilah ini untuk melihat tampilan pencarian cepat.',
  side: 'bottom',
  align: 'center',
}

const STEP_APPROVALS: TourStepDefinition = {
  element: '[data-tour="nav-approvals"]',
  title: 'Approval Inbox',
  description:
    'Pantau dan proses dokumen versi aplikasi yang masuk ke rantai persetujuan Anda (PIC, PIC Project, Manager, atau VP).',
  side: 'right',
  align: 'center',
}

const STEP_AUDIT: TourStepDefinition = {
  element: '[data-tour="nav-audit"]',
  title: 'Audit & Verifikasi Kriptografi',
  description:
    'Periksa jejak persetujuan permanen dan validasi keaslian dokumen menggunakan tanda tangan HMAC-SHA256.',
  side: 'right',
  align: 'center',
  when: canAccessAudit,
}

const STEP_ADMIN: TourStepDefinition = {
  element: '[data-tour="nav-admin"]',
  title: 'Menu Administrasi',
  description:
    'Kelola struktur divisi, matriks peran dinamis (PBAC), dan akun pengguna sesuai kewenangan administrasi Anda.',
  side: 'right',
  align: 'center',
  when: canAccessAdminMenu,
}

const STEP_NOTIFICATIONS: TourStepDefinition = {
  element: '[data-tour="header-notifications"]',
  panelElement: '[data-tour="header-notifications-panel"]',
  interactivePanel: 'notifications',
  title: 'Notifikasi Real-Time',
  description:
    'Terima pembaruan instan saat ada pengajuan review, persetujuan, atau dokumen baru. Klik ikon lonceng ini untuk melihat daftar notifikasi.',
  side: 'left',
  align: 'start',
}

const STEP_PROFILE: TourStepDefinition = {
  element: '[data-tour="header-profile-trigger"]',
  panelElement: '[data-tour="header-profile-panel"]',
  interactivePanel: 'profile',
  title: 'Menu Profil & Reset Panduan',
  description:
    'Lihat info peran dan divisi Anda, ubah password, atau gunakan Reset Semua Panduan. Klik profil ini untuk membuka menunya.',
  side: 'left',
  align: 'start',
}

const STEP_AI_CHAT: TourStepDefinition = {
  element: '[data-tour="ai-chatbot-fab"]',
  panelElement: '[data-tour="ai-chatbot-panel"]',
  interactivePanel: 'ai-chat',
  title: 'Asisten AI Tanya KMS',
  description:
    'Ajukan pertanyaan seputar isi dokumentasi dan berkas PDF/DOCX sesuai hak akses Anda. Klik tombol ini untuk membuka panel Tanya KMS.',
  side: 'left',
  align: 'end',
}

const STEP_TOUR_TRIGGER: TourStepDefinition = {
  element: '[data-tour="header-tour-trigger"]',
  title: 'Panduan Interaktif Halaman',
  description:
    'Klik tombol ini kapan saja untuk memutar ulang panduan fitur pada halaman yang sedang dibuka.',
  side: 'bottom',
  align: 'end',
}

const GLOBAL_SHELL_STEPS: TourStepDefinition[] = [
  STEP_SIDEBAR,
  STEP_SEARCH,
  STEP_APPROVALS,
  STEP_AUDIT,
  STEP_ADMIN,
  STEP_NOTIFICATIONS,
  STEP_PROFILE,
  STEP_AI_CHAT,
  STEP_TOUR_TRIGGER,
]

export const TOUR_REGISTRY: Record<TourKey, TourStepDefinition[]> = {
  dashboard: [
    STEP_SIDEBAR,
    STEP_SEARCH,
    {
      element: '[data-tour="dashboard-welcome"]',
      title: 'Ringkasan & Status Tugas Anda',
      description:
        'Lihat status persetujuan yang menunggu tindakan Anda serta pintasan langsung ke Approval Inbox atau daftar proyek.',
      side: 'bottom',
      align: 'start',
    },
    {
      element: '[data-tour="dashboard-metrics"]',
      title: 'Metrik Portofolio Sistem',
      description:
        'Pantau jumlah divisi, proyek, aplikasi, tingkat publikasi, dan dokumen terverifikasi sesuai cakupan akses Anda.',
      side: 'bottom',
      align: 'start',
    },
    {
      element: '[data-tour="dashboard-activity"]',
      title: 'Aplikasi & Aktivitas Terbaru',
      description:
        'Akses cepat ke pembaruan aplikasi terkini dan riwayat log persetujuan terakhir.',
      side: 'top',
      align: 'start',
    },
    STEP_APPROVALS,
    STEP_AUDIT,
    STEP_ADMIN,
    STEP_NOTIFICATIONS,
    STEP_PROFILE,
    STEP_AI_CHAT,
    STEP_TOUR_TRIGGER,
  ],

  projects: [
    {
      element: '[data-tour="projects-filter"]',
      title: 'Pencarian & Filter Proyek',
      description: (ctx) =>
        canFilterDivisions(ctx)
          ? 'Cari proyek berdasarkan nama, atau saring berdasarkan divisi terkait untuk mempersempit hasil.'
          : 'Cari proyek berdasarkan nama dengan cepat melalui kolom pencarian ini.',
      side: 'bottom',
      align: 'start',
    },
    {
      element: '[data-tour="projects-create-btn"]',
      title: 'Tambah Proyek Baru',
      description:
        'Daftarkan proyek baru dan tetapkan struktur penanggung jawabnya (PIC Project, Manager, dan VP).',
      side: 'bottom',
      align: 'end',
      when: (ctx) => ctx.isSuperAdmin || ctx.hasPermission('PROJECT_CREATE'),
    },
    {
      element: '[data-tour="projects-grid"]',
      title: 'Direktori Proyek',
      description: (ctx) => {
        if (ctx.isSuperAdmin || ctx.role === 'ROLE_VP') {
          return 'Menampilkan seluruh proyek lintas divisi. Pilih proyek untuk melihat atau mengelola aplikasi di dalamnya.'
        }
        if (ctx.role === 'ROLE_MANAGER') {
          return 'Menampilkan seluruh proyek di dalam divisi Anda. Pilih proyek untuk mengelola detail dan daftar aplikasinya.'
        }
        return 'Daftar proyek yang tampil mengikuti cakupan akses dan penugasan Anda. Pilih proyek untuk membuka aplikasi di dalamnya.'
      },
      side: 'top',
      align: 'start',
    },
  ],

  'project-detail': [
    {
      element: '[data-tour="project-stakeholders"]',
      title: 'Struktur Penanggung Jawab Proyek',
      description:
        'Menampilkan PIC Project, Manager, dan VP yang bertindak sebagai rantai persetujuan bagi seluruh aplikasi di proyek ini.',
      side: 'bottom',
      align: 'start',
    },
    {
      element: '[data-tour="project-create-app-btn"]',
      title: 'Tambah Aplikasi Baru',
      description:
        'Buat entitas aplikasi baru lengkap dengan PIC Lead Developer dan target tier persetujuan; versi awal 1.0.0 (DRAFT) dibuat otomatis.',
      side: 'bottom',
      align: 'end',
      when: (ctx) => ctx.isSuperAdmin || ctx.hasPermission('APPLICATION_CREATE'),
    },
    {
      element: '[data-tour="project-apps-grid"]',
      title: 'Daftar Aplikasi dalam Proyek',
      description:
        'Klik kartu aplikasi untuk membuka detail versi, mengisi 10 seksi dokumentasi, atau memantau status publikasinya.',
      side: 'top',
      align: 'start',
    },
  ],

  'application-detail': [
    {
      element: '[data-tour="app-version-panel"]',
      title: 'Panel Versi & Status Siklus Hidup',
      description: (ctx) =>
        ctx.versionStatus === 'PUBLISHED'
          ? 'Versi ini berstatus PUBLISHED sehingga terkunci (read-only). Pilih versi DRAFT lain jika ada, atau buat versi baru untuk pembaruan.'
          : 'Pilih versi aplikasi yang ingin dilihat. Penyuntingan dilakukan pada versi DRAFT atau REJECTED, sedangkan PUBLISHED bersifat terkunci.',
      side: 'left',
      align: 'start',
    },
    {
      element: '[data-tour="app-members-btn"]',
      title: 'Anggota Aplikasi',
      description: (ctx) =>
        ctx.isSuperAdmin || ctx.appUserAccess?.can_manage_members
          ? 'Kelola daftar anggota pengembang yang diberi akses menyunting dokumentasi pada aplikasi ini.'
          : 'Lihat daftar anggota dan PIC yang tergabung pada aplikasi ini.',
      side: 'bottom',
      align: 'start',
    },
    {
      element: '[data-tour="app-submit-btn"]',
      title: 'Ajukan Review (Submit for Review)',
      description:
        'Kirim dokumentasi versi ini ke antrean persetujuan berjenjang mulai dari PIC hingga target tier aplikasi.',
      side: 'left',
      align: 'center',
      when: (ctx) => Boolean(ctx.canSubmit),
    },
    {
      element: '[data-tour="app-clone-btn"]',
      title: 'Buat Versi Baru (Add New Version)',
      description:
        'Salin seluruh 10 seksi dari versi aktif ke draf versi baru untuk pembaruan berikutnya tanpa mengubah snapshot lama.',
      side: 'left',
      align: 'center',
      when: (ctx) => Boolean(ctx.canCreateNewVersion),
    },
    {
      element: '[data-tour="app-soldes-btn"]',
      title: 'Impor dari SolDes',
      description:
        'Unggah dokumen SolDes (.docx atau .pdf) untuk mengisi 10 seksi dokumentasi KMS secara otomatis.',
      side: 'bottom',
      align: 'end',
      when: (ctx) => Boolean(ctx.isVersionEditable),
    },
    {
      element: '[data-tour="app-autodoc-btn"]',
      title: (ctx) =>
        ctx.isVersionEditable ? 'Generate SDD & UAT' : 'Export SDD & UAT',
      description: (ctx) =>
        ctx.isVersionEditable
          ? 'Susun dokumen SDD & UAT (.docx) dari 10 seksi dokumentasi KMS atau impor analisis dari repository kode.'
          : 'Unduh dokumen SDD & UAT (.docx) langsung dari snapshot versi ini tanpa mengubah data.',
      side: 'bottom',
      align: 'end',
    },
    {
      element: '[data-tour="app-sections-tabs"]',
      title: '10 Seksi Dokumentasi & Verifikasi',
      description:
        'Navigasi antar seksi dokumentasi (About, Information, Links, Roles, Features, Architecture, Tech Stacks, History, Team, Documents) serta tab verifikasi audit bila tersedia.',
      side: 'bottom',
      align: 'start',
    },
    {
      element: '[data-tour="app-mindmap-btn"]',
      title: 'Mindmap Aplikasi',
      description:
        'Lihat visualisasi struktur hubungan pengguna, fitur, teknologi, dan dokumen aplikasi secara langsung.',
      side: 'left',
      align: 'center',
    },
  ],

  approvals: [
    {
      element: '[data-tour="approvals-mode-tabs"]',
      title: 'Filter Antrean Persetujuan',
      description: (ctx) =>
        ctx.isSuperAdmin
          ? 'Beralih antara giliran Anda dan pantauan seluruh versi IN_REVIEW (mode pantauan Super Admin bersifat read-only sesuai strict audit).'
          : 'Lihat daftar dokumen yang sedang menunggu giliran tindakan persetujuan Anda.',
      side: 'bottom',
      align: 'start',
    },
    {
      element: '[data-tour="approvals-list"]',
      title: 'Daftar Dokumen Menunggu Persetujuan',
      description:
        'Buka detail riwayat tanda tangan atau ambil keputusan Setujui / Tolak Revisi pada giliran tier Anda (PIC → PIC Project → Manager → VP).',
      side: 'top',
      align: 'start',
    },
  ],

  audit: [
    {
      element: '[data-tour="audit-filter-tabs"]',
      title: 'Filter Log Persetujuan',
      description:
        'Saring riwayat keputusan berdasarkan seluruh aksi, disetujui, atau ditolak.',
      side: 'bottom',
      align: 'start',
    },
    {
      element: '[data-tour="audit-table"]',
      title: 'Jejak Audit & Verifikasi HMAC-SHA256',
      description:
        'Periksa riwayat persetujuan yang tidak dapat diubah dan jalankan verifikasi kriptografi untuk memastikan isi dokumen belum termodifikasi.',
      side: 'top',
      align: 'start',
    },
  ],

  functions: [
    {
      element: '[data-tour="functions-create-btn"]',
      title: 'Tambah Divisi / Fungsi',
      description:
        'Daftarkan unit organisasi baru sebagai induk dari proyek dan akun pengguna.',
      side: 'bottom',
      align: 'end',
      when: (ctx) => ctx.isSuperAdmin || ctx.hasPermission('FUNCTION_CREATE'),
    },
    {
      element: '[data-tour="functions-table"]',
      title: 'Daftar Divisi & Cakupan Proyek',
      description:
        'Pantau jumlah proyek dan pengguna per divisi serta kelola data master fungsi.',
      side: 'top',
      align: 'start',
    },
  ],

  roles: [
    {
      element: '[data-tour="roles-create-btn"]',
      title: 'Buat Role Baru',
      description:
        'Tambah peran kustom baru beserta matriks izin granuler untuk didelegasikan ke unit kerja.',
      side: 'bottom',
      align: 'end',
      when: (ctx) => ctx.isSuperAdmin || ctx.hasPermission('ROLE_CREATE'),
    },
    {
      element: '[data-tour="roles-table"]',
      title: 'Daftar Peran & Matriks PBAC Dinamis',
      description:
        'Tinjau atau ubah izin setiap peran; perubahan langsung berlaku tanpa perlu restart server.',
      side: 'top',
      align: 'start',
    },
  ],

  users: [
    {
      element: '[data-tour="users-create-btn"]',
      title: 'Tambah Pengguna Baru',
      description:
        'Daftarkan akun karyawan baru beserta peran dan divisi asalnya.',
      side: 'bottom',
      align: 'end',
      when: (ctx) => ctx.isSuperAdmin || ctx.hasPermission('USER_CREATE'),
    },
    {
      element: '[data-tour="users-filters"]',
      title: 'Pencarian & Filter Pengguna',
      description:
        'Saring daftar akun berdasarkan nama, peran, atau divisi terkait.',
      side: 'bottom',
      align: 'start',
    },
    {
      element: '[data-tour="users-table"]',
      title: 'Tabel Akun & Status Aktif',
      description:
        'Kelola detail pengguna, penugasan aplikasi, serta ubah status ACTIVE / INACTIVE secara langsung.',
      side: 'top',
      align: 'start',
    },
  ],

  global: GLOBAL_SHELL_STEPS,
}
