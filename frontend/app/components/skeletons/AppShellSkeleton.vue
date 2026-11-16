<script setup lang="ts">
import SkeletonBase from './SkeletonBase.vue'
</script>

<template>
  <div class="shell min-h-screen bg-[#F3F6FA] select-none pointer-events-none" aria-busy="true" aria-label="Memuat aplikasi KMS...">
    <!-- SKELETON SIDEBAR (Navy Corporate Matching) -->
    <aside class="sidebar hidden md:flex" aria-hidden="true">
      <!-- Sidebar Header -->
      <div class="sidebar-header">
        <div class="sidebar-brand">
          <div class="shimmer-wave-dark h-9 w-9 rounded-xl shrink-0"></div>
          <div class="space-y-1.5 min-w-0 flex-1 pl-1">
            <div class="shimmer-wave-dark h-4 w-24 rounded"></div>
            <div class="shimmer-wave-dark h-2.5 w-16 rounded"></div>
          </div>
        </div>
      </div>

      <!-- Nav Items Placeholder -->
      <div class="flex-1 px-3 py-4 space-y-2">
        <div class="px-2 mb-3">
          <div class="shimmer-wave-dark h-2.5 w-16 rounded"></div>
        </div>
        <div v-for="i in 5" :key="i" class="flex items-center gap-3 px-3 py-2.5 rounded-xl">
          <div class="shimmer-wave-dark h-5 w-5 rounded-lg shrink-0"></div>
          <div class="shimmer-wave-dark h-3.5 rounded flex-1" :style="{ width: `${45 + (i * 8)}%` }"></div>
        </div>

        <div class="px-2 pt-4 mb-2">
          <div class="shimmer-wave-dark h-2.5 w-20 rounded"></div>
        </div>
        <div v-for="i in 3" :key="`sub-${i}`" class="flex items-center gap-3 px-3 py-2 rounded-xl">
          <div class="shimmer-wave-dark h-4 w-4 rounded-lg shrink-0"></div>
          <div class="shimmer-wave-dark h-3 rounded flex-1" :style="{ width: `${40 + (i * 12)}%` }"></div>
        </div>
      </div>

      <!-- Sidebar Footer User Card -->
      <div class="p-3 border-t border-white/10">
        <div class="flex items-center gap-3 p-2">
          <div class="shimmer-wave-dark h-9 w-9 rounded-full shrink-0"></div>
          <div class="space-y-1.5 flex-1 min-w-0">
            <div class="shimmer-wave-dark h-3.5 w-24 rounded"></div>
            <div class="shimmer-wave-dark h-2.5 w-16 rounded"></div>
          </div>
        </div>
      </div>
    </aside>

    <!-- SKELETON WORKSPACE -->
    <div class="workspace flex-1 flex flex-col min-w-0">
      <!-- Topbar Header Placeholder -->
      <header class="h-[78px] px-6 flex items-center justify-between border-b border-slate-200/80 bg-white/70 backdrop-blur-xs">
        <!-- Search bar outline -->
        <div class="flex items-center gap-2">
          <SkeletonBase class="h-9 w-64 md:w-80 rounded-xl" />
        </div>

        <!-- Right actions -->
        <div class="flex items-center gap-3">
          <SkeletonBase class="h-9 w-9 rounded-xl" />
          <div class="hidden sm:flex items-center gap-2 pl-2 border-l border-slate-200">
            <SkeletonBase class="h-9 w-9 rounded-full" />
            <div class="space-y-1">
              <SkeletonBase class="h-3 w-20" />
              <SkeletonBase class="h-2 w-14" />
            </div>
          </div>
        </div>
      </header>

      <!-- Main Content Skeleton -->
      <main class="flex-1 p-6 md:p-8 space-y-6 max-w-7xl w-full mx-auto">
        <!-- Title bar -->
        <div class="flex items-center justify-between">
          <div class="space-y-2">
            <SkeletonBase class="h-3 w-24 rounded" />
            <SkeletonBase class="h-8 w-72 rounded-xl" />
            <SkeletonBase class="h-4 w-96 rounded" />
          </div>
          <SkeletonBase class="h-10 w-32 rounded-xl hidden sm:block" />
        </div>

        <!-- Hero placeholder -->
        <SkeletonBase class="h-32 w-full rounded-2xl" />

        <!-- 4 KPI Cards -->
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div v-for="i in 4" :key="i" class="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs space-y-4">
            <div class="flex items-center justify-between">
              <div class="space-y-1.5 flex-1">
                <SkeletonBase class="h-3 w-20 rounded" />
                <SkeletonBase class="h-2.5 w-28 rounded" />
              </div>
              <SkeletonBase class="h-11 w-11 rounded-xl shrink-0" />
            </div>
            <div class="flex items-baseline justify-between pt-1">
              <SkeletonBase class="h-8 w-14 rounded-lg" />
              <SkeletonBase class="h-5 w-16 rounded-full" />
            </div>
          </div>
        </div>

        <!-- Table / Grid placeholder -->
        <div class="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs space-y-4">
          <div class="flex items-center justify-between">
            <SkeletonBase class="h-5 w-40 rounded" />
            <SkeletonBase class="h-8 w-24 rounded-lg" />
          </div>
          <div class="space-y-3 pt-2">
            <div v-for="i in 4" :key="`row-${i}`" class="flex items-center justify-between py-2 border-b border-slate-100 last:border-0">
              <div class="flex items-center gap-3">
                <SkeletonBase class="h-10 w-10 rounded-xl" />
                <div class="space-y-1.5">
                  <SkeletonBase class="h-4 w-36 rounded" />
                  <SkeletonBase class="h-3 w-24 rounded" />
                </div>
              </div>
              <SkeletonBase class="h-6 w-20 rounded-full" />
            </div>
          </div>
        </div>
      </main>
    </div>
  </div>
</template>
