<script setup lang="ts">
import { X } from 'lucide-vue-next'

const props = withDefaults(
  defineProps<{
    open: boolean
    maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl'
    title?: string
    subtitle?: string
    closeDisabled?: boolean
    bodyClass?: string
  }>(),
  {
    maxWidth: 'md',
    title: undefined,
    subtitle: undefined,
    closeDisabled: false,
    bodyClass: undefined,
  }
)

const emit = defineEmits<{
  (e: 'close'): void
}>()

const slots = useSlots()

const MAX_WIDTH_CLASS: Record<'sm' | 'md' | 'lg' | 'xl' | '2xl', string> = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-xl',
  '2xl': 'max-w-2xl',
}

const maxWidthClass = computed(() => MAX_WIDTH_CLASS[props.maxWidth] || 'max-w-md')

const hasHeader = computed(() => Boolean(slots.header || props.title))
const resolvedBodyClass = computed(() => {
  if (props.bodyClass) return props.bodyClass
  return hasHeader.value || Boolean(slots.footer) ? 'px-6 py-4' : 'p-6'
})

const handleClose = () => {
  if (props.closeDisabled) return
  emit('close')
}

const onKeyDown = (event: KeyboardEvent) => {
  if (event.key === 'Escape' && props.open && !props.closeDisabled) {
    event.preventDefault()
    emit('close')
  }
}

watch(
  () => props.open,
  (isOpen) => {
    if (typeof window === 'undefined') return
    window.removeEventListener('keydown', onKeyDown)
    if (isOpen) {
      window.addEventListener('keydown', onKeyDown)
    }
  },
  { immediate: true }
)

onUnmounted(() => {
  if (typeof window === 'undefined') return
  window.removeEventListener('keydown', onKeyDown)
})
</script>

<template>
  <Teleport to="body">
    <Transition name="kms-modal">
      <div
        v-if="open"
        role="dialog"
        aria-modal="true"
        class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
        @click.self="handleClose"
      >
        <div
          class="kms-modal-panel w-full rounded-2xl bg-white shadow-2xl border border-slate-100 max-h-[90vh] flex flex-col overflow-hidden"
          :class="maxWidthClass"
        >
          <!-- Optional Sticky Header -->
          <div
            v-if="hasHeader"
            class="flex items-center justify-between gap-4 px-6 py-4 border-b border-slate-100 shrink-0 bg-white"
          >
            <slot name="header">
              <div class="min-w-0">
                <h3 class="text-base font-bold text-slate-900 truncate">{{ title }}</h3>
                <p v-if="subtitle" class="text-xs text-slate-500 mt-0.5">{{ subtitle }}</p>
              </div>
            </slot>
            <button
              type="button"
              :disabled="closeDisabled"
              aria-label="Tutup modal"
              class="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
              @click="handleClose"
            >
              <X class="w-4 h-4" />
            </button>
          </div>

          <!-- Scrollable Body -->
          <div class="flex-1 overflow-y-auto" :class="resolvedBodyClass">
            <slot />
          </div>

          <!-- Optional Sticky Footer -->
          <div
            v-if="$slots.footer"
            class="flex items-center justify-end gap-3 px-6 py-3.5 border-t border-slate-100 bg-white shrink-0"
          >
            <slot name="footer" />
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
