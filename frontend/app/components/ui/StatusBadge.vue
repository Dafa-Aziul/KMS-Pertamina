<script setup lang="ts">
// Covers both VersionStatus (DRAFT/IN_REVIEW/PUBLISHED/REJECTED) and
// development_status (DEVELOPMENT/PRODUCTION/MAINTENANCE/DEPRECATED).
const props = defineProps<{ status?: string | null }>()

const STYLES: Record<string, { label: string; cls: string }> = {
  DRAFT: { label: 'Draft', cls: 'bg-slate-100 text-slate-600' },
  IN_REVIEW: { label: 'In Review', cls: 'bg-amber-50 text-amber-700' },
  PUBLISHED: { label: 'Published', cls: 'bg-emerald-50 text-emerald-700' },
  REJECTED: { label: 'Rejected', cls: 'bg-red-50 text-red-600' },
  DEVELOPMENT: { label: 'Development', cls: 'bg-blue-50 text-[#0066b3]' },
  PRODUCTION: { label: 'Production', cls: 'bg-emerald-50 text-emerald-700' },
  MAINTENANCE: { label: 'Maintenance', cls: 'bg-amber-50 text-amber-700' },
  DEPRECATED: { label: 'Deprecated', cls: 'bg-slate-100 text-slate-500' },
}

const style = computed(
  () => STYLES[props.status ?? ''] ?? { label: props.status || '-', cls: 'bg-slate-100 text-slate-600' },
)
</script>

<template>
  <span
    class="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[11px] font-semibold leading-none whitespace-nowrap"
    :class="style.cls"
  >
    <span class="h-1.5 w-1.5 rounded-full bg-current opacity-70"></span>
    {{ style.label }}
  </span>
</template>

