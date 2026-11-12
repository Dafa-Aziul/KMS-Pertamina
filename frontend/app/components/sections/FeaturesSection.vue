<script setup lang="ts">
import { Zap, Workflow, MonitorSmartphone, ChevronDown, ExternalLink } from 'lucide-vue-next'
import EmptyState from '~/components/ui/EmptyState.vue'

defineProps<{ features: any[] }>()

const expanded = ref<string | null>(null)
const toggle = (id: string) => {
  expanded.value = expanded.value === id ? null : id
}
</script>

<template>
  <EmptyState
    v-if="!features.length"
    :icon="Zap"
    title="Belum ada fitur"
    description="Fitur aplikasi beserta diagram alur dan mockup layarnya belum didokumentasikan."
  />
  <div v-else class="space-y-3.5 p-6">
    <div v-for="feature in features" :key="feature.id" class="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xs">
      <button
        type="button"
        class="flex w-full items-start gap-3.5 p-4 sm:p-5 text-left transition hover:bg-slate-50/60"
        :aria-expanded="expanded === feature.id"
        @click="toggle(feature.id)"
      >
        <div class="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-blue-50 text-[#0066b3] border border-blue-100 shadow-2xs">
          <Zap class="h-4 w-4" />
        </div>
        <div class="min-w-0 flex-1">
          <p class="text-sm font-bold text-slate-900">{{ feature.feature_name }}</p>
          <p class="mt-0.5 text-xs leading-relaxed text-slate-500">{{ feature.description }}</p>
          <div class="mt-2.5 flex flex-wrap items-center gap-1.5">
            <span
              v-for="role in feature.roles || []"
              :key="role.id"
              class="rounded-[30px] border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-semibold text-slate-600"
            >
              {{ role.role_name }}
            </span>
            <span class="text-xs text-slate-400 font-medium">
              {{ feature.flows?.length || 0 }} flow · {{ feature.screens?.length || 0 }} screen
              <template v-if="feature.build_date"> · dibangun {{ formatDate(feature.build_date) }}</template>
            </span>
          </div>
        </div>
        <ChevronDown class="mt-1 h-4 w-4 shrink-0 text-slate-400 transition" :class="{ 'rotate-180': expanded === feature.id }" />
      </button>

      <div v-if="expanded === feature.id" class="space-y-5 border-t border-slate-200/80 bg-slate-50/40 p-5">
        <div>
          <p class="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-700">
            <Workflow class="h-4 w-4 text-[#0066b3]" /> Diagram Alur
          </p>
          <p v-if="!feature.flows?.length" class="text-xs text-slate-400">Belum ada diagram alur.</p>
          <div v-else class="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            <figure v-for="flow in feature.flows" :key="flow.id" class="overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-2xs">
              <a v-if="flow.preview_url" :href="assetUrl(flow.preview_url)!" target="_blank" rel="noopener noreferrer">
                <img :src="assetUrl(flow.preview_url)!" :alt="flow.flow_name" class="h-32 w-full bg-slate-100 object-contain" loading="lazy" />
              </a>
              <figcaption class="p-3.5">
                <p class="text-xs font-bold text-slate-900">{{ flow.flow_name }}</p>
                <p class="text-xs text-slate-500 mt-0.5">{{ flow.flow_type }}</p>
                <a
                  v-if="flow.source_url"
                  :href="flow.source_url"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-[#0066b3] hover:underline"
                >
                  Sumber <ExternalLink class="h-3.5 w-3.5" />
                </a>
              </figcaption>
            </figure>
          </div>
        </div>

        <div>
          <p class="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-700">
            <MonitorSmartphone class="h-4 w-4 text-[#0066b3]" /> Mockup Layar
          </p>
          <p v-if="!feature.screens?.length" class="text-xs text-slate-400">Belum ada mockup layar.</p>
          <div v-else class="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            <figure v-for="screen in feature.screens" :key="screen.id" class="overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-2xs">
              <a v-if="screen.image_url" :href="assetUrl(screen.image_url)!" target="_blank" rel="noopener noreferrer">
                <img :src="assetUrl(screen.image_url)!" :alt="screen.screen_name" class="h-32 w-full bg-slate-100 object-contain" loading="lazy" />
              </a>
              <figcaption class="p-3.5">
                <p class="text-xs font-bold text-slate-900">{{ screen.screen_name }}</p>
                <p v-if="screen.description" class="text-xs text-slate-500 mt-0.5">{{ screen.description }}</p>
              </figcaption>
            </figure>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

