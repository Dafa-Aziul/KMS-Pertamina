<script setup lang="ts">
import { ChevronRight, MoreHorizontal } from 'lucide-vue-next'
import type { BreadcrumbItem } from '~/composables/useBreadcrumbs'

const props = defineProps<{
  items?: BreadcrumbItem[]
}>()

const route = useRoute()
const { breadcrumbs: autoBreadcrumbs } = useBreadcrumbs()

const resolvedItems = computed<BreadcrumbItem[]>(() => {
  const list = props.items && props.items.length ? props.items : autoBreadcrumbs.value
  return list.map((item, idx, arr) => ({
    ...item,
    current: item.current ?? idx === arr.length - 1,
  }))
})

const shouldCollapse = computed(() => resolvedItems.value.length > 3)

const firstItem = computed<BreadcrumbItem | null>(() => resolvedItems.value[0] ?? null)

const hiddenItems = computed<BreadcrumbItem[]>(() => {
  if (!shouldCollapse.value) return []
  return resolvedItems.value.slice(1, resolvedItems.value.length - 2)
})

const trailingItems = computed<BreadcrumbItem[]>(() => {
  if (!shouldCollapse.value) return []
  return resolvedItems.value.slice(resolvedItems.value.length - 2)
})

const isEllipsisOpen = ref(false)
const ellipsisContainerRef = ref<HTMLElement | null>(null)
const ellipsisButtonRef = ref<HTMLButtonElement | null>(null)

const toggleEllipsis = () => {
  isEllipsisOpen.value = !isEllipsisOpen.value
}

const closeEllipsis = (restoreFocus = false) => {
  if (!isEllipsisOpen.value) return
  isEllipsisOpen.value = false
  if (restoreFocus) {
    nextTick(() => ellipsisButtonRef.value?.focus())
  }
}

const handleDocumentClick = (event: MouseEvent) => {
  if (!isEllipsisOpen.value) return
  const target = event.target as Node | null
  if (ellipsisContainerRef.value && target && !ellipsisContainerRef.value.contains(target)) {
    isEllipsisOpen.value = false
  }
}

const handleKeydown = (event: KeyboardEvent) => {
  if (event.key === 'Escape' && isEllipsisOpen.value) {
    event.preventDefault()
    closeEllipsis(true)
  }
}

watch(
  () => route.fullPath,
  () => {
    isEllipsisOpen.value = false
  }
)

onMounted(() => {
  document.addEventListener('click', handleDocumentClick)
  document.addEventListener('keydown', handleKeydown)
})

onBeforeUnmount(() => {
  document.removeEventListener('click', handleDocumentClick)
  document.removeEventListener('keydown', handleKeydown)
})
</script>

<template>
  <nav
    v-if="resolvedItems.length"
    aria-label="Breadcrumb"
    class="mb-2.5 min-h-[24px] flex items-center text-xs leading-none select-none min-w-0 max-w-full"
  >
    <ol class="flex items-center flex-nowrap gap-1 min-w-0 max-w-full list-none m-0 p-0">
      <!-- Case 1: 3 items or fewer (display all items) -->
      <template v-if="!shouldCollapse">
        <li
          v-for="(item, index) in resolvedItems"
          :key="`${item.label}-${index}`"
          class="flex items-center gap-1 min-w-0"
          :class="index === resolvedItems.length - 1 ? 'shrink' : 'shrink-0 sm:shrink'"
        >
          <ChevronRight
            v-if="index > 0"
            class="h-3.5 w-3.5 text-slate-400 shrink-0"
            aria-hidden="true"
          />

          <NuxtLink
            v-if="!item.current && item.to"
            :to="item.to"
            :title="item.label"
            class="text-slate-500 hover:text-[#0066b3] font-medium transition-colors rounded px-1 py-1 -mx-1 truncate max-w-[140px] sm:max-w-[200px] md:max-w-[240px] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0066b3]"
          >
            {{ item.label }}
          </NuxtLink>

          <span
            v-else
            :aria-current="item.current ? 'page' : undefined"
            :title="item.label"
            class="font-semibold text-slate-900 truncate max-w-[180px] sm:max-w-[260px] md:max-w-[340px] py-1"
          >
            {{ item.label }}
          </span>
        </li>
      </template>

      <!-- Case 2: More than 3 items (first > ... popover > last 2 items) -->
      <template v-else>
        <!-- First item -->
        <li v-if="firstItem" class="flex items-center shrink-0">
          <NuxtLink
            v-if="firstItem.to"
            :to="firstItem.to"
            :title="firstItem.label"
            class="text-slate-500 hover:text-[#0066b3] font-medium transition-colors rounded px-1 py-1 -mx-1 truncate max-w-[120px] sm:max-w-[160px] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0066b3]"
          >
            {{ firstItem.label }}
          </NuxtLink>
          <span
            v-else
            :title="firstItem.label"
            class="text-slate-500 font-medium truncate max-w-[120px] sm:max-w-[160px] py-1"
          >
            {{ firstItem.label }}
          </span>
        </li>

        <!-- Ellipsis Popover Trigger -->
        <li ref="ellipsisContainerRef" class="relative flex items-center gap-1 shrink-0">
          <ChevronRight class="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />

          <button
            ref="ellipsisButtonRef"
            type="button"
            class="inline-flex items-center justify-center rounded-md px-1.5 py-1 text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0066b3]"
            :class="{ 'bg-slate-200/80 text-slate-900': isEllipsisOpen }"
            aria-haspopup="menu"
            :aria-expanded="isEllipsisOpen"
            aria-label="Tampilkan jalur navigasi tersembunyi"
            title="Lihat halaman sebelumnya"
            @click.stop="toggleEllipsis"
          >
            <MoreHorizontal class="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <!-- Ellipsis Dropdown Menu -->
          <Transition
            enter-active-class="transition ease-out duration-120"
            enter-from-class="opacity-0 translate-y-1"
            enter-to-class="opacity-100 translate-y-0"
            leave-active-class="transition ease-in duration-100"
            leave-from-class="opacity-100 translate-y-0"
            leave-to-class="opacity-0 translate-y-1"
          >
            <div
              v-if="isEllipsisOpen"
              role="menu"
              aria-label="Navigasi tersembunyi"
              class="absolute left-4 top-full mt-1.5 z-40 min-w-[200px] max-w-[280px] rounded-xl border border-slate-200/90 bg-white py-1.5 shadow-[0_10px_28px_rgba(15,23,42,0.10)]"
            >
              <template v-for="(hidden, hIdx) in hiddenItems" :key="`${hidden.label}-${hIdx}`">
                <NuxtLink
                  v-if="hidden.to"
                  :to="hidden.to"
                  role="menuitem"
                  :title="hidden.label"
                  class="flex items-center justify-between gap-2 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-[#0066b3] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0066b3]"
                  @click="closeEllipsis(false)"
                >
                  <span class="truncate">{{ hidden.label }}</span>
                  <ChevronRight class="h-3 w-3 text-slate-300 shrink-0" aria-hidden="true" />
                </NuxtLink>
                <span
                  v-else
                  role="menuitem"
                  :title="hidden.label"
                  class="block px-3 py-2 text-xs font-medium text-slate-400 truncate"
                >
                  {{ hidden.label }}
                </span>
              </template>
            </div>
          </Transition>
        </li>

        <!-- Last 2 trailing items -->
        <li
          v-for="(item, tIdx) in trailingItems"
          :key="`${item.label}-trail-${tIdx}`"
          class="flex items-center gap-1 min-w-0"
          :class="tIdx === trailingItems.length - 1 ? 'shrink' : 'shrink'"
        >
          <ChevronRight class="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />

          <NuxtLink
            v-if="!item.current && item.to"
            :to="item.to"
            :title="item.label"
            class="text-slate-500 hover:text-[#0066b3] font-medium transition-colors rounded px-1 py-1 -mx-1 truncate max-w-[130px] sm:max-w-[190px] md:max-w-[240px] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0066b3]"
          >
            {{ item.label }}
          </NuxtLink>

          <span
            v-else
            :aria-current="item.current ? 'page' : undefined"
            :title="item.label"
            class="font-semibold text-slate-900 truncate max-w-[150px] sm:max-w-[220px] md:max-w-[300px] py-1"
          >
            {{ item.label }}
          </span>
        </li>
      </template>
    </ol>
  </nav>
</template>
