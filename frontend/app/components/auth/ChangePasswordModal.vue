<script setup lang="ts">
import { Eye, EyeOff, X, CheckCircle2, Circle, AlertCircle, Loader2 } from 'lucide-vue-next'
import { useFormValidation, validateRequired, validatePasswordComplexity } from '~/composables/useFormValidation'

const props = defineProps<{
  isOpen: boolean
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'success', message: string): void
}>()

const { changePassword } = useAuth()
const {
  errors: fieldErrors,
  setFieldError,
  clearFieldError,
  clearErrors,
  hasErrors,
  applyServerValidationErrors,
} = useFormValidation()

const currentPassword = ref('')
const newPassword = ref('')
const confirmPassword = ref('')

const showCurrentPassword = ref(false)
const showNewPassword = ref(false)
const showConfirmPassword = ref(false)

const isSubmitting = ref(false)
const errorMessage = ref('')

const passwordRules = computed(() => [
  {
    key: 'length',
    label: 'Minimal 8 karakter',
    valid: newPassword.value.length >= 8,
  },
  {
    key: 'upper',
    label: 'Mengandung huruf besar',
    valid: /[A-Z]/.test(newPassword.value),
  },
  {
    key: 'lower',
    label: 'Mengandung huruf kecil',
    valid: /[a-z]/.test(newPassword.value),
  },
  {
    key: 'number',
    label: 'Minimal 1 angka',
    valid: /[0-9]/.test(newPassword.value),
  },
  {
    key: 'special',
    label: 'Minimal 1 karakter spesial (!@#$%^&* dll)',
    valid: /[^A-Za-z0-9]/.test(newPassword.value),
  },
])

const isPasswordStrong = computed(() => passwordRules.value.every((rule) => rule.valid))

const isSameAsCurrent = computed(
  () => Boolean(newPassword.value && currentPassword.value && newPassword.value === currentPassword.value)
)

const isConfirmMismatch = computed(
  () => Boolean(confirmPassword.value && newPassword.value !== confirmPassword.value)
)

const canSubmit = computed(() => {
  return (
    Boolean(currentPassword.value) &&
    isPasswordStrong.value &&
    !isSameAsCurrent.value &&
    newPassword.value === confirmPassword.value &&
    !isSubmitting.value
  )
})

const resetForm = () => {
  currentPassword.value = ''
  newPassword.value = ''
  confirmPassword.value = ''
  showCurrentPassword.value = false
  showNewPassword.value = false
  showConfirmPassword.value = false
  errorMessage.value = ''
  clearErrors()
}

watch(
  () => props.isOpen,
  (open) => {
    if (open) {
      resetForm()
    }
  }
)

const handleClose = () => {
  if (isSubmitting.value) return
  emit('close')
}

const handleSubmit = async () => {
  if (isSubmitting.value) return
  clearErrors()
  errorMessage.value = ''

  const currentErr = validateRequired(currentPassword.value, 'Password saat ini')
  if (currentErr) setFieldError('currentPassword', currentErr)

  const newPassErr = validatePasswordComplexity(newPassword.value, 'Password baru')
  if (newPassErr) {
    setFieldError('newPassword', newPassErr)
  } else if (currentPassword.value && newPassword.value === currentPassword.value) {
    setFieldError('newPassword', 'Password baru tidak boleh sama dengan password saat ini.')
  }

  const confirmErr = validateRequired(confirmPassword.value, 'Konfirmasi password baru')
  if (confirmErr) {
    setFieldError('confirmPassword', confirmErr)
  } else if (newPassword.value !== confirmPassword.value) {
    setFieldError('confirmPassword', 'Konfirmasi password baru tidak cocok.')
  }

  if (hasErrors.value) return

  isSubmitting.value = true

  try {
    const res = await changePassword(currentPassword.value, newPassword.value, confirmPassword.value)
    if (res.success) {
      emit('success', res.message || 'Password berhasil diperbarui.')
      emit('close')
    } else {
      errorMessage.value = res.message || 'Gagal memperbarui password.'
    }
  } catch (err: any) {
    errorMessage.value = applyServerValidationErrors(err)
  } finally {
    isSubmitting.value = false
  }
}
</script>

<template>
  <Teleport to="body">
    <Transition name="kms-modal">
      <div
        v-if="isOpen"
        class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
        @click.self="handleClose"
      >
        <div
          class="kms-modal-panel w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-100"
          role="dialog"
          aria-modal="true"
          aria-labelledby="change-password-title"
        >
        <!-- Header -->
        <div class="flex items-center justify-between border-b border-slate-100 pb-3.5">
          <div>
            <h3 id="change-password-title" class="text-base font-bold text-slate-900">
              Ganti Password
            </h3>
            <p class="mt-0.5 text-xs text-slate-500">
              Perbarui password akun Anda secara berkala untuk menjaga keamanan.
            </p>
          </div>
          <button
            type="button"
            @click="handleClose"
            :disabled="isSubmitting"
            class="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer disabled:opacity-50"
            aria-label="Tutup modal"
          >
            <X class="w-4 h-4" />
          </button>
        </div>

        <!-- Error Banner -->
        <div
          v-if="errorMessage"
          class="mt-4 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
        >
          <AlertCircle class="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
          <span>{{ errorMessage }}</span>
        </div>

        <!-- Form -->
        <form novalidate @submit.prevent="handleSubmit" class="mt-4 space-y-4">
          <!-- Current Password -->
          <div>
            <label for="current-password" class="block text-xs font-semibold text-slate-700 mb-1.5">
              Password Saat Ini <span class="text-red-500">*</span>
            </label>
            <div class="relative">
              <input
                id="current-password"
                v-model="currentPassword"
                :type="showCurrentPassword ? 'text' : 'password'"
                autocomplete="current-password"
                placeholder="Masukkan password saat ini"
                @input="clearFieldError('currentPassword')"
                class="w-full rounded-xl border bg-slate-50 pl-3.5 pr-10 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 outline-none focus:bg-white transition"
                :class="fieldErrors.currentPassword ? 'border-red-400 focus:border-red-500' : 'border-slate-200/80 focus:border-[#0066b3]'"
              />
              <button
                type="button"
                @click="showCurrentPassword = !showCurrentPassword"
                class="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 transition cursor-pointer"
                :aria-label="showCurrentPassword ? 'Sembunyikan password saat ini' : 'Tampilkan password saat ini'"
              >
                <EyeOff v-if="showCurrentPassword" class="w-4 h-4" />
                <Eye v-else class="w-4 h-4" />
              </button>
            </div>
            <p v-if="fieldErrors.currentPassword" class="mt-1.5 text-[11px] font-medium text-red-600">
              {{ fieldErrors.currentPassword }}
            </p>
          </div>

          <!-- New Password -->
          <div>
            <label for="new-password" class="block text-xs font-semibold text-slate-700 mb-1.5">
              Password Baru <span class="text-red-500">*</span>
            </label>
            <div class="relative">
              <input
                id="new-password"
                v-model="newPassword"
                :type="showNewPassword ? 'text' : 'password'"
                autocomplete="new-password"
                placeholder="Masukkan password baru"
                @input="clearFieldError('newPassword')"
                class="w-full rounded-xl border bg-slate-50 pl-3.5 pr-10 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 outline-none focus:bg-white transition"
                :class="(fieldErrors.newPassword || isSameAsCurrent) ? 'border-red-400 focus:border-red-500' : 'border-slate-200/80 focus:border-[#0066b3]'"
              />
              <button
                type="button"
                @click="showNewPassword = !showNewPassword"
                class="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 transition cursor-pointer"
                :aria-label="showNewPassword ? 'Sembunyikan password baru' : 'Tampilkan password baru'"
              >
                <EyeOff v-if="showNewPassword" class="w-4 h-4" />
                <Eye v-else class="w-4 h-4" />
              </button>
            </div>

            <p v-if="fieldErrors.newPassword || isSameAsCurrent" class="mt-1.5 text-[11px] font-medium text-red-600">
              {{ fieldErrors.newPassword || 'Password baru tidak boleh sama dengan password saat ini.' }}
            </p>

            <!-- 5-Point Password Complexity Checklist -->
            <ul class="mt-2.5 space-y-1.5">
              <li
                v-for="rule in passwordRules"
                :key="rule.key"
                class="flex items-center gap-2 text-[11px] transition-colors"
                :class="rule.valid ? 'text-[#00a859] font-medium' : 'text-slate-500'"
              >
                <CheckCircle2 v-if="rule.valid" class="w-3.5 h-3.5 shrink-0 text-[#00a859]" />
                <Circle v-else class="w-3.5 h-3.5 shrink-0 text-slate-300" />
                <span>{{ rule.label }}</span>
              </li>
            </ul>
          </div>

          <!-- Confirm New Password -->
          <div>
            <label for="confirm-password" class="block text-xs font-semibold text-slate-700 mb-1.5">
              Konfirmasi Password Baru <span class="text-red-500">*</span>
            </label>
            <div class="relative">
              <input
                id="confirm-password"
                v-model="confirmPassword"
                :type="showConfirmPassword ? 'text' : 'password'"
                autocomplete="new-password"
                placeholder="Masukkan ulang password baru"
                @input="clearFieldError('confirmPassword')"
                class="w-full rounded-xl border bg-slate-50 pl-3.5 pr-10 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 outline-none focus:bg-white transition"
                :class="(fieldErrors.confirmPassword || isConfirmMismatch) ? 'border-red-400 focus:border-red-500' : 'border-slate-200/80 focus:border-[#0066b3]'"
              />
              <button
                type="button"
                @click="showConfirmPassword = !showConfirmPassword"
                class="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 transition cursor-pointer"
                :aria-label="showConfirmPassword ? 'Sembunyikan konfirmasi password' : 'Tampilkan konfirmasi password'"
              >
                <EyeOff v-if="showConfirmPassword" class="w-4 h-4" />
                <Eye v-else class="w-4 h-4" />
              </button>
            </div>
            <p v-if="fieldErrors.confirmPassword || isConfirmMismatch" class="mt-1.5 text-[11px] font-medium text-red-600">
              {{ fieldErrors.confirmPassword || 'Konfirmasi password baru tidak cocok.' }}
            </p>
          </div>

          <!-- Actions -->
          <div class="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
            <button
              type="button"
              @click="handleClose"
              :disabled="isSubmitting"
              class="flex-1 rounded-xl border border-slate-200 bg-slate-100 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-200/80 transition cursor-pointer disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              :disabled="isSubmitting"
              class="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#0066b3] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#005291] transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Loader2 v-if="isSubmitting" class="w-3.5 h-3.5 animate-spin" />
              <span>{{ isSubmitting ? 'Menyimpan...' : 'Simpan' }}</span>
            </button>
          </div>
        </form>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
