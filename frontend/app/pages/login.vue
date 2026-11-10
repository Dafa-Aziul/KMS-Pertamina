<script setup lang="ts">
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
} from 'lucide-vue-next'
import KmsHeroAnimation from '~/components/auth/KmsHeroAnimation.vue'

definePageMeta({
  layout: false,
})

const email = ref('admin@kms.local')
const password = ref('AdminPassword123!')
const rememberMe = ref(true)
const showPassword = ref(false)
const errorMessage = ref('')
const sessionNotice = ref('')
const isLoading = ref(false)

const { user, login } = useAuth()

onMounted(() => {
  if (user.value) {
    navigateTo('/')
  }
})

const handleLogin = async () => {
  errorMessage.value = ''
  isLoading.value = true

  try {
    const res = await login(email.value, password.value)
    if (res.success) {
      await navigateTo('/')
    }
  } catch (err: any) {
    if (err.code === 'ACCOUNT_DEACTIVATED') {
      errorMessage.value = 'Akun Anda sedang dinonaktifkan oleh administrator. Hubungi tim IT Digital Pertamina.'
    } else {
      errorMessage.value = err.message || 'Login gagal. Periksa kembali email dan kata sandi Anda.'
    }
  } finally {
    isLoading.value = false
  }
}

// Quick autofill helper
const selectPersona = (userEmail: string, userPass: string) => {
  email.value = userEmail
  password.value = userPass
  errorMessage.value = ''
}
</script>

<template>
  <div class="min-h-screen w-full flex flex-col justify-between p-4 sm:p-8 lg:p-10 relative overflow-x-hidden select-none">
    <!-- REALISTIC SOFT BLURRED PERTAMINA SPBU & REFINERY BACKGROUND (Matching Image 3) -->
    <div class="fixed inset-0 pointer-events-none overflow-hidden -z-10 bg-[#F5F8FC]">
      <img
        src="/images/kms-login-bg.jpg"
        alt="Pertamina Facility Background"
        class="w-full h-full object-cover scale-[1.02] select-none"
      />
      <!-- Soft ambient luminous wash for crisp contrast and elegance -->
      <div class="absolute inset-0 bg-white/20 backdrop-brightness-[1.02]" />
    </div>

    <!-- MAIN TWO-COLUMN CONTENT GRID -->
    <main class="w-full max-w-7xl mx-auto my-auto z-10 py-2 sm:py-4">
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
        <!-- LEFT COLUMN: Headline & Login Card -->
        <div class="order-2 lg:order-1 lg:col-span-5 flex flex-col justify-center">
          <div class="mb-5 flex items-center gap-3.5">
            <div class="w-12 h-12 rounded-2xl bg-white shadow-sm border border-slate-200/80 flex items-center justify-center p-1 shrink-0">
              <img src="/images/kms-icon.png" alt="Logo KMS Pertamina" class="w-full h-full object-contain" />
            </div>
            <div>
              <h1 class="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight leading-tight">
                Selamat datang di <span class="text-[#0066b3]">KMS</span>
              </h1>
              <p class="text-xs font-semibold text-slate-500">
                Knowledge Management System
              </p>
            </div>
          </div>

          <!-- Solid White Card with Soft Shadow -->
          <div class="bg-white p-7 sm:p-9 rounded-3xl shadow-[0_12px_40px_rgba(7,43,94,0.06)] border border-slate-200/80 w-full animate-fade-in">
            <div class="mb-5">
              <h2 class="text-xl font-bold text-slate-900 tracking-tight leading-tight">Masuk</h2>
              <p class="text-xs text-slate-500 mt-1">Silahkan masuk menggunakan akun korporat Anda.</p>
            </div>

            <!-- Alert / Error Banner -->
            <div
              v-if="errorMessage"
              class="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium leading-relaxed flex items-start gap-2"
            >
              <span class="font-bold text-red-600 shrink-0">!</span>
              <span>{{ errorMessage }}</span>
            </div>

            <!-- Session Notice Banner -->
            <div
              v-else-if="sessionNotice"
              class="mb-4 p-3 rounded-xl bg-amber-50 border border-amber-200/80 text-amber-900 text-xs font-medium leading-relaxed"
            >
              {{ sessionNotice }}
            </div>

            <!-- Form Fields -->
            <form @submit.prevent="handleLogin" class="space-y-4">
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1.5">
                  Email
                </label>
                <div class="relative flex items-center">
                  <Mail class="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
                  <input
                    v-model="email"
                    type="email"
                    required
                    placeholder="nama@kms.local"
                    class="w-full h-11 pl-10 pr-4 rounded-xl bg-slate-50 border border-slate-200/80 text-slate-800 text-xs font-medium outline-none transition focus:border-[#0066b3] focus:bg-white focus:ring-4 focus:ring-blue-500/10 placeholder:text-slate-400"
                  />
                </div>
              </div>

              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1.5">
                  Kata Sandi
                </label>
                <div class="relative flex items-center">
                  <Lock class="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
                  <input
                    v-model="password"
                    :type="showPassword ? 'text' : 'password'"
                    required
                    placeholder="Masukkan password"
                    class="w-full h-11 pl-10 pr-11 rounded-xl bg-slate-50 border border-slate-200/80 text-slate-800 text-xs font-medium outline-none transition focus:border-[#0066b3] focus:bg-white focus:ring-4 focus:ring-blue-500/10 font-mono"
                  />
                  <button
                    type="button"
                    @click="showPassword = !showPassword"
                    class="absolute right-3.5 text-slate-400 hover:text-slate-600 transition cursor-pointer"
                    tabindex="-1"
                  >
                    <EyeOff v-if="showPassword" class="w-4 h-4" />
                    <Eye v-else class="w-4 h-4" />
                  </button>
                </div>
              </div>

              <!-- Remember Me & Forgot Password -->
              <div class="flex items-center justify-between text-xs pt-1">
                <label class="flex items-center gap-2 cursor-pointer text-slate-600 hover:text-slate-800">
                  <input
                    v-model="rememberMe"
                    type="checkbox"
                    class="rounded text-[#0066b3] focus:ring-[#0066b3] w-3.5 h-3.5"
                  />
                  <span class="text-[11px] font-semibold">Ingat saya</span>
                </label>

                <span class="text-[11px] font-semibold text-[#0066b3] hover:underline cursor-pointer">
                  Lupa password?
                </span>
              </div>

              <!-- Primary Action Button -->
              <button
                type="submit"
                :disabled="isLoading"
                class="w-full mt-2 py-3 px-4 rounded-xl bg-[#0066b3] hover:bg-[#005494] active:scale-[0.99] text-white font-bold text-xs shadow-md shadow-blue-600/20 transition disabled:opacity-60 cursor-pointer flex items-center justify-center gap-2"
              >
                <span v-if="isLoading">Memproses Masuk...</span>
                <span v-else class="flex items-center gap-1.5">
                  <span>Masuk</span>
                  <ArrowRight class="w-3.5 h-3.5" />
                </span>
              </button>
            </form>

            <!-- Quick Test Credentials Helper -->
            <div class="mt-6 pt-5 border-t border-slate-100 flex items-center justify-between">
              <span class="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                Akun Pengujian
              </span>
              <button
                type="button"
                @click="selectPersona('admin@kms.local', 'AdminPassword123!')"
                class="text-[11px] font-mono text-[#0066b3] hover:underline cursor-pointer"
              >
                admin@kms.local
              </button>
            </div>
          </div>
        </div>

        <!-- RIGHT COLUMN: Official 3D KMS Hero Animation (Crisp Transparent PNG) -->
        <div class="order-1 lg:order-2 lg:col-span-7 flex items-center justify-center">
          <KmsHeroAnimation />
        </div>
      </div>
    </main>

    <!-- FOOTER COPYRIGHT BAR -->
    <footer class="text-center text-xs text-slate-400 font-medium py-3 z-10 shrink-0">
      &copy; 2026 PT Pertamina Patra Niaga
    </footer>
  </div>
</template>

<style scoped>
/* Ultra-subtle slow ambient floating for background blur */
@keyframes ambientShift1 {
  0%, 100% {
    transform: translate(0, 0) scale(1);
  }
  50% {
    transform: translate(-12px, 10px) scale(1.03);
  }
}

@keyframes ambientShift2 {
  0%, 100% {
    transform: translate(0, 0) scale(1);
  }
  50% {
    transform: translate(10px, -12px) scale(1.04);
  }
}

@keyframes ambientShift3 {
  0%, 100% {
    transform: translate(0, 0) scale(1);
  }
  50% {
    transform: translate(8px, 8px) scale(0.97);
  }
}

.animate-ambient-1 {
  animation: ambientShift1 18s ease-in-out infinite;
}

.animate-ambient-2 {
  animation: ambientShift2 16s ease-in-out infinite;
}

.animate-ambient-3 {
  animation: ambientShift3 20s ease-in-out infinite;
}

.animate-fade-in {
  animation: fadeIn 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards;
}

@keyframes fadeIn {
  from {
    opacity: 0;
    transform: translateY(6px);
  }
  to {
    opacity: 1;
  }
}

/* Accessibility: Respect Reduced Motion Preferences */
@media (prefers-reduced-motion: reduce) {
  .animate-ambient-1,
  .animate-ambient-2,
  .animate-ambient-3,
  .animate-fade-in {
    animation: none !important;
    transform: none !important;
  }
}
</style>
