<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import {
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Info,
  X,
  ArrowRight,
} from 'lucide-vue-next'
import type { ToastItem } from '~/composables/useToast'

const props = defineProps<{
  item: ToastItem
}>()

const emit = defineEmits<{
  (e: 'dismiss', id: string): void
}>()

const remainingMs = ref(props.item.duration)
const isPaused = ref(false)
let timerId: any = null
const TICK_INTERVAL = 50 // ms

const progressPercent = computed(() => {
  if (props.item.duration <= 0) return 0
  return Math.max(0, Math.min(100, (remainingMs.value / props.item.duration) * 100))
})

const startTimer = () => {
  if (props.item.duration <= 0) return
  clearInterval(timerId)
  timerId = setInterval(() => {
    if (!isPaused.value) {
      remainingMs.value -= TICK_INTERVAL
      if (remainingMs.value <= 0) {
        clearInterval(timerId)
        emit('dismiss', props.item.id)
      }
    }
  }, TICK_INTERVAL)
}

const pauseTimer = () => {
  isPaused.value = true
}

const resumeTimer = () => {
  isPaused.value = false
}

onMounted(() => {
  startTimer()
})

onUnmounted(() => {
  clearInterval(timerId)
})

const handleActionClick = () => {
  if (props.item.onAction) {
    props.item.onAction()
  }
  if (props.item.actionRoute) {
    navigateTo(props.item.actionRoute)
  }
  emit('dismiss', props.item.id)
}

const config = computed(() => {
  switch (props.item.type) {
    case 'success':
      return {
        icon: CheckCircle2,
        iconColor: 'text-emerald-600',
        badgeBg: 'bg-emerald-100',
        cardBg: 'bg-white',
        border: 'border-emerald-200',
        titleColor: 'text-emerald-950',
        messageColor: 'text-emerald-800',
        barColor: 'bg-emerald-500',
      }
    case 'error':
      return {
        icon: AlertCircle,
        iconColor: 'text-red-600',
        badgeBg: 'bg-red-100',
        cardBg: 'bg-white',
        border: 'border-red-200',
        titleColor: 'text-red-950',
        messageColor: 'text-red-800',
        barColor: 'bg-red-500',
      }
    case 'warning':
      return {
        icon: AlertTriangle,
        iconColor: 'text-amber-600',
        badgeBg: 'bg-amber-100',
        cardBg: 'bg-white',
        border: 'border-amber-200',
        titleColor: 'text-amber-950',
        messageColor: 'text-amber-800',
        barColor: 'bg-amber-500',
      }
    case 'info':
    default:
      return {
        icon: Info,
        iconColor: 'text-[#0066b3]',
        badgeBg: 'bg-blue-100',
        cardBg: 'bg-white',
        border: 'border-blue-200',
        titleColor: 'text-slate-900',
        messageColor: 'text-slate-600',
        barColor: 'bg-[#0066b3]',
      }
  }
})
</script>

<template>
  <div
    role="status"
    aria-live="polite"
    class="pointer-events-auto relative overflow-hidden rounded-2xl border shadow-lg transition-all duration-200 hover:shadow-xl w-full max-w-sm"
    :class="[config.cardBg, config.border]"
    @mouseenter="pauseTimer"
    @mouseleave="resumeTimer"
  >
    <div class="flex items-start gap-3 p-3.5 sm:p-4">
      <!-- Status Icon -->
      <div
        class="grid h-8 w-8 shrink-0 place-items-center rounded-xl shadow-2xs"
        :class="[config.badgeBg, config.iconColor]"
      >
        <component :is="config.icon" class="h-4 w-4" />
      </div>

      <!-- Content -->
      <div class="min-w-0 flex-1 pt-0.5">
        <p class="text-xs font-bold leading-tight" :class="config.titleColor">
          {{ item.title }}
        </p>
        <p
          v-if="item.message"
          class="mt-1 line-clamp-2 text-xs leading-relaxed"
          :class="config.messageColor"
        >
          {{ item.message }}
        </p>

        <!-- Contextual Action Button (For SSE or Interactive Alerts) -->
        <div v-if="item.actionRoute || item.actionLabel" class="mt-2.5">
          <button
            type="button"
            class="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-bold text-[#0066b3] bg-blue-50 hover:bg-blue-100 border border-blue-200 transition cursor-pointer shadow-2xs"
            @click.stop="handleActionClick"
          >
            <span>{{ item.actionLabel || 'Lihat Rincian' }}</span>
            <ArrowRight class="h-3 w-3" />
          </button>
        </div>
      </div>

      <!-- Close Button -->
      <button
        type="button"
        class="shrink-0 p-1 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition cursor-pointer"
        aria-label="Tutup pemberitahuan"
        @click.stop="emit('dismiss', item.id)"
      >
        <X class="h-3.5 w-3.5" />
      </button>
    </div>

    <!-- Countdown Progress Bar -->
    <div
      v-if="item.duration > 0"
      class="absolute bottom-0 left-0 h-1 w-full bg-slate-100 overflow-hidden"
    >
      <div
        class="h-full transition-all duration-75 ease-linear"
        :class="config.barColor"
        :style="{ width: `${progressPercent}%` }"
      ></div>
    </div>
  </div>
</template>
