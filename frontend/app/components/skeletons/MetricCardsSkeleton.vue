<script setup lang="ts">
import SkeletonBase from './SkeletonBase.vue'
</script>

<template>
  <div class="mb-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" aria-busy="true">
    <div
      v-for="i in 4"
      :key="i"
      class="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs"
    >
      <div class="flex items-start justify-between gap-3">
        <div class="space-y-1.5 flex-1 min-w-0">
          <SkeletonBase class="h-3 w-20 rounded" />
          <SkeletonBase class="h-2.5 w-28 rounded" />
        </div>
        <SkeletonBase class="h-11 w-11 rounded-xl shrink-0" />
      </div>

      <div class="mt-5 flex items-baseline justify-between gap-2">
        <SkeletonBase class="h-8 w-16 rounded-lg" />
        <SkeletonBase class="h-5 w-20 rounded-full" />
      </div>
    </div>
  </div>
</template>
