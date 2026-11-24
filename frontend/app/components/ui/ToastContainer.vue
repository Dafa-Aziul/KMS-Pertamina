<script setup lang="ts">
import { useToast } from '~/composables/useToast'
import ToastItem from './ToastItem.vue'

const { toasts, dismiss } = useToast()
</script>

<template>
  <div
    aria-live="polite"
    class="fixed top-20 right-4 sm:right-6 z-50 flex flex-col gap-2.5 max-w-sm w-full pointer-events-none"
  >
    <TransitionGroup name="toast">
      <ToastItem
        v-for="toast in toasts"
        :key="toast.id"
        :item="toast"
        @dismiss="dismiss"
      />
    </TransitionGroup>
  </div>
</template>

<style scoped>
.toast-enter-active,
.toast-leave-active {
  transition: all 0.25s cubic-bezier(0.16, 1, 0.3, 1);
}

.toast-enter-from {
  opacity: 0;
  transform: translateX(40px) scale(0.96);
}

.toast-leave-to {
  opacity: 0;
  transform: translateX(40px) scale(0.96);
}

.toast-move {
  transition: transform 0.2s ease-out;
}
</style>
