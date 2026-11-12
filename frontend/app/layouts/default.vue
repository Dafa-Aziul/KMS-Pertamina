<script setup lang="ts">
import { Menu, X } from 'lucide-vue-next'
import Sidebar from '~/components/layout/Sidebar.vue'
import Header from '~/components/layout/Header.vue'
import OmniboxModal from '~/components/search/OmniboxModal.vue'
import ChatWidget from '~/components/chat/ChatWidget.vue'
import AppShellSkeleton from '~/components/skeletons/AppShellSkeleton.vue'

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
  <Transition name="fade" mode="out-in">
    <!-- App Shell Skeleton during initial auth verification -->
    <AppShellSkeleton v-if="isChecking" key="skeleton" />

    <!-- Authenticated Shell -->
    <div v-else-if="user" key="shell" class="shell min-h-screen bg-[#F3F6FA]" :class="{ 'shell-collapsed': isCollapsed }">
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
  </Transition>
</template>

