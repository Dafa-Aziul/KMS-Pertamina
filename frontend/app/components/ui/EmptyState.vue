<script setup lang="ts">
import type { Component } from 'vue'

defineProps<{
  icon: Component
  title: string
  description?: string
}>()
</script>

<template>
  <div class="flex flex-col items-center justify-center px-6 py-14 text-center">
    <div class="mb-3.5 grid h-14 w-14 place-items-center rounded-2xl bg-blue-50 border border-blue-100 text-[#0066b3] shadow-2xs">
      <component :is="icon" class="h-6 w-6" />
    </div>
    <p class="text-base font-bold text-slate-900">{{ title }}</p>
    <p v-if="description" class="mt-1.5 max-w-md text-sm leading-relaxed text-slate-500">{{ description }}</p>
    <div v-if="$slots.default" class="mt-4">
      <slot />
    </div>
  </div>
</template>

