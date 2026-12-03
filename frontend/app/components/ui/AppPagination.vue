<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    currentPage: number
    totalPages: number
    totalItems?: number
    disabled?: boolean
    perPage?: number
    perPageOptions?: number[]
  }>(),
  {
    currentPage: 1,
    totalPages: 1,
    totalItems: 0,
    disabled: false,
    perPage: undefined,
    perPageOptions: undefined,
  }
)

const emit = defineEmits<{
  (e: 'change-page', page: number): void
  (e: 'update:perPage', perPage: number): void
}>()

const onPerPageSelect = (event: Event) => {
  const val = Number((event.target as HTMLSelectElement).value)
  if (!Number.isNaN(val) && val > 0 && val !== props.perPage) {
    emit('update:perPage', val)
  }
}

const inputPage = ref(props.currentPage)

watch(
  () => props.currentPage,
  (val) => {
    inputPage.value = val
  }
)

const onPageChange = (target: number) => {
  if (target < 1 || target > props.totalPages || target === props.currentPage || props.disabled) {
    return
  }
  emit('change-page', target)
}

const handleJump = () => {
  const val = Number(inputPage.value)
  if (!isNaN(val) && val >= 1 && val <= props.totalPages && val !== props.currentPage) {
    emit('change-page', val)
  } else {
    inputPage.value = props.currentPage
  }
}
</script>

<template>
  <div
    v-if="totalPages > 1 || totalItems > 0"
    class="my-6 flex max-w-full flex-wrap items-center justify-between gap-3 px-2 max-[768px]:flex-col max-[768px]:items-stretch max-[768px]:gap-3"
  >
    <div class="flex flex-wrap items-center gap-2 max-[768px]:justify-center">
      <span class="text-sm font-normal leading-6 text-slate-500">
        Halaman {{ currentPage }} dari {{ totalPages }}
      </span>

      <div class="flex items-center gap-1">
        <!-- First Page -->
        <span class="inline-flex rounded-lg p-[1px] bg-slate-200">
          <button
            type="button"
            aria-label="First page"
            :disabled="currentPage <= 1 || disabled"
            class="grid h-8 w-8 place-items-center rounded-[7px] text-lg leading-none transition text-slate-700 hover:bg-slate-50 disabled:text-slate-400 disabled:cursor-not-allowed bg-white"
            @click="onPageChange(1)"
          >
            «
          </button>
        </span>

        <!-- Previous Page -->
        <span class="inline-flex rounded-lg p-[1px] bg-slate-200">
          <button
            type="button"
            aria-label="Previous page"
            :disabled="currentPage <= 1 || disabled"
            class="grid h-8 w-8 place-items-center rounded-[7px] text-lg leading-none transition text-slate-700 hover:bg-slate-50 disabled:text-slate-400 disabled:cursor-not-allowed bg-white"
            @click="onPageChange(currentPage - 1)"
          >
            ‹
          </button>
        </span>

        <!-- Jump to page input -->
        <input
          type="number"
          inputmode="numeric"
          min="1"
          :max="totalPages"
          aria-label="Page number"
          v-model="inputPage"
          @keyup.enter="handleJump"
          @blur="handleJump"
          :disabled="disabled"
          class="flex h-8 w-[72px] items-center justify-center rounded-lg border border-slate-200 bg-white px-2 text-center text-sm font-semibold leading-6 text-slate-900 outline-none transition focus:border-[#0066b3] focus:ring-2 focus:ring-blue-500/10 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
        />

        <!-- Next Page -->
        <span class="inline-flex rounded-lg p-[1px] bg-[#0066b3]">
          <button
            type="button"
            aria-label="Next page"
            :disabled="currentPage >= totalPages || disabled"
            class="grid h-8 w-8 place-items-center rounded-[7px] text-lg leading-none transition hover:bg-blue-50 disabled:text-slate-400 disabled:bg-slate-200 disabled:cursor-not-allowed bg-white text-[#0066b3]"
            @click="onPageChange(currentPage + 1)"
          >
            ›
          </button>
        </span>

        <!-- Last Page -->
        <span class="inline-flex rounded-lg p-[1px] bg-[#0066b3]">
          <button
            type="button"
            aria-label="Last page"
            :disabled="currentPage >= totalPages || disabled"
            class="grid h-8 w-8 place-items-center rounded-[7px] text-lg leading-none text-white transition hover:opacity-90 disabled:text-slate-400 disabled:bg-slate-200 disabled:cursor-not-allowed bg-[#0066b3]"
            @click="onPageChange(totalPages)"
          >
            »
          </button>
        </span>
      </div>
    </div>

    <div class="flex flex-wrap items-center gap-3 whitespace-nowrap text-sm font-normal leading-5 text-slate-500 max-[768px]:justify-center">
      <div v-if="perPageOptions?.length && perPage !== undefined" class="flex items-center gap-1.5">
        <span class="text-xs text-slate-500">Tampilkan</span>
        <select
          :value="perPage"
          :disabled="disabled"
          aria-label="Jumlah data per halaman"
          class="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-semibold text-slate-700 outline-none focus:border-[#0066b3] disabled:cursor-not-allowed disabled:opacity-50"
          @change="onPerPageSelect"
        >
          <option v-for="opt in perPageOptions" :key="opt" :value="opt">
            {{ opt }}
          </option>
        </select>
        <span class="text-xs text-slate-500">/ halaman</span>
      </div>
      <span>Total {{ totalItems }} data terdaftar</span>
    </div>
  </div>
</template>
