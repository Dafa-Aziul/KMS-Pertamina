<script setup lang="ts">
import SkeletonBase from './SkeletonBase.vue'

interface Props {
  count?: number
}

withDefaults(defineProps<Props>(), {
  count: 6,
})
</script>

<template>
  <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4" aria-busy="true">
    <div
      v-for="i in count"
      :key="i"
      class="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs space-y-4"
    >
      <!-- Top: Avatar + Title & Division -->
      <div class="flex items-start gap-3.5">
        <SkeletonBase class="h-12 w-12 rounded-xl shrink-0" />
        <div class="space-y-1.5 flex-1 min-w-0">
          <SkeletonBase class="h-4 rounded" :style="{ width: `${60 + ((i % 4) * 10)}%` }" />
          <SkeletonBase class="h-3 w-28 rounded" />
        </div>
      </div>

      <!-- Middle: Description 2 lines -->
      <div class="space-y-1.5">
        <SkeletonBase class="h-3 w-full rounded" />
        <SkeletonBase class="h-3 rounded" :style="{ width: `${70 + ((i % 3) * 12)}%` }" />
      </div>

      <!-- Bottom: Meta pills + Action -->
      <div class="pt-3 border-t border-slate-100 flex items-center justify-between">
        <div class="flex items-center gap-2">
          <SkeletonBase class="h-5 w-20 rounded-full" />
          <SkeletonBase class="h-5 w-16 rounded-full" />
        </div>
        <SkeletonBase class="h-8 w-24 rounded-lg" />
      </div>
    </div>
  </div>
</template>
