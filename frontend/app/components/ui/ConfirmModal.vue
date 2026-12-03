<script setup lang="ts">
import { AlertTriangle, CheckCircle2, Loader2 } from 'lucide-vue-next'
import BaseModal from '~/components/ui/BaseModal.vue'

const props = withDefaults(
  defineProps<{
    open: boolean
    title: string
    subtitle?: string
    message?: string
    variant?: 'danger' | 'primary' | 'warning'
    confirmLabel?: string
    loadingLabel?: string
    cancelLabel?: string
    loading?: boolean
    confirmDisabled?: boolean
    error?: string
    maxWidth?: 'sm' | 'md'
  }>(),
  {
    subtitle: undefined,
    message: undefined,
    variant: 'danger',
    confirmLabel: 'Ya, Hapus',
    loadingLabel: 'Memproses...',
    cancelLabel: 'Batal',
    loading: false,
    confirmDisabled: false,
    error: '',
    maxWidth: 'md',
  }
)

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'confirm'): void
}>()

const iconWrapperClass = computed(() => {
  if (props.variant === 'primary') return 'bg-emerald-50 text-emerald-600 border border-emerald-100'
  if (props.variant === 'warning') return 'bg-amber-50 text-amber-600 border border-amber-100'
  return 'bg-red-50 text-red-600 border border-red-100'
})

const confirmButtonClass = computed(() => {
  if (props.variant === 'primary') {
    return 'button button-primary text-xs font-semibold flex items-center gap-2 disabled:opacity-50'
  }
  if (props.variant === 'warning') {
    return 'px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-sm transition cursor-pointer flex items-center gap-2 disabled:opacity-50'
  }
  return 'button button-danger text-xs font-semibold flex items-center gap-2 disabled:opacity-50'
})
</script>

<template>
  <BaseModal
    :open="open"
    :max-width="maxWidth"
    :close-disabled="loading"
    body-class="p-6"
    @close="emit('close')"
  >
    <div class="flex items-start gap-3.5 mb-3">
      <div
        class="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
        :class="iconWrapperClass"
      >
        <CheckCircle2 v-if="variant === 'primary'" class="w-5 h-5" />
        <AlertTriangle v-else class="w-5 h-5" />
      </div>
      <div class="min-w-0">
        <h3 class="text-base font-bold text-slate-900">{{ title }}</h3>
        <p v-if="subtitle" class="text-xs text-slate-500 mt-0.5">{{ subtitle }}</p>
      </div>
    </div>

    <div
      v-if="error"
      class="mb-3 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium"
    >
      {{ error }}
    </div>

    <div class="text-xs text-slate-600 leading-relaxed">
      <slot>
        <p v-if="message">{{ message }}</p>
      </slot>
    </div>

    <div class="flex items-center justify-end gap-2.5 pt-4 mt-5 border-t border-slate-100">
      <button
        type="button"
        :disabled="loading"
        class="button button-secondary text-xs cursor-pointer disabled:opacity-50"
        @click="emit('close')"
      >
        {{ cancelLabel }}
      </button>
      <button
        type="button"
        :disabled="loading || confirmDisabled"
        :class="confirmButtonClass"
        @click="emit('confirm')"
      >
        <Loader2 v-if="loading" class="w-3.5 h-3.5 animate-spin" />
        <span>{{ loading ? loadingLabel : confirmLabel }}</span>
      </button>
    </div>
  </BaseModal>
</template>
