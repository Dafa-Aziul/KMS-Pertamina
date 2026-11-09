export const API_BASE_URL = 'http://localhost:5000/api/v1'
export const BACKEND_ORIGIN = new URL(API_BASE_URL).origin

// Public storage paths come back relative (e.g. /storage/public/...), so they need the backend origin.
export function assetUrl(path?: string | null): string | null {
  if (!path) return null
  if (/^https?:\/\//.test(path)) return path
  return `${BACKEND_ORIGIN}${path.startsWith('/') ? path : '/' + path}`
}

export interface ApiResponse<T = any> {
  success: boolean
  message: string
  data: T
  error?: string
  meta?: {
    page: number
    limit: number
    total_items: number
    total_pages: number
    has_next: boolean
    has_prev: boolean
  }
}

export function useApi() {
  const fetchApi = async <T = any>(
    path: string,
    opts: {
      method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
      body?: any
      query?: Record<string, any>
      headers?: Record<string, string>
    } = {}
  ): Promise<ApiResponse<T>> => {
    const url = `${API_BASE_URL}${path.startsWith('/') ? path : '/' + path}`

    try {
      const response = await $fetch<ApiResponse<T>>(url, {
        method: opts.method || 'GET',
        body: opts.body,
        query: opts.query,
        headers: {
          ...opts.headers,
        },
        credentials: 'include', // WAJIB untuk mengirim & menerima HttpOnly cookie kms_token
      })

      return response
    } catch (err: any) {
      const errorData = err?.data || {}
      throw {
        status: err?.status || 500,
        code: errorData.error || 'NETWORK_ERROR',
        message: errorData.message || err.message || 'Terjadi kesalahan sistem',
        details: errorData.details,
      }
    }
  }

  return {
    fetchApi,
    API_BASE_URL,
  }
}
