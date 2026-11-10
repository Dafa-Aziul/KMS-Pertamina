import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/vue-query'
import type { Ref } from 'vue'
import { queryKeys } from '~/constants/queryKeys'

export function useProjectQueries() {
  const { fetchApi } = useApi()
  const queryClient = useQueryClient()

  const useProjectsList = (params: {
    page: Ref<number>
    search: Ref<string>
    functionId: Ref<string>
    limit?: number
  }) => {
    const limit = params.limit || 12
    return useQuery({
      queryKey: computed(() =>
        queryKeys.projects.list({
          page: params.page.value,
          search: params.search.value,
          functionId: params.functionId.value,
          limit,
        })
      ),
      queryFn: async () => {
        let url = `/projects?page=${params.page.value}&limit=${limit}`
        if (params.search.value) url += `&search=${encodeURIComponent(params.search.value)}`
        if (params.functionId.value) url += `&function_id=${params.functionId.value}`
        const res = await fetchApi<any>(url)
        return {
          items: Array.isArray(res.data) ? res.data : (res.data?.items || []),
          meta: res.meta || null,
        }
      },
      placeholderData: keepPreviousData,
    })
  }

  const useProjectDetail = (projectId: Ref<string> | string) => {
    const idRef = isRef(projectId) ? projectId : ref(projectId)
    return useQuery({
      queryKey: computed(() => queryKeys.projects.detail(idRef.value)),
      queryFn: async () => {
        if (!idRef.value) return null
        const res = await fetchApi<any>(`/projects/${idRef.value}`)
        return res.data || null
      },
      enabled: computed(() => Boolean(idRef.value)),
      placeholderData: keepPreviousData,
    })
  }

  const invalidateProjects = () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.projects.all })
  }

  return {
    useProjectsList,
    useProjectDetail,
    invalidateProjects,
  }
}
