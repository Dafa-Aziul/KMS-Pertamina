<script setup lang="ts">
import {
  Bell,
  LogOut,
  User as UserIcon,
  CheckCheck,
  ChevronDown,
} from 'lucide-vue-next'
import HeaderSearch from '~/components/search/HeaderSearch.vue'
import { resolveNotificationRoute } from '~/utils/notification-resolver'
import type { NotificationItem } from '~/composables/useNotifications'

const emit = defineEmits<{
  (e: 'open-search'): void
}>()

const { user, logout } = useAuth()
const {
  notifications,
  unreadCount,
  fetchNotifications,
  markAllAsRead,
  markAsRead,
  initSse,
  closeSse,
} = useNotifications()

const isNotifOpen = ref(false)
const isProfileOpen = ref(false)

const handleBeforeUnload = () => {
  closeSse()
}

onMounted(async () => {
  window.addEventListener('beforeunload', handleBeforeUnload)
  await fetchNotifications()
  initSse()
})

onUnmounted(() => {
  window.removeEventListener('beforeunload', handleBeforeUnload)
  closeSse()
})

const toggleNotifications = async () => {
  isNotifOpen.value = !isNotifOpen.value
  isProfileOpen.value = false
  if (isNotifOpen.value) {
    await fetchNotifications()
  }
}

const toggleProfile = () => {
  isProfileOpen.value = !isProfileOpen.value
  isNotifOpen.value = false
}

const handleNotificationClick = async (notif: NotificationItem) => {
  if (!notif.is_read) {
    await markAsRead(notif.id)
  }
  isNotifOpen.value = false

  const target = resolveNotificationRoute(notif)
  if (target) {
    await navigateTo(target)
  }
}

const handleMarkAllRead = async () => {
  await markAllAsRead()
}
</script>

<template>
  <header class="header">
    <!-- Interactive Browser-Style Omnibox Search Bar with live dropdown -->
    <HeaderSearch />

    <!-- Header Actions Right -->
    <div class="header-actions relative">
      <!-- Notification Bell -->
      <div class="relative">
        <button
          @click="toggleNotifications"
          class="relative flex h-11 w-11 items-center justify-center rounded-full border border-slate-200/80 bg-white text-slate-600 shadow-2xs hover:bg-slate-50 hover:text-slate-900 transition cursor-pointer"
          title="Notifikasi Sistem"
          aria-label="Buka notifikasi"
        >
          <Bell class="w-5 h-5" />
          <span
            v-if="unreadCount > 0"
            class="absolute right-2 top-2 w-2.5 h-2.5 rounded-full bg-[#e11d48] border-2 border-white box-content"
          ></span>
        </button>

        <!-- Notification Popover -->
        <div
          v-if="isNotifOpen"
          class="absolute right-0 top-12 w-80 sm:w-96 bg-white rounded-2xl shadow-2xl border border-slate-200 z-50 overflow-hidden animate-in fade-in zoom-in-95"
        >
          <div class="p-4 border-b border-slate-100 flex items-center justify-between">
            <div class="flex items-center gap-2">
              <h3 class="font-bold text-slate-800 text-xs">Pemberitahuan</h3>
              <span v-if="unreadCount > 0" class="px-2 py-0.5 rounded-full bg-red-100 text-red-600 text-[10px] font-bold">
                {{ unreadCount }} Baru
              </span>
            </div>
            <button
              v-if="unreadCount > 0"
              @click="handleMarkAllRead"
              class="text-[10px] text-[#0066b3] hover:underline flex items-center gap-1 font-semibold"
            >
              <CheckCheck class="w-3 h-3" />
              <span>Tandai Semua</span>
            </button>
          </div>

          <div class="max-h-80 overflow-y-auto divide-y divide-slate-100">
            <div v-if="notifications.length === 0" class="p-8 text-center text-slate-400 text-xs">
              Belum ada notifikasi baru.
            </div>

            <div
              v-for="item in notifications"
              :key="item.id"
              @click="handleNotificationClick(item)"
              class="p-3.5 hover:bg-slate-50 transition cursor-pointer flex gap-3 items-start"
              :class="{ 'bg-blue-50/40': !item.is_read }"
            >
              <div
                class="w-2 h-2 rounded-full mt-1.5 shrink-0"
                :class="item.is_read ? 'bg-slate-300' : 'bg-[#0066b3]'"
              ></div>
              <div class="flex-1 min-w-0">
                <p class="text-xs font-bold text-slate-800 truncate">{{ item.title }}</p>
                <p class="text-[11px] text-slate-600 line-clamp-2 mt-0.5">{{ item.message }}</p>
                <span class="text-[9px] text-slate-400 mt-1 block">
                  {{ new Date(item.created_at).toLocaleDateString('id-ID', { hour: '2-digit', minute: '2-digit' }) }}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- User Profile Card Pill & Menu -->
      <div class="relative">
        <button
          v-if="user"
          @click="toggleProfile"
          class="flex items-center gap-2.5 rounded-full border border-slate-200/80 bg-white p-1 pr-3 shadow-2xs hover:bg-slate-50 transition cursor-pointer"
          aria-label="Menu Profil"
        >
          <div class="h-9 w-9 rounded-full bg-[#0066b3] text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-xs">
            {{ user.name.slice(0, 2).toUpperCase() }}
          </div>
          <div class="flex flex-col text-left max-[640px]:hidden">
            <span class="text-[0.95rem] font-semibold text-slate-900 leading-tight">{{ user.name }}</span>
            <span class="text-xs text-slate-500 font-medium leading-tight mt-0.5 uppercase tracking-wide">{{ user.role_name || user.role }}</span>
          </div>
          <ChevronDown class="w-4 h-4 text-slate-400 ml-0.5 max-[640px]:hidden" />
        </button>
        <div v-else class="h-10 w-36 rounded-full shimmer-wave hidden sm:block border border-slate-200/60" aria-hidden="true"></div>

        <!-- Profile Menu Dropdown -->
        <div
          v-if="isProfileOpen"
          class="absolute right-0 top-14 w-56 bg-white rounded-2xl shadow-2xl border border-slate-200 z-50 p-2 animate-in fade-in zoom-in-95"
        >
          <div class="p-3 border-b border-slate-100 mb-1">
            <p class="text-xs font-bold text-slate-800">{{ user?.name }}</p>
            <p class="text-[10px] text-slate-500 truncate">{{ user?.email }}</p>
            <span class="inline-block mt-1.5 px-2 py-0.5 rounded bg-blue-50 text-[#0066b3] text-[9px] font-semibold">
              Divisi: {{ user?.division || 'IT Digital' }}
            </span>
          </div>

          <button
            @click="logout"
            class="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 rounded-xl transition"
          >
            <LogOut class="w-4 h-4" />
            <span>Keluar dari Akun</span>
          </button>
        </div>
      </div>
    </div>
  </header>
</template>

