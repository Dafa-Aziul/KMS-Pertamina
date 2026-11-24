import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/vue-query'
import type { Ref } from 'vue'
import { queryKeys } from '~/constants/queryKeys'

export function useApprovalQueries() {
  const { fetchApi } = useApi()
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const globalPendingCount = useState<number>('global_pending_approvals_count', () => 0)

  const usePendingApprovals = (
    mode: Ref<'my_turn' | 'all_in_review'>,
    options?: { enabled?: any }
  ) => {
    return useQuery({
      queryKey: computed(() => queryKeys.approvals.pending(mode.value, user.value?.id)),
      queryFn: async () => {
        const res = await fetchApi<any>(`/approvals/pending?mode=${mode.value}`)
        const items = Array.isArray(res.data) ? res.data : (res.data?.items || [])
        if (mode.value === 'my_turn') {
          globalPendingCount.value = items.length
        }
        return items
      },
      enabled: options?.enabled,
    })
  }

  const useApprovalLogs = (
    actionFilter: Ref<'ALL' | 'APPROVED' | 'REJECTED'>,
    options?: { enabled?: any }
  ) => {
    return useQuery({
      queryKey: computed(() => queryKeys.approvals.logs({ action: actionFilter.value })),
      queryFn: async () => {
        const url = actionFilter.value !== 'ALL'
          ? `/approvals?limit=50&action=${actionFilter.value}`
          : '/approvals?limit=50'
        const res = await fetchApi<any>(url)
        return Array.isArray(res.data) ? res.data : (res.data?.items || [])
      },
      placeholderData: keepPreviousData,
      enabled: options?.enabled,
    })
  }

  const useApprovalAction = () => {
    return useMutation({
      mutationFn: async ({
        versionId,
        action,
        comments,
      }: {
        versionId: string
        action: 'APPROVED' | 'REJECTED'
        comments?: string | null
      }) => {
        return await fetchApi<any>(`/approvals/${versionId}/action`, {
          method: 'POST',
          body: { action, comments },
        })
      },
      onSuccess: () => {
        // Hierarchical invalidation: Refreshes pending items and audit logs
        queryClient.invalidateQueries({ queryKey: queryKeys.approvals.all })
      },
    })
  }

  return {
    usePendingApprovals,
    useApprovalLogs,
    useApprovalAction,
  }
}
