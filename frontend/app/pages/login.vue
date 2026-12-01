<script setup lang="ts">
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  Loader2,
  CheckCircle2,
} from 'lucide-vue-next'
import KmsHeroAnimation from '~/components/auth/KmsHeroAnimation.vue'
import { useFormValidation, validateEmail, validateMinMax } from '~/composables/useFormValidation'

definePageMeta({
  layout: false,
})

const isDev = import.meta.dev
const email = ref('')
const password = ref('')
const rememberMe = ref(true)
const showPassword = ref(false)
const errorMessage = ref('')
const sessionNotice = ref('')
const isSubmitting = ref(false)
const isSuccess = ref(false)

const { user, isChecking, login } = useAuth()
const {
  errors: fieldErrors,
  setFieldError,
  clearFieldError,
  clearErrors,
  hasErrors,
  applyServerValidationErrors,
} = useFormValidation()

watch(
  [user, isChecking],
  ([currentUser, checking]) => {
    if (!checking && currentUser) {
      navigateTo('/dashboard', { replace: true })
    }
  },
  { immediate: true }
)

const handleLogin = async () => {
  // Prevent duplicate concurrent submissions or repeated clicks
  if (isSubmitting.value || isSuccess.value) return

  clearErrors()
  errorMessage.value = ''

  const cleanEmail = email.value.trim()
  const cleanPass = password.value

  const emailErr = validateEmail(cleanEmail, true)
  if (emailErr) setFieldError('email', emailErr)

  const passErr = validateMinMax(cleanPass, 'Kata sandi', 6, undefined, true)
  if (passErr) setFieldError('password', passErr)

  if (hasErrors.value) return

  isSubmitting.value = true

  try {
    const res = await login(cleanEmail, cleanPass)
    if (res.success) {
      isSuccess.value = true
      // Keep isSubmitting & isSuccess active to prevent any state flash or layout glitch during page transition
      await navigateTo('/dashboard', { replace: true })
      return
    }
  } catch (err: any) {
    if (err.code === 'ACCOUNT_DEACTIVATED') {
      errorMessage.value = 'Akun Anda sedang dinonaktifkan oleh administrator. Hubungi tim IT Digital Pertamina.'
    } else {
      errorMessage.value = applyServerValidationErrors(err) || 'Login gagal. Periksa kembali email dan kata sandi Anda.'
    }
    isSubmitting.value = false
  }
}

// Quick autofill helper
const selectPersona = (userEmail: string, userPass: string) => {
  if (isSubmitting.value || isSuccess.value) return
  email.value = userEmail
  password.value = userPass
  clearErrors()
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
          <div class="mb-5">
            <h1 class="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight leading-tight">
              Selamat datang di <span class="text-[#0066b3]">KMS</span>
            </h1>
            <p class="text-xs font-semibold text-slate-500">
              Knowledge Management System
            </p>
          </div>

          <!-- Solid White Card with Soft Shadow -->
          <div class="bg-white p-7 sm:p-9 rounded-3xl shadow-[0_12px_40px_rgba(7,43,94,0.06)] border border-slate-200/80 w-full animate-fade-in">
            <div class="mb-5">
              <h2 class="text-xl font-bold text-slate-900 tracking-tight leading-tight">Masuk</h2>
              <p class="text-xs text-slate-500 mt-1">Silahkan masuk menggunakan akun korporat Anda.</p>
            </div>

            <!-- Alert / Error Banner with Smooth Transition -->
            <Transition
              enter-active-class="transition duration-200 ease-out"
              enter-from-class="opacity-0 -translate-y-1 scale-98"
              enter-to-class="opacity-100 translate-y-0 scale-100"
              leave-active-class="transition duration-150 ease-in"
              leave-from-class="opacity-100 translate-y-0 scale-100"
              leave-to-class="opacity-0 -translate-y-1 scale-98"
            >
              <div
                v-if="errorMessage"
                class="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium leading-relaxed flex items-start justify-between gap-2 shadow-xs"
              >
                <div class="flex items-start gap-2 min-w-0">
                  <span class="font-bold text-red-600 shrink-0 mt-0.5">!</span>
                  <span class="break-words">{{ errorMessage }}</span>
                </div>
                <button
                  type="button"
                  @click="errorMessage = ''"
                  class="text-red-400 hover:text-red-700 text-xs font-bold px-1 cursor-pointer shrink-0"
                  title="Tutup pesan"
                >
                  &times;
                </button>
              </div>

              <!-- Session Notice Banner -->
              <div
                v-else-if="sessionNotice"
                class="mb-4 p-3 rounded-xl bg-amber-50 border border-amber-200/80 text-amber-900 text-xs font-medium leading-relaxed"
              >
                {{ sessionNotice }}
              </div>
            </Transition>

            <!-- Form Fields (PREMCO Character) -->
            <form novalidate @submit.prevent="handleLogin" class="space-y-4">
              <div>
                <label class="block text-sm font-semibold text-slate-700 mb-1.5">
                  Email
                </label>
                <div class="relative flex items-center">
                  <Mail class="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
                  <input
                    v-model="email"
                    type="email"
                    :disabled="isSubmitting || isSuccess"
                    placeholder="nama@kms.local"
                    @input="clearFieldError('email')"
                    class="w-full h-11 pl-10 pr-4 rounded-xl bg-slate-50 border text-slate-800 text-sm font-medium outline-none transition focus:bg-white focus:ring-4 placeholder:text-slate-400 disabled:opacity-75 disabled:bg-slate-100"
                    :class="fieldErrors.email ? 'border-red-400 focus:border-red-500 focus:ring-red-500/10' : 'border-slate-200/80 focus:border-[#0066b3] focus:ring-blue-500/10'"
                  />
                </div>
                <p v-if="fieldErrors.email" class="mt-1.5 text-[11px] font-medium text-red-600">
                  {{ fieldErrors.email }}
                </p>
              </div>

              <div>
                <label class="block text-sm font-semibold text-slate-700 mb-1.5">
                  Kata Sandi
                </label>
                <div class="relative flex items-center">
                  <Lock class="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
                  <input
                    v-model="password"
                    :type="showPassword ? 'text' : 'password'"
                    :disabled="isSubmitting || isSuccess"
                    placeholder="Masukkan password"
                    @input="clearFieldError('password')"
                    class="w-full h-11 pl-10 pr-11 rounded-xl bg-slate-50 border text-slate-800 text-sm font-medium outline-none transition focus:bg-white focus:ring-4 font-mono disabled:opacity-75 disabled:bg-slate-100"
                    :class="fieldErrors.password ? 'border-red-400 focus:border-red-500 focus:ring-red-500/10' : 'border-slate-200/80 focus:border-[#0066b3] focus:ring-blue-500/10'"
                  />
                  <button
                    type="button"
                    @click="showPassword = !showPassword"
                    :disabled="isSubmitting || isSuccess"
                    class="absolute right-3.5 text-slate-400 hover:text-slate-600 transition cursor-pointer disabled:opacity-40"
                    tabindex="-1"
                  >
                    <EyeOff v-if="showPassword" class="w-4 h-4" />
                    <Eye v-else class="w-4 h-4" />
                  </button>
                </div>
                <p v-if="fieldErrors.password" class="mt-1.5 text-[11px] font-medium text-red-600">
                  {{ fieldErrors.password }}
                </p>
              </div>

              <!-- Remember Me & Forgot Password -->
              <div class="flex items-center justify-between text-xs pt-1">
                <label class="flex items-center gap-2 cursor-pointer text-slate-600 hover:text-slate-800">
                  <input
                    v-model="rememberMe"
                    type="checkbox"
                    :disabled="isSubmitting || isSuccess"
                    class="rounded text-[#0066b3] focus:ring-[#0066b3] w-4 h-4 disabled:opacity-50"
                  />
                  <span class="text-xs font-semibold">Ingat saya</span>
                </label>

                <span class="text-xs font-semibold text-[#0066b3] hover:underline cursor-pointer">
                  Lupa password?
                </span>
              </div>

              <!-- Primary Action Button with Fixed Height and Smooth Micro-interactions -->
              <button
                type="submit"
                :disabled="isSubmitting || isSuccess"
                class="w-full mt-2 h-11 px-4 rounded-xl text-white font-bold text-sm shadow-md transition-all duration-200 flex items-center justify-center gap-2 select-none"
                :class="[
                  isSuccess
                    ? 'bg-emerald-600 hover:bg-emerald-600 shadow-emerald-600/20 cursor-default'
                    : isSubmitting
                    ? 'bg-[#0066b3] opacity-85 shadow-blue-600/20 cursor-not-allowed pointer-events-none'
                    : 'bg-[#0066b3] hover:bg-[#005494] active:scale-[0.99] shadow-blue-600/20 cursor-pointer'
                ]"
              >
                <!-- 1. Success State -->
                <span v-if="isSuccess" class="inline-flex items-center gap-1.5 transition-all duration-150">
                  <CheckCircle2 class="w-4 h-4 text-white shrink-0" />
                  <span>Berhasil, mengalihkan...</span>
                </span>

                <!-- 2. Submitting / Loading State -->
                <span v-else-if="isSubmitting" class="inline-flex items-center gap-2 transition-all duration-150">
                  <Loader2 class="w-4 h-4 text-white shrink-0 animate-spin" />
                  <span>Memverifikasi akun...</span>
                </span>

                <!-- 3. Default State -->
                <span v-else class="inline-flex items-center gap-1.5 transition-all duration-150">
                  <span>Masuk</span>
                  <ArrowRight class="w-3.5 h-3.5 shrink-0" />
                </span>
              </button>
            </form>

            <!-- Quick Test Credentials Helper (dev only) -->
            <div v-if="isDev" class="mt-6 pt-5 border-t border-slate-100 flex items-center justify-between">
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
