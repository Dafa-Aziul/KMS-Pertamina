<script setup lang="ts">
import { GitBranch } from 'lucide-vue-next'

const route = useRoute()
const { fetchApi } = useApi()
const errorMessage = ref('')

onMounted(async () => {
  const appId = (route.query.appId as string) || ''
  if (appId) {
    return navigateTo(`/applications/${encodeURIComponent(appId)}?tab=mindmap`, { replace: true })
  }

  // Fallback: If no appId query param provided, resolve first application or redirect to projects
  try {
    const res = await fetchApi<any[]>('/applications?limit=1')
    if (res.data && res.data.length > 0) {
      return navigateTo(`/applications/${res.data[0].id}?tab=mindmap`, { replace: true })
    }
  } catch (err: any) {
    errorMessage.value = err.message || 'Gagal mengarahkan ke aplikasi.'
  }

  return navigateTo('/projects', { replace: true })
})
</script>

<template>
  <div class="min-h-[60vh] flex flex-col items-center justify-center p-8 text-center">
    <div class="h-12 w-12 rounded-2xl bg-blue-50 border border-blue-200 flex items-center justify-center text-[#0066b3] shadow-xs mb-4">
      <GitBranch class="h-6 w-6 animate-spin" />
    </div>
    <h2 class="text-sm font-bold text-slate-800">Mengarahkan ke Virtual Mindmap Aplikasi...</h2>
    <p class="text-xs text-slate-500 mt-1 max-w-sm">
      Fitur Virtual Mindmap kini terintegrasi langsung pada halaman Detail Aplikasi.
    </p>

    <div v-if="errorMessage" class="mt-4 text-xs text-red-600 font-semibold">
      {{ errorMessage }}
    </div>
  </div>
</template>
