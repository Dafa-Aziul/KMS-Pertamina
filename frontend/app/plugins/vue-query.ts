import { VueQueryPlugin, QueryClient, dehydrate, hydrate } from '@tanstack/vue-query'

export default defineNuxtPlugin((nuxtApp) => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 1000 * 60 * 2, // 2 minutes: instant tab/route transitions
        gcTime: 1000 * 60 * 10,   // 10 minutes: keep inactive cache in memory
        refetchOnWindowFocus: false, // Calm enterprise intranet behavior
        retry: (failureCount, error: any) => {
          // Do not retry on client errors (401, 403, 404, 422)
          const status = error?.status ?? error?.statusCode
          if (status && status < 500) return false
          return failureCount < 1
        },
      },
    },
  })

  nuxtApp.vueApp.use(VueQueryPlugin, { queryClient })

  if (import.meta.server) {
    nuxtApp.hooks.hook('app:rendered', () => {
      try {
        nuxtApp.payload.vueQueryState = dehydrate(queryClient, {
          shouldDehydrateQuery: (query) => query.state.status === 'success',
        })
      } catch {
        // Prevent dev server crash on non-serializable states
      }
    })
  }

  if (import.meta.client) {
    nuxtApp.hooks.hook('app:created', () => {
      if (nuxtApp.payload.vueQueryState) {
        hydrate(queryClient, nuxtApp.payload.vueQueryState)
      }
    })
  }

  return {
    provide: {
      queryClient,
    },
  }
})
