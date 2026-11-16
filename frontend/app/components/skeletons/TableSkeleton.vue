<script setup lang="ts">
import SkeletonBase from './SkeletonBase.vue'

interface Props {
  rows?: number
  showHeader?: boolean
}

withDefaults(defineProps<Props>(), {
  rows: 5,
  showHeader: true,
})
</script>

<template>
  <div class="rounded-2xl border border-slate-200/80 bg-white overflow-hidden shadow-2xs" aria-busy="true">
    <!-- Optional Header / Title bar -->
    <div v-if="showHeader" class="p-5 border-b border-slate-100 flex items-center justify-between">
      <div class="space-y-1.5">
        <SkeletonBase class="h-4 w-40 rounded" />
        <SkeletonBase class="h-3 w-56 rounded" />
      </div>
      <SkeletonBase class="h-8 w-24 rounded-lg" />
    </div>

    <!-- Table Rows Placeholder -->
    <div class="divide-y divide-slate-100">
      <div
        v-for="i in rows"
        :key="i"
        class="p-4 px-6 flex items-center justify-between"
        :class="i % 2 === 0 ? 'bg-slate-50/40' : 'bg-white'"
      >
        <!-- Left: Icon + Title & Subtitle -->
        <div class="flex items-center gap-3.5 min-w-0 flex-1">
          <SkeletonBase class="h-11 w-11 rounded-xl shrink-0" />
          <div class="space-y-1.5 flex-1 max-w-sm">
            <SkeletonBase class="h-4 rounded" :style="{ width: `${55 + ((i % 3) * 15)}%` }" />
            <SkeletonBase class="h-3 rounded" :style="{ width: `${40 + ((i % 2) * 20)}%` }" />
          </div>
        </div>

        <!-- Right: Status Badge + Action Button -->
        <div class="flex items-center gap-3.5 shrink-0 pl-4">
          <SkeletonBase class="h-6 w-24 rounded-full" />
          <SkeletonBase class="h-8 w-8 rounded-lg" />
        </div>
      </div>
    </div>
  </div>
</template>
