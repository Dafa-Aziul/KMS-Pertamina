<script setup lang="ts">
const { fetchCurrentUser } = useAuth()

onMounted(async () => {
  await fetchCurrentUser()
})
</script>

<template>
  <div class="min-h-screen bg-[#f4f7fb] text-[#172b4d] antialiased">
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
  font-family: 'Inter', ui-sans-serif, system-ui, sans-serif;
  color: #172b4d;
}
</style>
