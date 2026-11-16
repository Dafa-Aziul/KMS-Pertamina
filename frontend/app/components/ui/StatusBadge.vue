<script setup lang="ts">
// Covers both VersionStatus (DRAFT/IN_REVIEW/PUBLISHED/REJECTED) and
// development_status (DEVELOPMENT/PRODUCTION/MAINTENANCE/DEPRECATED).
const props = defineProps<{ status?: string | null }>()

const STYLES: Record<string, { label: string; cls: string; dot: string }> = {
  DRAFT: { label: 'Draft', cls: 'border-slate-300 bg-slate-100 text-slate-700', dot: 'bg-slate-400' },
  IN_REVIEW: { label: 'In Review', cls: 'border-[#f59e0b]/60 bg-amber-50 text-[#b45309]', dot: 'bg-[#f59e0b]' },
  PUBLISHED: { label: 'Published', cls: 'border-[#10b981]/60 bg-emerald-50 text-[#047857]', dot: 'bg-[#10b981]' },
  REJECTED: { label: 'Rejected', cls: 'border-[#ef4444]/60 bg-red-50 text-[#b91c1c]', dot: 'bg-[#ef4444]' },
  DEVELOPMENT: { label: 'Development', cls: 'border-[#60a5fa]/60 bg-blue-50 text-[#0066b3]', dot: 'bg-[#0066b3]' },
  PRODUCTION: { label: 'Production', cls: 'border-[#10b981]/60 bg-emerald-50 text-[#047857]', dot: 'bg-[#10b981]' },
  MAINTENANCE: { label: 'Maintenance', cls: 'border-[#f59e0b]/60 bg-amber-50 text-[#b45309]', dot: 'bg-[#f59e0b]' },
  DEPRECATED: { label: 'Deprecated', cls: 'border-slate-300 bg-slate-100 text-slate-600', dot: 'bg-slate-400' },
}

const style = computed(
  () => STYLES[props.status ?? ''] ?? { label: props.status || '-', cls: 'border-slate-300 bg-slate-100 text-slate-700', dot: 'bg-slate-400' },
)
</script>

<template>
  <span
    class="inline-flex items-center gap-1.5 rounded-[30px] border px-3 py-1 text-xs sm:text-[13px] font-medium leading-none whitespace-nowrap shadow-2xs"
    :class="style.cls"
  >
    <span class="h-1.5 w-1.5 rounded-full shrink-0" :class="style.dot"></span>
    <span>{{ style.label }}</span>
  </span>
</template>
