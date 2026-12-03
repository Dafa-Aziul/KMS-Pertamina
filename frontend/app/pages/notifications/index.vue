<script setup lang="ts">
import {
  Bell,
  CheckCheck,
  RefreshCw,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Trash2,
} from 'lucide-vue-next'
import {
  formatNotificationDateGroup,
  formatNotificationTime,
} from '~/utils/format'
import { resolveNotificationRoute } from '~/utils/notification-resolver'
import { useNotificationQueries } from '~/composables/useNotificationQueries'
import type { NotificationItem } from '~/types/notification'

const {
  useNotificationsList,
  useMarkAsReadMutation,
  useMarkAllAsReadMutation,
  useDeleteNotificationMutation,
} = useNotificationQueries()

// Filters & Pagination State
const filterMode = ref<'all' | 'unread'>('all')
const page = ref(1)
const limit = ref(25)

// TanStack Query for notifications list
const {
  data: notifData,
  isLoading,
  isFetching,
  error: queryError,
  refetch: loadNotifications,
} = useNotificationsList({
  page,
  limit,
  unreadOnly: computed(() => filterMode.value === 'unread'),
})

// Mutations
const { mutateAsync: markAsReadMutation } = useMarkAsReadMutation()
const { mutateAsync: markAllAsReadMutation, isPending: isMarkingAllRead } = useMarkAllAsReadMutation()
const { mutateAsync: deleteNotificationMutation } = useDeleteNotificationMutation()

const handleDeleteNotification = async (id: string) => {
  try {
    await deleteNotificationMutation(id)
  } catch {
    // non-blocking
  }
}

const notifications = computed<NotificationItem[]>(() => notifData.value?.items || [])
const unreadCount = computed<number>(() => notifData.value?.unread_count ?? 0)
const meta = computed(() => notifData.value?.meta || null)
const totalNotifications = computed(() => meta.value?.total_items ?? notifications.value.length)

// Group notifications by date (PREMCO Reference Pattern)
interface NotificationGroup {
  dateKey: string
  dateLabel: string
  items: NotificationItem[]
}

const groupedNotifications = computed<NotificationGroup[]>(() => {
  const groups: Record<string, NotificationGroup> = {}

  for (const item of notifications.value) {
    const d = new Date(item.created_at)
    // Key format: YYYY-MM-DD for deterministic ordering
    const dateKey = !Number.isNaN(d.getTime())
      ? d.toISOString().slice(0, 10)
      : 'UNKNOWN'

    if (!groups[dateKey]) {
      groups[dateKey] = {
        dateKey,
        dateLabel: formatNotificationDateGroup(item.created_at),
        items: [],
      }
    }
    groups[dateKey].items.push(item)
  }

  // Sort groups descending by dateKey
  return Object.values(groups).sort((a, b) => b.dateKey.localeCompare(a.dateKey))
})

const handleNotificationClick = async (item: NotificationItem) => {
  if (!item.is_read) {
    try {
      await markAsReadMutation(item.id)
    } catch {
      // non-blocking
    }
  }

  const target = resolveNotificationRoute(item)
  if (target) {
    await navigateTo(target)
  }
}

const handleMarkAllRead = async () => {
  try {
    await markAllAsReadMutation()
  } catch {
    // non-blocking
  }
}

const handlePageChange = (newPage: number) => {
  page.value = newPage
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

watch(filterMode, () => {
  page.value = 1
})
</script>

<template>
  <div class="page pb-12">
    <!-- Page Heading -->
    <div class="page-heading">
      <div>
        <span class="kicker">SISTEM & TATA KELOLA</span>
        <h1 class="page-title">Notifikasi</h1>
        <p>Daftar seluruh notifikasi aktivitas pada sistem KMS Pertamina.</p>
      </div>

      <div class="flex items-center gap-2">
        <button
          v-if="unreadCount > 0"
          @click="handleMarkAllRead"
          :disabled="isMarkingAllRead"
          class="button button-secondary shadow-xs text-xs font-semibold"
          title="Tandai semua notifikasi sebagai sudah dibaca"
        >
          <CheckCheck class="h-3.5 w-3.5 text-[#0066b3]" />
          <span>Tandai Semua Dibaca</span>
        </button>

        <button
          type="button"
          @click="() => loadNotifications()"
          :disabled="isLoading || isFetching"
          class="button button-secondary h-9 w-9 !p-0 rounded-xl shadow-xs flex items-center justify-center cursor-pointer"
          title="Muat ulang daftar notifikasi"
          aria-label="Muat ulang daftar notifikasi"
        >
          <RefreshCw class="h-4 w-4" :class="{ 'animate-spin': isFetching }" />
        </button>
      </div>
    </div>

    <!-- Error Alert Banner -->
    <div
      v-if="queryError"
      class="mb-6 flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800"
    >
      <div class="flex items-center gap-2">
        <AlertCircle class="h-4 w-4 shrink-0 text-red-600" />
        <span>Gagal memuat daftar notifikasi. Silakan coba kembali.</span>
      </div>
      <button
        @click="() => loadNotifications()"
        class="font-semibold text-red-700 underline hover:text-red-900"
      >
        Coba Lagi
      </button>
    </div>

    <!-- Main Notification Card Container (PREMCO Reference UI & Clean KMS Visuals) -->
    <div class="rounded-2xl border border-[#eaf1f6] bg-white p-6 sm:p-8 shadow-[0_6px_22px_rgba(23,70,111,0.07)]">
      <!-- Container Sub-Header -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
        <div>
          <h2 class="text-base font-bold text-slate-900 tracking-tight">Semua Notifikasi</h2>
          <p class="text-xs text-slate-400 mt-0.5">
            {{ totalNotifications }} notifikasi total
            <span v-if="unreadCount > 0" class="text-slate-300 mx-1">•</span>
            <span v-if="unreadCount > 0" class="text-[#0066b3] font-semibold">{{ unreadCount }} belum dibaca</span>
          </p>
        </div>

        <!-- Filter Tabs (Semua / Belum Dibaca) -->
        <div class="flex items-center gap-2">
          <button
            @click="filterMode = 'all'"
            class="px-3.5 py-1.5 rounded-xl text-xs font-semibold transition"
            :class="filterMode === 'all'
              ? 'bg-[#0066b3] text-white shadow-xs'
              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'"
          >
            Semua
          </button>
          <button
            @click="filterMode = 'unread'"
            class="px-3.5 py-1.5 rounded-xl text-xs font-semibold transition flex items-center gap-1.5"
            :class="filterMode === 'unread'
              ? 'bg-[#0066b3] text-white shadow-xs'
              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'"
          >
            <span>Belum Dibaca</span>
            <span
              v-if="unreadCount > 0"
              class="px-1.5 py-0.2 rounded-full text-[10px] font-bold"
              :class="filterMode === 'unread' ? 'bg-white/20 text-white' : 'bg-[#0066b3] text-white'"
            >
              {{ unreadCount }}
            </span>
          </button>
        </div>
      </div>

      <!-- Loading Skeleton (Initial Load) -->
      <div v-if="isLoading && !notifications.length" class="space-y-6 py-6 min-h-[300px]">
        <div v-for="i in 3" :key="i" class="space-y-3">
          <div class="h-3 w-28 bg-slate-200 animate-pulse rounded"></div>
          <div class="space-y-2">
            <div class="h-14 bg-slate-100 animate-pulse rounded-xl"></div>
            <div class="h-14 bg-slate-100 animate-pulse rounded-xl"></div>
          </div>
        </div>
      </div>

      <!-- Empty State -->
      <div
        v-else-if="!groupedNotifications.length"
        class="py-16 text-center text-slate-400"
      >
        <div class="w-12 h-12 rounded-2xl bg-blue-50 text-[#0066b3] flex items-center justify-center mx-auto mb-3">
          <Bell class="w-6 h-6" />
        </div>
        <h3 class="text-sm font-bold text-slate-800">
          {{ filterMode === 'unread' ? 'Tidak ada notifikasi belum dibaca' : 'Belum ada notifikasi' }}
        </h3>
        <p class="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
          {{ filterMode === 'unread'
            ? 'Bagus sekali! Semua notifikasi aktivitas telah Anda baca.'
            : 'Seluruh pembaruan versi, persetujuan dokumen, dan penugasan akan dicatat di sini.' }}
        </p>
      </div>

      <!-- Grouped Notifications by Date (PREMCO Reference UI) -->
      <div v-else class="space-y-8 pt-6">
        <div
          v-for="group in groupedNotifications"
          :key="group.dateKey"
          class="space-y-2"
        >
          <!-- Date Group Header (uppercase, subtle tracking-wider) -->
          <div class="sticky top-0 bg-white/95 backdrop-blur-xs py-1 z-10">
            <span class="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              {{ group.dateLabel }}
            </span>
          </div>

          <!-- Notification Items under Date Group -->
          <div class="divide-y divide-slate-100">
            <div
              v-for="item in group.items"
              :key="item.id"
              @click="handleNotificationClick(item)"
              class="py-3.5 px-3 rounded-xl hover:bg-slate-50/80 transition cursor-pointer flex items-start justify-between gap-4 group"
              :class="{ 'bg-blue-50/20': !item.is_read }"
            >
              <!-- Left side: Title & Description -->
              <div class="space-y-1 flex-1 min-w-0">
                <div class="flex items-center gap-2">
                  <!-- Unread indicator dot -->
                  <span
                    v-if="!item.is_read"
                    class="w-2 h-2 rounded-full bg-[#0066b3] shrink-0"
                    title="Belum dibaca"
                  />
                  <h4 class="text-sm font-semibold text-slate-900 group-hover:text-[#0066b3] transition">
                    {{ item.title }}
                  </h4>
                </div>
                <p
                  class="text-xs text-slate-600 leading-relaxed"
                  :class="{ 'pl-4': !item.is_read }"
                >
                  {{ item.message }}
                </p>
              </div>

              <!-- Right side: Timestamp, Link Icon & Delete Button -->
              <div class="shrink-0 flex items-center gap-2 pt-0.5">
                <span class="text-xs font-mono text-slate-400 whitespace-nowrap">
                  {{ formatNotificationTime(item.created_at) }}
                </span>
                <ExternalLink
                  v-if="item.application_id || item.project_id || item.version_id"
                  class="w-3.5 h-3.5 text-slate-300 group-hover:text-[#0066b3] transition shrink-0"
                  title="Buka rincian"
                />
                <button
                  type="button"
                  @click.stop="handleDeleteNotification(item.id)"
                  class="p-1 rounded-md text-slate-300 hover:text-red-500 hover:bg-red-50 transition cursor-pointer"
                  title="Hapus notifikasi"
                >
                  <Trash2 class="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Pagination Controls (if total_pages > 1) -->
      <div
        v-if="meta && meta.total_pages > 1"
        class="mt-8 pt-5 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500"
      >
        <span>
          Menampilkan halaman <strong>{{ meta.page }}</strong> dari <strong>{{ meta.total_pages }}</strong> (Total {{ meta.total_items }} notifikasi)
        </span>

        <div class="flex items-center gap-2">
          <button
            @click="handlePageChange(page - 1)"
            :disabled="!meta.has_prev"
            class="button button-secondary text-xs px-3 py-1.5"
            :class="{ 'opacity-50 cursor-not-allowed': !meta.has_prev }"
          >
            <ChevronLeft class="w-3.5 h-3.5" />
            <span>Sebelumnya</span>
          </button>

          <button
            @click="handlePageChange(page + 1)"
            :disabled="!meta.has_next"
            class="button button-secondary text-xs px-3 py-1.5"
            :class="{ 'opacity-50 cursor-not-allowed': !meta.has_next }"
          >
            <span>Selanjutnya</span>
            <ChevronRight class="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
