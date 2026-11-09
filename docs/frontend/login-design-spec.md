# 🏢 Bedah Desain Login Premco & Spesifikasi Implementasi KMS Pertamina

Dokumen ini membedah arsitektur visual dan interaksi dari halaman login **Premco (PT Pertamina Patra Niaga)** serta panduan implementasinya ke dalam project **KMS Pertamina (Vue 3 / Nuxt 4 & Tailwind CSS)**.

---

## 1. Bedah Elemen UI/UX Desain Premco

```
┌────────────────────────────────────────────────────────────────────────┐
│  Selamat datang di [Brand]                                              │
│  [Sub-judul / Tagline Sistem]                                          │
│                                                                        │
│  ┌───────────────────────────────┐     ┌────────────────────────────┐  │
│  │ [Logo] Brand Name             │     │                            │  │
│  │                               │     │                            │  │
│  │ Masuk                         │     │      3D Illustration       │  │
│  │ [ Alert: Sesi habis ]         │     │     Karakter Pertamina     │  │
│  │                               │     │      & SPBU Digital        │  │
│  │ Email: [____________________] │     │                            │  │
│  │ Password: [ 🔒 ********* 👁️ ] │     │                            │  │
│  │                               │     │                            │  │
│  │ [      Tombol Masuk       ]   │     │                            │  │
│  └───────────────────────────────┘     └────────────────────────────┘  │
│                                                                        │
│            © 2026 | PT Pertamina Patra Niaga / KMS                      │
└────────────────────────────────────────────────────────────────────────┘
```

### A. Kekuatan Desain (Strengths)
1. **Hierarki Visual 2-Kolom yang Seimbang**:
   - Sisi kiri fokus pada aksi pengguna (login), sedangkan sisi kanan memberikan identitas emosional dan visual brand.
   - Header berada di luar card ("Selamat datang di **Premco**"), memberikan napas (*whitespace*) yang lega dan tidak sesak.
2. **Karakter Brand yang Kuat (Corporate Identity)**:
   - Warna merah utama Pertamina (`#C8102E` / `#BE123C`) digunakan secara terukur pada CTA utama dan penekanan teks judul.
   - Kehadiran ilustrasi 3D petugas SPBU Pertamina langsung menegaskan bahwa ini sistem resmi korporat.
3. **Feedback User yang Jelas**:
   - Banner notifikasi kuning lembut (*amber warning*) memberikan konteks yang jelas (*"Sesi Anda telah habis. Silakan masuk kembali"*).
   - Input password dilengkapi indikator icon gembok di kiri dan toggle show/hide mata di kanan.
4. **Input Field Friendly**:
   - Menggunakan background input abu-kebiruan lembut (`#f0f4f9` / `bg-slate-100/70`) tanpa border hitam pekat, membuat mata nyaman saat mengetik.

---

## 2. Adaptasi Khusus untuk KMS Pertamina (D-Insights)

Untuk sistem **Knowledge Management System (KMS)**, kita dapat mengadopsi struktur layout ini dengan beberapa penyesuaian konteks:

| Elemen | Desain Referensi (Premco) | Adaptasi untuk KMS Pertamina |
|---|---|---|
| **Judul Utama** | "Selamat datang di **Premco**" | "Selamat datang di **KMS Pertamina**" |
| **Tagline** | Preventive & Corrective Maintenance | Enterprise Architecture & Knowledge Management Platform |
| **Aksen Warna** | Pertamina Red Dominant | Dual-tone resmi: **Pertamina Red (`#C8102E`)** atau **Pertamina Blue (`#0066B3`)** |
| **Aset Visual Kanan** | Karakter Petugas SPBU 3D | Ilustrasi 3D Arsitektur Data / Cloud Documentation / Digital Engineer Pertamina |
| **Input Fields** | Email & Password | Email Korporat (`@kms.local` / `@pertamina.com`) & Password dengan show/hide |
| **Footer** | © PREMCO 2026 \| PT Pertamina Patra Niaga | © KMS 2026 \| PT Pertamina Patra Niaga |

---

## 3. Spesifikasi Teknis Kode (Nuxt 4 + Tailwind CSS)

Berikut kode komponen siap pakai yang mengadopsi 1:1 layout Premco di atas untuk file `frontend/app/pages/login.vue`:

```vue
<script setup lang="ts">
const email = ref('admin@kms.local')
const password = ref('AdminPassword123!')
const showPassword = ref(false)
const errorMessage = ref('')
const sessionNotice = ref('Silakan masuk menggunakan akun korporat Anda.')
const isLoading = ref(false)

const { login } = useAuth()

const handleLogin = async () => {
  errorMessage.value = ''
  isLoading.value = true

  try {
    const res = await login(email.value, password.value)
    if (res.success) {
      await navigateTo('/')
    }
  } catch (err: any) {
    errorMessage.value = err.message || 'Login gagal, periksa email dan kata sandi Anda.'
  } finally {
    isLoading.value = false
  }
}
</script>

<template>
  <div class="min-h-screen w-full flex flex-col justify-between p-6 sm:p-10 bg-[#f8fafc] relative overflow-hidden">
    <!-- Ambient Background Blur (Anti-slop subtle gradient) -->
    <div class="absolute -top-32 -left-32 w-96 h-96 bg-red-100/40 rounded-full blur-3xl pointer-events-none" />
    <div class="absolute -bottom-32 -right-32 w-96 h-96 bg-blue-100/40 rounded-full blur-3xl pointer-events-none" />

    <div class="max-w-6xl w-full mx-auto my-auto z-10">
      <!-- Top Headline -->
      <div class="mb-8">
        <h1 class="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
          Selamat datang di <span class="text-[#c8102e]">KMS</span>
        </h1>
        <p class="text-sm font-medium text-slate-500 mt-1">
          Knowledge Management & Enterprise Architecture System
        </p>
      </div>

      <!-- Main Split Grid -->
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
        <!-- Left: Form Card -->
        <div class="lg:col-span-5 bg-white p-8 sm:p-10 rounded-3xl shadow-[0_10px_35px_rgba(0,0,0,0.05)] border border-slate-100">
          <!-- Card Brand -->
          <div class="flex items-center gap-3 mb-6">
            <div class="w-9 h-9 rounded-xl bg-[#c8102e] text-white flex items-center justify-center font-black text-sm shadow-md shadow-red-500/20">
              Di
            </div>
            <span class="text-lg font-bold text-slate-800 tracking-tight">KMS Pertamina</span>
          </div>

          <h2 class="text-xl font-bold text-slate-900 mb-4">Masuk</h2>

          <!-- Alert / Session Notice -->
          <div
            v-if="errorMessage"
            class="mb-4 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium leading-relaxed"
          >
            {{ errorMessage }}
          </div>
          <div
            v-else-if="sessionNotice"
            class="mb-5 p-3.5 rounded-xl bg-amber-50/80 border border-amber-200/80 text-amber-900 text-xs font-medium leading-relaxed"
          >
            {{ sessionNotice }}
          </div>

          <!-- Form -->
          <form @submit.prevent="handleLogin" class="space-y-4">
            <div>
              <label class="block text-xs font-semibold text-slate-600 mb-1.5">Email</label>
              <input
                v-model="email"
                type="email"
                required
                placeholder="admin@pertamina.com"
                class="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-200/80 text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-[#c8102e] focus:bg-white transition"
              />
            </div>

            <div>
              <label class="block text-xs font-semibold text-slate-600 mb-1.5">Password</label>
              <div class="relative">
                <input
                  v-model="password"
                  :type="showPassword ? 'text' : 'password'"
                  required
                  placeholder="••••••••"
                  class="w-full px-4 py-3 pr-11 rounded-xl bg-slate-50 border border-slate-200/80 text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-[#c8102e] focus:bg-white transition"
                />
                <button
                  type="button"
                  @click="showPassword = !showPassword"
                  class="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs font-medium p-1 transition"
                >
                  {{ showPassword ? 'Tutup' : 'Lihat' }}
                </button>
              </div>
            </div>

            <button
              type="submit"
              :disabled="isLoading"
              class="w-full mt-2 py-3.5 px-4 rounded-xl bg-[#c8102e] hover:bg-[#a60d26] active:scale-[0.99] text-white font-bold text-sm shadow-lg shadow-red-600/25 transition disabled:opacity-60"
            >
              <span v-if="isLoading">Memproses...</span>
              <span v-else>Masuk</span>
            </button>
          </form>
        </div>

        <!-- Right: 3D / Brand Visual Column -->
        <div class="hidden lg:flex lg:col-span-7 justify-center items-center">
          <div class="relative w-full max-w-lg aspect-square flex items-center justify-center">
            <!-- Tempat gambar 3D Premco / Asset KMS -->
            <img
              src="/illustration-login.png"
              alt="Pertamina Enterprise Documentation"
              class="max-h-[460px] object-contain drop-shadow-2xl"
              onerror="this.style.display='none'"
            />
          </div>
        </div>
      </div>
    </div>

    <!-- Footer Copyright -->
    <footer class="text-center text-xs text-slate-400 font-medium py-4 z-10">
      © KMS 2026 | PT Pertamina Patra Niaga
    </footer>
  </div>
</template>
```

---

## 4. Checklist Penerapan Aturan Anti-Slop pada Desain Ini

* [x] **Tidak ada gradasi biru-ungu klise AI**: Menggunakan warna solid Pertamina Red (`#C8102E`) dengan background netral (`#F8FAFC`).
* [x] **Radius terkontrol**: Card menggunakan `rounded-3xl` yang tegas, tombol dan input menggunakan `rounded-xl`. Tidak ada bentuk kapsul (pill) berlebihan.
* [x] **Copywriting manusiawi**: Bahasa lugas (*"Masuk"*, *"Silakan masuk menggunakan akun korporat Anda"*), bebas kata puitis AI.
* [x] **Kontras teks accessible**: Rasio kontras teks label slate-600 dan tombol putih di atas merah memenuhi standar WCAG AA.
