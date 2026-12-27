<script setup lang="ts">
import ToastContainer from '~/components/ui/ToastContainer.vue'

const { user, isChecking, fetchCurrentUser } = useAuth()

onMounted(async () => {
  if (isChecking.value && !user.value) {
    await fetchCurrentUser()
  }
})
</script>

<template>
  <div class="min-h-screen bg-[#f4f7fb] text-[#172b4d] font-sans antialiased">
    <ToastContainer />
    <NuxtLayout>
      <NuxtPage />
    </NuxtLayout>
  </div>
</template>

<style>
html, body {
  margin: 0;
  padding: 0;
  background-color: #f4f7fb;
  font-family: 'Geist', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
  color: #172b4d;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}

/* Enforce Geist Mono for all code, kbd, pre, and technical monospaced text */
code, kbd, samp, pre, .font-mono {
  font-family: 'Geist Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace !important;
}
</style>
