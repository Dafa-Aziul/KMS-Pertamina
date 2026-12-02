<script setup lang="ts">
import { Bookmark } from 'lucide-vue-next'
import type { BookmarkItemType, BookmarkMetadata } from '~/services/bookmark.service'

const props = withDefaults(
  defineProps<{
    itemId: string
    itemType: BookmarkItemType
    meta: BookmarkMetadata
    variant?: 'icon' | 'button' | 'overlay'
    size?: 'sm' | 'md'
  }>(),
  {
    variant: 'icon',
    size: 'sm',
  }
)

const { isBookmarked, isPending, toggleBookmark } = useBookmarks()

const active = computed(() => isBookmarked(props.itemType, props.itemId))
const busy = computed(() => isPending(props.itemType, props.itemId))

const accessibleLabel = computed(() => {
  const name = props.meta?.title || 'item'
  return active.value ? `Hapus ${name} dari favorit` : `Simpan ${name} ke favorit`
})

const handleClick = async (event: MouseEvent) => {
  event.preventDefault()
  event.stopPropagation()
  if (busy.value || !props.itemId) return
  await toggleBookmark({
    item_id: props.itemId,
    item_type: props.itemType,
    meta: props.meta,
  })
}
</script>

<template>
  <button
    type="button"
    :disabled="busy"
    :aria-pressed="active"
    :aria-label="accessibleLabel"
    :title="active ? 'Hapus dari Favorit' : 'Simpan ke Favorit'"
    class="inline-flex items-center justify-center transition-all duration-150 cursor-pointer active:scale-95 shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0066b3] disabled:opacity-60 disabled:cursor-not-allowed"
    :class="[
      variant === 'overlay'
        ? (active
            ? 'h-8 w-8 rounded-lg bg-white text-[#0066b3] border border-blue-200 shadow-xs'
            : 'h-8 w-8 rounded-lg bg-white/90 hover:bg-white text-slate-600 hover:text-[#0066b3] border border-white/70 shadow-xs')
        : variant === 'button'
          ? (active
              ? 'h-9 px-3.5 gap-1.5 rounded-xl border border-blue-200 bg-blue-50 text-[#0066b3] hover:bg-blue-100/70 text-xs font-semibold shadow-2xs'
              : 'h-9 px-3.5 gap-1.5 rounded-xl border border-slate-200 bg-white text-slate-700 hover:text-[#0066b3] hover:border-blue-200 hover:bg-slate-50 text-xs font-semibold shadow-2xs')
          : [
              size === 'md' ? 'h-9 w-9 rounded-xl' : 'h-8 w-8 rounded-lg',
              active
                ? 'border border-blue-200 bg-blue-50 text-[#0066b3] hover:bg-blue-100/70 shadow-2xs'
                : 'border border-slate-200/80 bg-white text-slate-400 hover:text-[#0066b3] hover:border-blue-200 hover:bg-blue-50/40 shadow-2xs',
            ],
    ]"
    @click.stop.prevent="handleClick"
  >
    <Bookmark
      :class="size === 'md' && variant === 'icon' ? 'h-4 w-4' : 'h-3.5 w-3.5'"
      :fill="active ? 'currentColor' : 'none'"
      aria-hidden="true"
    />
    <span v-if="variant === 'button'" class="hidden sm:inline">
      {{ active ? 'Tersimpan' : 'Favorit' }}
    </span>
  </button>
</template>
