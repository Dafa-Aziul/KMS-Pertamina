import { useQuery, useQueryClient, keepPreviousData } from '@tanstack/vue-query'
import type { Ref } from 'vue'
import { queryKeys } from '~/constants/queryKeys'

export function useAdminQueries() {
  const { fetchApi } = useApi()
  const queryClient = useQueryClient()

  const useAdminUsers = (params: {
    page: Ref<number>
    search: Ref<string>
    division: Ref<string>
    limit?: number
  }) => {
    const limit = params.limit || 15
    return useQuery({
      queryKey: computed(() =>
        queryKeys.admin.users({
          page: params.page.value,
          search: params.search.value,
          division: params.division.value,
          limit,
        })
      ),
      queryFn: async () => {
        let url = `/users?page=${params.page.value}&limit=${limit}`
        if (params.search.value) url += `&search=${encodeURIComponent(params.search.value)}`
        if (params.division.value) url += `&division=${encodeURIComponent(params.division.value)}`
        const res = await fetchApi<any>(url)
        return {
          items: Array.isArray(res.data) ? res.data : (res.data?.items || []),
          meta: res.meta || null,
        }
      },
      placeholderData: keepPreviousData,
    })
  }

  const useAdminRoles = (params: {
    search: Ref<string>
    typeFilter: Ref<string>
    userFilter: Ref<string>
  }) => {
    return useQuery({
      queryKey: computed(() =>
        queryKeys.admin.roles({
          search: params.search.value,
          type: params.typeFilter.value,
          user: params.userFilter.value,
        })
      ),
      queryFn: async () => {
        let url = '/roles'
        const q: string[] = []
        if (params.search.value) q.push(`search=${encodeURIComponent(params.search.value)}`)
        if (params.typeFilter.value) q.push(`type=${params.typeFilter.value}`)
        if (params.userFilter.value) q.push(`user_id=${params.userFilter.value}`)
        if (q.length > 0) url += `?${q.join('&')}`
        const res = await fetchApi<any>(url)
        return Array.isArray(res.data) ? res.data : (res.data?.items || [])
      },
      placeholderData: keepPreviousData,
    })
  }

  const invalidateAdmin = () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.admin.roles({}) })
    queryClient.invalidateQueries({ queryKey: queryKeys.admin.users({}) })
  }

  return {
    useAdminUsers,
    useAdminRoles,
    invalidateAdmin,
  }
}
