<script setup lang="ts">
import Sidebar from '~/components/layout/Sidebar.vue'
import Header from '~/components/layout/Header.vue'
import OmniboxModal from '~/components/search/OmniboxModal.vue'

const { user, isChecking } = useAuth()
const isSearchOpen = ref(false)

// Protect all authenticated routes
onMounted(() => {
  if (!isChecking.value && !user.value) {
    navigateTo('/login')
  }
})

watch(isChecking, (val) => {
  if (!val && !user.value) {
    navigateTo('/login')
  }
})
</script>

<template>
  <div v-if="isChecking" class="min-h-screen flex items-center justify-center bg-[#F3F6FA]">
    <div class="text-center">
      <div class="inline-block w-8 h-8 border-4 border-[#0066b3] border-t-transparent rounded-full animate-spin mb-3"></div>
      <p class="text-xs font-semibold text-slate-500">Memverifikasi sesi keamanan KMS...</p>
    </div>
  </div>

  <div v-else-if="user" class="shell min-h-screen bg-[#F3F6FA]">
    <!-- Fixed Navy Sidebar -->
    <Sidebar />

    <!-- Main Workspace -->
    <div class="workspace">
      <!-- Topbar Header with Integrated Browser-Style Search Bar -->
      <Header />

      <!-- Page Content View -->
      <main>
        <slot />
      </main>
    </div>
  </div>
</template>

