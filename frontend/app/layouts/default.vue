<script setup lang="ts">
import { Menu, X } from 'lucide-vue-next'
import Sidebar from '~/components/layout/Sidebar.vue'
import Header from '~/components/layout/Header.vue'
import ChatWidget from '~/components/chat/ChatWidget.vue'
import AppBreadcrumb from '~/components/ui/AppBreadcrumb.vue'

const route = useRoute()
const { user, isChecking } = useAuth()
const { isCollapsed, isMobileOpen, toggleMobile, closeMobile } = useSidebar()
const { destroyActiveTour } = useProductTour()

watch(
  () => route.fullPath,
  () => {
    destroyActiveTour()
  }
)

onUnmounted(() => {
  destroyActiveTour()
})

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
  <!-- Permanent App Shell: Sidebar, Navbar, and Workspace NEVER unmount on page refresh -->
  <div class="shell min-h-screen bg-[#F3F6FA]" :class="{ 'shell-collapsed': isCollapsed }">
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

    <!-- Fixed Navy Sidebar (Always Visible & Fixed) -->
    <Sidebar />

    <!-- Main Workspace (Always Visible & In Place) -->
    <div class="workspace" :class="{ 'workspace-collapsed': isCollapsed }">
      <!-- Topbar Header with Search Bar (Always Visible & In Place) -->
      <Header />

      <!-- Page Content View (Dynamic contents refresh inside) -->
      <main>
        <AppBreadcrumb />
        <slot />
      </main>
    </div>

    <!-- Floating AI Chatbot Assistant Widget (Tanya KMS) -->
    <ChatWidget />
  </div>
</template>

