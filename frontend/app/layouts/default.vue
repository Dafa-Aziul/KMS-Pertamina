<script setup lang="ts">
import { Menu, X } from 'lucide-vue-next'
import Sidebar from '~/components/layout/Sidebar.vue'
import Header from '~/components/layout/Header.vue'
import OmniboxModal from '~/components/search/OmniboxModal.vue'
import ChatWidget from '~/components/chat/ChatWidget.vue'

const { user, isChecking } = useAuth()
const { isCollapsed, isMobileOpen, toggleMobile, closeMobile } = useSidebar()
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

  <div v-else-if="user" class="shell min-h-screen bg-[#F3F6FA]" :class="{ 'shell-collapsed': isCollapsed }">
    <!-- Mobile Menu Button (Hamburger toggle for screens <= 880px) -->
    <button
      type="button"
      class="mobile-menu cursor-pointer"
      :aria-label="isMobileOpen ? 'Tutup navigasi KMS' : 'Buka navigasi KMS'"
      :title="isMobileOpen ? 'Tutup navigasi' : 'Buka navigasi'"
      @click="toggleMobile"
    >
      <X v-if="isMobileOpen" class="w-5 h-5 text-[#0066b3]" />
      <Menu v-else class="w-5 h-5 text-[#0066b3]" />
    </button>

    <!-- Mobile Scrim Backdrop (Click to close drawer) -->
    <div
      v-if="isMobileOpen"
      class="mobile-scrim cursor-pointer backdrop-blur-xs transition-opacity duration-200"
      @click="closeMobile"
      aria-hidden="true"
    ></div>

    <!-- Fixed Navy Sidebar -->
    <Sidebar />

    <!-- Main Workspace -->
    <div class="workspace" :class="{ 'workspace-collapsed': isCollapsed }">
      <!-- Topbar Header with Integrated Browser-Style Search Bar -->
      <Header />

      <!-- Page Content View -->
      <main>
        <slot />
      </main>
    </div>

    <!-- Floating AI Chatbot Assistant Widget (Tanya KMS) -->
    <ChatWidget />
  </div>
</template>

