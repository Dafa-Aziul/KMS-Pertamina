<script setup lang="ts">
import {
  Bell,
  LogOut,
  User as UserIcon,
  CheckCheck,
  ChevronDown,
  X,
  Trash2,
  KeyRound,
  CheckCircle2,
  HelpCircle,
  RotateCcw,
} from 'lucide-vue-next'
import HeaderSearch from '~/components/search/HeaderSearch.vue'
import ChangePasswordModal from '~/components/auth/ChangePasswordModal.vue'
import { resolveNotificationRoute } from '~/utils/notification-resolver'
import { formatNotificationDropdownTimestamp } from '~/utils/format'
import type { NotificationItem } from '~/types/notification'

const emit = defineEmits<{
  (e: 'open-search'): void
}>()

const { user, logout } = useAuth()
const { startCurrentPageTour, resetAllTours } = useProductTour()
const toast = useToast()
const {
  notifications,
  unreadCount,
  fetchNotifications,
  markAllAsRead,
  markAsRead,
  deleteNotification,
  initSse,
  closeSse,
} = useNotifications()

const isNotifOpen = useState<boolean>('kms_header_notif_open', () => false)
const isProfileOpen = useState<boolean>('kms_header_profile_open', () => false)
const isChangePasswordOpen = ref(false)
const passwordSuccessMessage = ref('')
let successToastTimer: ReturnType<typeof setTimeout> | null = null

const notifDropdownRef = ref<HTMLElement | null>(null)
const notifBtnRef = ref<HTMLElement | null>(null)
const profileDropdownRef = ref<HTMLElement | null>(null)
const profileBtnRef = ref<HTMLElement | null>(null)

const handleBeforeUnload = () => {
  closeSse()
}

const handleClickOutside = (e: MouseEvent) => {
  const target = e.target as Node
  if (
    target instanceof Element &&
    (target.closest('.driver-popover') || document.body.classList.contains('driver-active'))
  ) {
    return
  }
  if (
    isNotifOpen.value &&
    notifDropdownRef.value &&
    !notifDropdownRef.value.contains(target) &&
    notifBtnRef.value &&
    !notifBtnRef.value.contains(target)
  ) {
    isNotifOpen.value = false
  }
  if (
    isProfileOpen.value &&
    profileDropdownRef.value &&
    !profileDropdownRef.value.contains(target) &&
    profileBtnRef.value &&
    !profileBtnRef.value.contains(target)
  ) {
    isProfileOpen.value = false
  }
}

watch(
  () => user.value?.id,
  async (uid) => {
    if (!import.meta.client) return
    if (uid) {
      await fetchNotifications()
      initSse()
    } else {
      closeSse()
    }
  },
  { immediate: true }
)

onMounted(() => {
  window.addEventListener('beforeunload', handleBeforeUnload)
  document.addEventListener('click', handleClickOutside)
})

onUnmounted(() => {
  window.removeEventListener('beforeunload', handleBeforeUnload)
  document.removeEventListener('click', handleClickOutside)
  if (successToastTimer) clearTimeout(successToastTimer)
  closeSse()
})

const openChangePasswordModal = () => {
  isProfileOpen.value = false
  isChangePasswordOpen.value = true
}

const handlePasswordChanged = (message: string) => {
  passwordSuccessMessage.value = message
  if (successToastTimer) clearTimeout(successToastTimer)
  successToastTimer = setTimeout(() => {
    passwordSuccessMessage.value = ''
  }, 4000)
}

watch(isNotifOpen, async (open) => {
  if (open) {
    await fetchNotifications()
  }
})

const toggleNotifications = () => {
  isNotifOpen.value = !isNotifOpen.value
  isProfileOpen.value = false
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

const handleDeleteNotification = async (id: string) => {
  await deleteNotification(id)
}

const goToAllNotifications = async () => {
  isNotifOpen.value = false
  await navigateTo('/notifications')
}

const handleStartPageTour = () => {
  isNotifOpen.value = false
  isProfileOpen.value = false
  startCurrentPageTour()
}

const handleResetAllTours = async () => {
  isProfileOpen.value = false
  await resetAllTours()
  toast.success('Panduan Direset', 'Status panduan diatur ulang. Memulai panduan halaman ini.')
  await nextTick()
  startCurrentPageTour()
}
</script>

<template>
  <header class="header">
    <!-- Interactive Browser-Style Omnibox Search Bar with live dropdown -->
    <HeaderSearch />

    <!-- Header Actions Right -->
    <div class="header-actions relative flex items-center gap-2.5">
      <!-- Unified Utility Dock (Page Guide + Notifications) -->
      <div class="flex h-10 items-center gap-0.5 rounded-xl border border-slate-200/90 bg-white p-1 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <!-- Interactive Page Guide Trigger -->
        <button
          type="button"
          data-tour="header-tour-trigger"
          @click="handleStartPageTour"
          class="relative flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-blue-50/70 hover:text-[#0066b3] transition cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0066b3]"
          title="Panduan Halaman Ini"
          aria-label="Buka panduan halaman ini"
        >
          <HelpCircle class="h-[17px] w-[17px]" aria-hidden="true" />
        </button>

        <div class="mx-0.5 h-4 w-px bg-slate-200/80" aria-hidden="true"></div>

        <!-- Notification Bell -->
        <div class="relative">
          <button
            ref="notifBtnRef"
            type="button"
            data-tour="header-notifications"
            @click="toggleNotifications"
            class="relative flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-blue-50/70 hover:text-[#0066b3] transition cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0066b3]"
            :class="{ 'bg-blue-50 text-[#0066b3]': isNotifOpen }"
            title="Notifikasi Sistem"
            aria-label="Buka notifikasi"
          >
            <Bell class="h-[17px] w-[17px]" aria-hidden="true" />
            <span
              v-if="unreadCount > 0"
              class="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#c8102e] ring-2 ring-white"
              aria-hidden="true"
            ></span>
          </button>

          <!-- Notification Dropdown (PREMCO Reference UX & Clean Enterprise UI) -->
          <div
            v-if="isNotifOpen"
            ref="notifDropdownRef"
            data-tour="header-notifications-panel"
            class="absolute right-0 top-11 w-[360px] sm:w-[380px] max-w-[calc(100vw-32px)] bg-white rounded-2xl shadow-[0_12px_40px_rgba(7,43,94,0.12)] border border-slate-200 z-50 overflow-hidden flex flex-col animate-in fade-in zoom-in-95"
          >
          <!-- Header -->
          <div class="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-white shrink-0">
            <div class="flex items-center gap-2">
              <h3 class="font-bold text-slate-800 text-sm">Notifikasi</h3>
              <span
                v-if="unreadCount > 0"
                class="px-2 py-0.5 rounded-full bg-blue-50 text-[#0066b3] text-[10px] font-bold border border-blue-200"
              >
                {{ unreadCount }} Baru
              </span>
            </div>

            <div class="flex items-center gap-2">
              <button
                v-if="unreadCount > 0"
                @click="handleMarkAllRead"
                class="text-[11px] text-[#0066b3] hover:underline flex items-center gap-1 font-semibold transition"
                title="Tandai semua sebagai sudah dibaca"
              >
                <CheckCheck class="w-3.5 h-3.5" />
                <span>Tandai Dibaca</span>
              </button>

              <button
                type="button"
                @click="isNotifOpen = false"
                class="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition"
                title="Tutup Notifikasi"
              >
                <X class="w-4 h-4" />
              </button>
            </div>
          </div>

          <!-- Notification Items List with Internal Scrolling -->
          <div class="max-h-[380px] overflow-y-auto divide-y divide-slate-100">
            <div v-if="notifications.length === 0" class="py-12 px-4 text-center text-slate-400">
              <Bell class="w-7 h-7 text-slate-300 mx-auto mb-2" />
              <p class="text-xs font-semibold text-slate-600">Belum ada notifikasi</p>
              <p class="text-[11px] text-slate-400 mt-0.5">Seluruh notifikasi aktivitas akan tampil di sini.</p>
            </div>

            <div
              v-for="item in notifications.slice(0, 15)"
              :key="item.id"
              @click="handleNotificationClick(item)"
              class="px-4 py-3 hover:bg-slate-50 transition cursor-pointer flex flex-col group relative"
              :class="{ 'bg-blue-50/25': !item.is_read }"
            >
              <div class="flex items-start justify-between gap-2">
                <div class="flex items-center gap-1.5 min-w-0">
                  <span
                    v-if="!item.is_read"
                    class="w-2 h-2 rounded-full bg-[#0066b3] shrink-0"
                    title="Belum dibaca"
                  />
                  <h4 class="text-xs font-semibold text-slate-900 group-hover:text-[#0066b3] transition truncate">
                    {{ item.title }}
                  </h4>
                </div>
                <div class="flex items-center gap-1.5 shrink-0">
                  <span class="text-[10px] font-mono text-slate-400 whitespace-nowrap pt-0.5">
                    {{ formatNotificationDropdownTimestamp(item.created_at) }}
                  </span>
                  <button
                    type="button"
                    @click.stop="handleDeleteNotification(item.id)"
                    class="opacity-0 group-hover:opacity-100 p-0.5 rounded text-slate-400 hover:text-red-500 hover:bg-red-50 transition cursor-pointer"
                    title="Hapus notifikasi"
                  >
                    <Trash2 class="w-3 h-3" />
                  </button>
                </div>
              </div>
              <p class="text-[11px] text-slate-500 line-clamp-2 mt-1 leading-relaxed" :class="{ 'pl-3.5': !item.is_read }">
                {{ item.message }}
              </p>
            </div>
          </div>

          <!-- Footer with "Lihat Semua" Link -->
          <div class="p-2.5 border-t border-slate-100 bg-white text-center shrink-0">
            <button
              type="button"
              @click="goToAllNotifications"
              class="text-xs font-semibold text-[#0066b3] hover:text-[#004b87] hover:underline transition py-1 block w-full text-center"
            >
              Lihat Semua
            </button>
          </div>
        </div>
        </div>
      </div>

      <!-- Executive User Profile Trigger & Menu -->
      <div class="relative">
        <button
          v-if="user"
          ref="profileBtnRef"
          type="button"
          data-tour="header-profile-trigger"
          @click="toggleProfile"
          class="flex h-10 items-center gap-2.5 rounded-xl border border-slate-200/90 bg-white pl-1.5 pr-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:border-slate-300 hover:bg-slate-50/70 transition cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0066b3]"
          :class="{ 'border-blue-200 bg-blue-50/30': isProfileOpen }"
          aria-label="Menu Profil"
        >
          <div class="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#0066b3] text-[11px] font-bold tracking-tight text-white">
            {{ user.name.slice(0, 2).toUpperCase() }}
          </div>
          <div class="flex flex-col text-left max-[640px]:hidden">
            <span class="text-[13px] font-semibold text-slate-900 leading-tight">{{ user.name }}</span>
            <span class="text-[10.5px] font-medium text-slate-500 leading-tight mt-0.5">{{ user.role_name || user.role }}</span>
          </div>
          <ChevronDown
            class="h-3.5 w-3.5 text-slate-400 transition-transform duration-150 max-[640px]:hidden"
            :class="{ 'rotate-180 text-[#0066b3]': isProfileOpen }"
            aria-hidden="true"
          />
        </button>
        <div v-else class="h-10 w-36 rounded-xl shimmer-wave hidden sm:block border border-slate-200/60" aria-hidden="true"></div>

        <!-- Profile Menu Dropdown -->
        <div
          v-if="isProfileOpen"
          ref="profileDropdownRef"
          data-tour="header-profile-panel"
          class="absolute right-0 top-12 w-56 bg-white rounded-2xl shadow-2xl border border-slate-200 z-50 p-2 animate-in fade-in zoom-in-95"
        >
          <div class="p-3 border-b border-slate-100 mb-1">
            <p class="text-xs font-bold text-slate-800">{{ user?.name }}</p>
            <p class="text-[10px] text-slate-500 truncate">{{ user?.email }}</p>
            <span class="inline-block mt-1.5 px-2 py-0.5 rounded bg-blue-50 text-[#0066b3] text-[9px] font-semibold">
              Divisi: {{ user?.division || 'IT Digital' }}
            </span>
          </div>

          <button
            type="button"
            @click="handleResetAllTours"
            class="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 rounded-xl transition cursor-pointer mb-1"
          >
            <RotateCcw class="w-4 h-4 text-[#0066b3]" />
            <span>Reset Semua Panduan</span>
          </button>

          <button
            type="button"
            @click="openChangePasswordModal"
            class="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 rounded-xl transition cursor-pointer mb-1"
          >
            <KeyRound class="w-4 h-4 text-slate-500" />
            <span>Ganti Password</span>
          </button>

          <button
            @click="logout"
            class="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 rounded-xl transition cursor-pointer"
          >
            <LogOut class="w-4 h-4" />
            <span>Keluar dari Akun</span>
          </button>
        </div>
      </div>
    </div>

    <!-- Change Password Modal -->
    <ChangePasswordModal
      :is-open="isChangePasswordOpen"
      @close="isChangePasswordOpen = false"
      @success="handlePasswordChanged"
    />

    <!-- Password Changed Toast -->
    <Teleport to="body">
      <div
        v-if="passwordSuccessMessage"
        class="fixed top-5 right-5 z-50 flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-white px-4 py-3 text-xs font-semibold text-slate-800 shadow-lg animate-in fade-in"
      >
        <CheckCircle2 class="w-4 h-4 text-[#00a859] shrink-0" />
        <span>{{ passwordSuccessMessage }}</span>
        <button
          type="button"
          @click="passwordSuccessMessage = ''"
          class="ml-1 text-slate-400 hover:text-slate-600 cursor-pointer"
          aria-label="Tutup notifikasi"
        >
          <X class="w-3.5 h-3.5" />
        </button>
      </div>
    </Teleport>
  </header>
</template>

