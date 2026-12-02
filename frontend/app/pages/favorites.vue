<script setup lang="ts">
import {
  Bookmark,
  Search,
  FolderKanban,
  Layers,
  FileText,
  ArrowUpRight,
  RefreshCw,
  AlertCircle,
  Calendar,
  X,
} from 'lucide-vue-next'
import BookmarkButton from '~/components/ui/BookmarkButton.vue'
import StatusBadge from '~/components/ui/StatusBadge.vue'
import EmptyState from '~/components/ui/EmptyState.vue'
import SkeletonBase from '~/components/skeletons/SkeletonBase.vue'
import { assetUrl } from '~/composables/useApi'
import { formatDate } from '~/utils/format'
import type { BookmarkItemType, BookmarkRecord } from '~/services/bookmark.service'

type CategoryFilter = 'ALL' | BookmarkItemType
type SortOption = 'NEWEST' | 'NAME_ASC' | 'NAME_DESC'

const {
  bookmarks,
  isLoading,
  isValidating,
  errorMessage,
  syncWithLiveAccess,
} = useBookmarks()

const searchQuery = ref('')
const activeCategory = ref<CategoryFilter>('ALL')
const sortBy = ref<SortOption>('NEWEST')

onMounted(() => {
  syncWithLiveAccess()
})

const countsByCategory = computed(() => {
  let apps = 0
  let projects = 0
  let docs = 0
  for (const item of bookmarks.value) {
    if (item.item_type === 'APPLICATION') apps++
    else if (item.item_type === 'PROJECT') projects++
    else if (item.item_type === 'DOCUMENT') docs++
  }
  return {
    ALL: bookmarks.value.length,
    APPLICATION: apps,
    PROJECT: projects,
    DOCUMENT: docs,
  }
})

const categoryTabs: { id: CategoryFilter; label: string }[] = [
  { id: 'ALL', label: 'Semua' },
  { id: 'APPLICATION', label: 'Aplikasi' },
  { id: 'PROJECT', label: 'Proyek' },
  { id: 'DOCUMENT', label: 'Dokumen' },
]

const filteredBookmarks = computed<BookmarkRecord[]>(() => {
  const q = searchQuery.value.trim().toLowerCase()

  const list = bookmarks.value.filter((item) => {
    if (activeCategory.value !== 'ALL' && item.item_type !== activeCategory.value) {
      return false
    }
    if (!q) return true

    const haystack = [
      item.meta.title,
      item.meta.description,
      item.meta.project_name,
      item.meta.application_name,
      item.meta.document_category,
      item.meta.division,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()

    return haystack.includes(q)
  })

  const sorted = [...list]
  if (sortBy.value === 'NAME_ASC') {
    sorted.sort((a, b) => a.meta.title.localeCompare(b.meta.title, 'id-ID'))
  } else if (sortBy.value === 'NAME_DESC') {
    sorted.sort((a, b) => b.meta.title.localeCompare(a.meta.title, 'id-ID'))
  } else {
    sorted.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
  }
  return sorted
})

const hasActiveFilters = computed(() => {
  return Boolean(searchQuery.value.trim()) || activeCategory.value !== 'ALL'
})

const resetFilters = () => {
  searchQuery.value = ''
  activeCategory.value = 'ALL'
}

const initials = (name?: string | null) => {
  if (!name) return 'KM'
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
}

const typeLabel = (type: BookmarkItemType) => {
  if (type === 'APPLICATION') return 'Aplikasi'
  if (type === 'PROJECT') return 'Proyek'
  return 'Dokumen'
}

const openActionLabel = (type: BookmarkItemType) => {
  if (type === 'APPLICATION') return 'Buka Aplikasi'
  if (type === 'PROJECT') return 'Buka Proyek'
  return 'Buka Dokumen'
}
</script>

<template>
  <div class="page pb-20">
    <!-- Page Heading -->
    <div class="page-heading">
      <div>
        <span class="kicker">FAVORIT</span>
        <div class="flex flex-wrap items-center gap-2.5">
          <h1 class="page-title text-[1.75rem] font-bold text-slate-900 leading-tight max-[1200px]:text-2xl max-[640px]:text-xl">
            Favorit Saya
          </h1>
          <span class="inline-flex items-center rounded-lg bg-slate-100 border border-slate-200/80 px-2.5 py-0.5 text-xs font-semibold text-slate-700 tabular-nums">
            {{ bookmarks.length }} Item
          </span>
        </div>
        <p class="text-[0.95rem] text-slate-500 max-[640px]:text-sm mt-1 leading-normal">
          Akses cepat ke proyek, aplikasi, dan dokumen yang Anda simpan.
        </p>
      </div>

      <button
        type="button"
        :disabled="isLoading || isValidating"
        class="button button-secondary h-9 w-9 !p-0 rounded-xl shadow-2xs hover:shadow-xs transition flex items-center justify-center cursor-pointer shrink-0"
        :class="{ 'opacity-70 cursor-not-allowed': isLoading || isValidating }"
        title="Sinkronkan daftar favorit"
        aria-label="Sinkronkan daftar favorit"
        @click="syncWithLiveAccess"
      >
        <RefreshCw class="w-4 h-4 transition-transform duration-300" :class="{ 'animate-spin': isLoading || isValidating }" aria-hidden="true" />
      </button>
    </div>

    <!-- Subtle background sync indicator -->
    <div v-if="isValidating && bookmarks.length" class="h-1 w-full bg-blue-100/70 overflow-hidden relative rounded-full mb-4">
      <div class="h-full bg-[#0066b3] rounded-full animate-indeterminate"></div>
    </div>

    <!-- Error State Banner -->
    <div
      v-if="errorMessage"
      class="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50/70 px-5 py-3.5 text-xs text-red-700"
    >
      <div class="flex items-center gap-2.5 min-w-0">
        <AlertCircle class="h-4 w-4 shrink-0 text-[#c8102e]" aria-hidden="true" />
        <span class="font-medium">{{ errorMessage }}</span>
      </div>
      <button
        type="button"
        class="inline-flex items-center gap-1.5 rounded-xl bg-white border border-red-200 px-3 py-1.5 text-xs font-semibold text-[#c8102e] hover:bg-red-50 transition cursor-pointer"
        @click="syncWithLiveAccess"
      >
        <RefreshCw class="h-3.5 w-3.5" aria-hidden="true" />
        <span>Muat Ulang</span>
      </button>
    </div>

    <!-- Search, Category Filter & Sort Toolbar -->
    <div class="mb-5 flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
      <div class="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <!-- Search Input -->
        <div class="relative flex-1 min-w-0">
          <Search class="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" aria-hidden="true" />
          <input
            v-model="searchQuery"
            type="text"
            placeholder="Cari proyek, aplikasi, atau dokumen favorit..."
            aria-label="Cari item favorit"
            class="w-full h-10 rounded-xl border border-slate-200/90 bg-slate-50 pl-10 pr-9 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 focus:bg-white focus:border-[#0066b3] focus:outline-none focus:ring-2 focus:ring-[#0066b3]/15 transition"
          />
          <button
            v-if="searchQuery"
            type="button"
            aria-label="Hapus pencarian"
            class="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition cursor-pointer"
            @click="searchQuery = ''"
          >
            <X class="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        <!-- Sort Select -->
        <div class="flex items-center gap-2 shrink-0">
          <label for="favorites-sort" class="text-xs font-medium text-slate-500 whitespace-nowrap">
            Urutkan:
          </label>
          <select
            id="favorites-sort"
            v-model="sortBy"
            class="h-10 rounded-xl border border-slate-200/90 bg-slate-50 px-3 text-xs font-semibold text-slate-700 focus:bg-white focus:border-[#0066b3] focus:outline-none focus:ring-2 focus:ring-[#0066b3]/15 transition cursor-pointer"
          >
            <option value="NEWEST">Terbaru ditambahkan</option>
            <option value="NAME_ASC">Nama A-Z</option>
            <option value="NAME_DESC">Nama Z-A</option>
          </select>
        </div>
      </div>

      <!-- Category Filter Tabs -->
      <div class="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3" role="tablist" aria-label="Filter kategori favorit">
        <button
          v-for="tab in categoryTabs"
          :key="tab.id"
          type="button"
          role="tab"
          :aria-selected="activeCategory === tab.id"
          class="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0066b3]"
          :class="activeCategory === tab.id
            ? 'bg-[#0066b3] text-white shadow-2xs'
            : 'bg-slate-50 text-slate-600 border border-slate-200/70 hover:bg-slate-100 hover:text-slate-900'"
          @click="activeCategory = tab.id"
        >
          <span>{{ tab.label }}</span>
          <span
            class="rounded-md px-1.5 py-0.5 text-[10px] font-bold tabular-nums leading-none"
            :class="activeCategory === tab.id ? 'bg-white/20 text-white' : 'bg-white text-slate-500 border border-slate-200/70'"
          >
            {{ countsByCategory[tab.id] }}
          </span>
        </button>
      </div>
    </div>

    <!-- Loading Skeleton State -->
    <div v-if="isLoading && !bookmarks.length" class="space-y-3">
      <div
        v-for="i in 4"
        :key="i"
        class="flex items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-4"
      >
        <div class="flex items-center gap-3.5 flex-1 min-w-0">
          <SkeletonBase class="h-11 w-11 rounded-xl shrink-0" />
          <div class="space-y-2 flex-1 max-w-md">
            <SkeletonBase class="h-4 w-48 rounded" />
            <SkeletonBase class="h-3 w-72 rounded" />
          </div>
        </div>
        <div class="flex items-center gap-2 shrink-0">
          <SkeletonBase class="h-8 w-8 rounded-lg" />
          <SkeletonBase class="h-9 w-28 rounded-xl" />
        </div>
      </div>
    </div>

    <!-- Empty State: No Bookmarks Yet -->
    <div
      v-else-if="!bookmarks.length"
      class="rounded-2xl border border-slate-200/80 bg-white p-10 shadow-2xs"
    >
      <EmptyState
        :icon="Bookmark"
        title="Belum ada favorit"
        description="Tambahkan aplikasi, proyek, atau dokumen ke favorit untuk memudahkan akses di sini."
      >
        <NuxtLink
          to="/projects"
          class="button button-primary text-xs mt-4 inline-flex items-center gap-1.5"
        >
          <FolderKanban class="h-3.5 w-3.5" aria-hidden="true" />
          <span>Jelajahi Projects & Apps</span>
        </NuxtLink>
      </EmptyState>
    </div>

    <!-- Empty State: Filtered Results Empty -->
    <div
      v-else-if="!filteredBookmarks.length"
      class="rounded-2xl border border-slate-200/80 bg-white p-10 shadow-2xs"
    >
      <EmptyState
        :icon="Search"
        title="Tidak ada favorit yang cocok"
        description="Coba ubah kata kunci pencarian atau pilih kategori lain."
      >
        <button
          v-if="hasActiveFilters"
          type="button"
          class="button button-secondary text-xs mt-4 inline-flex items-center gap-1.5 cursor-pointer"
          @click="resetFilters"
        >
          <span>Reset Filter</span>
        </button>
      </EmptyState>
    </div>

    <!-- Favorites Compact Enterprise List -->
    <div v-else class="space-y-2.5">
      <article
        v-for="item in filteredBookmarks"
        :key="item.id"
        class="group flex flex-col gap-3.5 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs transition hover:border-blue-300 sm:flex-row sm:items-center sm:justify-between"
      >
        <!-- Left Info Block -->
        <div class="flex items-start gap-3.5 min-w-0 flex-1">
          <!-- Icon / Thumbnail by Item Type -->
          <template v-if="item.item_type === 'APPLICATION'">
            <img
              v-if="item.meta.image_url"
              :src="assetUrl(item.meta.image_url)!"
              :alt="item.meta.title"
              class="h-11 w-11 shrink-0 rounded-xl object-cover border border-slate-200/80"
            />
            <div
              v-else
              class="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-blue-50 text-xs font-bold text-[#0066b3] border border-blue-100"
              aria-hidden="true"
            >
              {{ initials(item.meta.title) }}
            </div>
          </template>

          <template v-else-if="item.item_type === 'PROJECT'">
            <div
              class="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-slate-100 text-[#072b5e] border border-slate-200/80"
              aria-hidden="true"
            >
              <FolderKanban class="h-5 w-5" />
            </div>
          </template>

          <template v-else>
            <div
              class="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-blue-50/70 text-[#0066b3] border border-blue-100"
              aria-hidden="true"
            >
              <FileText class="h-5 w-5" />
            </div>
          </template>

          <!-- Main Metadata -->
          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-2">
              <NuxtLink
                :to="item.meta.route"
                class="text-sm font-bold text-slate-900 hover:text-[#0066b3] transition truncate max-w-full"
              >
                {{ item.meta.title }}
              </NuxtLink>

              <span class="inline-flex items-center rounded-md bg-slate-100 border border-slate-200/70 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-600 shrink-0">
                {{ typeLabel(item.item_type) }}
              </span>

              <!-- Application Status -->
              <StatusBadge
                v-if="item.item_type === 'APPLICATION' && item.meta.status"
                :status="item.meta.status"
              />

              <!-- Document Category -->
              <span
                v-if="item.item_type === 'DOCUMENT' && item.meta.document_category"
                class="inline-flex items-center rounded-md bg-blue-50 border border-blue-200/70 px-2 py-0.5 font-mono text-[10px] font-bold text-[#0066b3] shrink-0"
              >
                {{ item.meta.document_category }}
              </span>
            </div>

            <!-- Description (Application & Project) -->
            <p
              v-if="item.meta.description"
              class="mt-1 line-clamp-1 text-xs text-slate-500"
            >
              {{ item.meta.description }}
            </p>

            <!-- Contextual Secondary Meta -->
            <div class="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
              <!-- Application context: Project name -->
              <span v-if="item.item_type === 'APPLICATION' && item.meta.project_name" class="inline-flex items-center gap-1 min-w-0">
                <FolderKanban class="h-3 w-3 text-slate-400 shrink-0" aria-hidden="true" />
                <span class="truncate">{{ item.meta.project_name }}</span>
              </span>

              <!-- Project context: App count & Division -->
              <span v-if="item.item_type === 'PROJECT' && item.meta.applications_count != null" class="inline-flex items-center gap-1">
                <Layers class="h-3 w-3 text-[#0066b3] shrink-0" aria-hidden="true" />
                <span>{{ item.meta.applications_count }} aplikasi</span>
              </span>
              <span v-if="item.item_type === 'PROJECT' && item.meta.division" class="truncate">
                {{ item.meta.division }}
              </span>

              <!-- Document context: Related App / Project & Date -->
              <span v-if="item.item_type === 'DOCUMENT' && (item.meta.application_name || item.meta.project_name)" class="inline-flex items-center gap-1 min-w-0">
                <Layers class="h-3 w-3 text-slate-400 shrink-0" aria-hidden="true" />
                <span class="truncate">
                  {{ [item.meta.application_name, item.meta.project_name].filter(Boolean).join(' · ') }}
                </span>
              </span>
              <span v-if="item.item_type === 'DOCUMENT' && item.meta.document_date" class="inline-flex items-center gap-1">
                <Calendar class="h-3 w-3 text-slate-400 shrink-0" aria-hidden="true" />
                <span>{{ formatDate(item.meta.document_date) }}</span>
              </span>

              <!-- Saved timestamp -->
              <span class="text-slate-400">
                Disimpan {{ formatDate(item.created_at) }}
              </span>
            </div>
          </div>
        </div>

        <!-- Right Actions -->
        <div class="flex items-center justify-end gap-2 shrink-0 border-t border-slate-100 pt-3 sm:border-t-0 sm:pt-0">
          <BookmarkButton
            :item-id="item.item_id"
            :item-type="item.item_type"
            :meta="item.meta"
            size="md"
          />

          <NuxtLink
            :to="item.meta.route"
            class="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200/90 bg-white hover:bg-blue-50/60 hover:border-blue-200 hover:text-[#0066b3] px-3.5 h-9 text-xs font-semibold text-slate-700 transition cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0066b3]"
          >
            <span>{{ openActionLabel(item.item_type) }}</span>
            <ArrowUpRight class="h-3.5 w-3.5" aria-hidden="true" />
          </NuxtLink>
        </div>
      </article>
    </div>
  </div>
</template>
