import { useQuery, useQueryClient } from '@tanstack/vue-query'
import { queryKeys } from '~/constants/queryKeys'

export function useDashboardQueries() {
  const { fetchApi } = useApi()
  const queryClient = useQueryClient()

  const useDashboardSummary = () => {
    return useQuery({
      queryKey: queryKeys.dashboard.summary(),
      queryFn: async () => {
        const res = await fetchApi<any>('/dashboard/summary')
        return res.data || null
      },
    })
  }

  const invalidateDashboard = () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all })
  }

  return {
    useDashboardSummary,
    invalidateDashboard,
  }
}
