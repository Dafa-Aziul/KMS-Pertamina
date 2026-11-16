<script setup lang="ts">
import SkeletonBase from './SkeletonBase.vue'
</script>

<template>
  <div class="space-y-6" aria-busy="true">
    <!-- Header Banner Card Placeholder -->
    <div class="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs space-y-5">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <!-- Left: Icon + Title & Project -->
        <div class="flex items-start gap-4">
          <SkeletonBase class="h-16 w-16 sm:h-20 sm:w-20 rounded-2xl shrink-0" />
          <div class="space-y-2 flex-1 min-w-0">
            <SkeletonBase class="h-6 w-56 rounded-lg" />
            <SkeletonBase class="h-4 w-40 rounded" />
            <div class="flex items-center gap-2 pt-1">
              <SkeletonBase class="h-5 w-20 rounded-full" />
              <SkeletonBase class="h-5 w-28 rounded-full" />
            </div>
          </div>
        </div>

        <!-- Right: Action Buttons Placeholder -->
        <div class="flex items-center gap-2.5">
          <SkeletonBase class="h-9 w-28 rounded-xl" />
          <SkeletonBase class="h-9 w-32 rounded-xl" />
        </div>
      </div>
    </div>

    <!-- Version Notice Placeholder -->
    <div class="h-14 rounded-2xl border border-slate-200/80 bg-white px-5 flex items-center justify-between shadow-2xs">
      <div class="flex items-center gap-3">
        <SkeletonBase class="h-7 w-7 rounded-lg" />
        <SkeletonBase class="h-4 w-64 rounded" />
      </div>
      <SkeletonBase class="h-7 w-24 rounded-full" />
    </div>

    <!-- Section Tabs Placeholder -->
    <div class="flex items-center gap-2 overflow-x-auto pb-1">
      <SkeletonBase v-for="i in 8" :key="i" class="h-9 w-28 rounded-xl shrink-0" />
    </div>

    <!-- Main Section Card Placeholder -->
    <div class="rounded-2xl border border-slate-200/80 bg-white p-6 md:p-8 shadow-2xs space-y-4">
      <div class="flex items-center justify-between pb-4 border-b border-slate-100">
        <div class="space-y-1.5">
          <SkeletonBase class="h-5 w-44 rounded" />
          <SkeletonBase class="h-3.5 w-72 rounded" />
        </div>
        <SkeletonBase class="h-8 w-24 rounded-lg" />
      </div>

      <div class="space-y-3 pt-2">
        <SkeletonBase class="h-4 w-full rounded" />
        <SkeletonBase class="h-4 w-5/6 rounded" />
        <SkeletonBase class="h-4 w-4/6 rounded" />
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4">
        <div v-for="i in 4" :key="`box-${i}`" class="p-4 rounded-xl border border-slate-100 bg-slate-50/50 space-y-2">
          <SkeletonBase class="h-4 w-32 rounded" />
          <SkeletonBase class="h-3 w-48 rounded" />
        </div>
      </div>
    </div>
  </div>
</template>
