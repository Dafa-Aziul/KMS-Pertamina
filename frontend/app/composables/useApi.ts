import { closeGlobalSse } from '~/composables/useNotifications'
import { destroyActiveTourInstance } from '~/composables/useProductTour'

export const DEFAULT_API_BASE_URL = 'http://localhost:5000/api/v1'

let cachedApiBaseUrl: string | null = null
let isHandlingSessionExpiry = false

/**
 * Mendapatkan API Base URL secara dinamis dari Nuxt RuntimeConfig
 * Mendukung override via environment variable NUXT_PUBLIC_API_BASE
 */
export function getApiBaseUrl(): string {
  if (cachedApiBaseUrl) return cachedApiBaseUrl
  try {
    const config = useRuntimeConfig()
    const base = (config.public?.apiBase as string) || DEFAULT_API_BASE_URL
    if (base) {
      cachedApiBaseUrl = base
      return base
    }
  } catch {
    // fallback
  }
  return DEFAULT_API_BASE_URL
}

export const API_BASE_URL = DEFAULT_API_BASE_URL
export const BACKEND_ORIGIN = new URL(DEFAULT_API_BASE_URL).origin

// Public storage paths come back relative (e.g. /storage/public/...), so they need the backend origin.
export function assetUrl(path?: string | null): string | null {
  if (!path) return null
  if (/^https?:\/\//.test(path)) return path
  const base = getApiBaseUrl()
  let origin = BACKEND_ORIGIN
  try {
    origin = new URL(base).origin
  } catch {
    if (typeof window !== 'undefined') {
      origin = window.location.origin
    }
  }
  return `${origin}${path.startsWith('/') ? path : '/' + path}`
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = window.URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.URL.revokeObjectURL(url)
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
  let authUser: Ref<any> | null = null
  let authPermissions: Ref<string[]> | null = null
  let sseConnected: Ref<boolean> | null = null
  let pendingApprovalsCount: Ref<number> | null = null
  try {
    authUser = useState<any>('auth_user', () => null)
    authPermissions = useState<string[]>('auth_permissions', () => [])
    sseConnected = useState<boolean>('notifications_sse_connected', () => false)
    pendingApprovalsCount = useState<number>('global_pending_approvals_count', () => 0)
  } catch {
    // Allow useApi() fallback if invoked outside Nuxt context
  }

  const fetchApi = async <T = any>(
    path: string,
    opts: {
      method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
      body?: any
      query?: Record<string, any>
      headers?: Record<string, string>
      signal?: AbortSignal
    } = {}
  ): Promise<ApiResponse<T>> => {
    const baseUrl = getApiBaseUrl()
    const url = `${baseUrl}${path.startsWith('/') ? path : '/' + path}`
    const method = opts.method || 'GET'

    try {
      const headers: Record<string, string> = { ...opts.headers }
      if (import.meta.server) {
        try {
          const reqHeaders = useRequestHeaders(['cookie'])
          if (reqHeaders?.cookie) {
            headers.cookie = reqHeaders.cookie
          }
        } catch {
          // ignore
        }
      }

      const response = await $fetch<ApiResponse<T>>(url, {
        method,
        body: opts.body,
        query: opts.query,
        headers,
        signal: opts.signal,
        credentials: 'include', // WAJIB untuk mengirim & menerima HttpOnly cookie kms_token
      })

      return response
    } catch (err: any) {
      if (opts.signal?.aborted || err?.name === 'AbortError') {
        throw err
      }

      const isDev = import.meta.dev
      const errorData = err?.data || {}
      const status = err?.status || err?.statusCode || 0

      // Handle mid-session 401 expiry or deactivation cleanly across all pages
      const cleanPath = path.split('?')[0]
      if (
        import.meta.client &&
        status === 401 &&
        cleanPath !== '/auth/login' &&
        cleanPath !== '/auth/me' &&
        cleanPath !== '/auth/logout' &&
        !isHandlingSessionExpiry
      ) {
        isHandlingSessionExpiry = true
        closeGlobalSse()
        destroyActiveTourInstance()
        if (authUser) authUser.value = null
        if (authPermissions) authPermissions.value = []
        if (sseConnected) sseConnected.value = false
        if (pendingApprovalsCount) pendingApprovalsCount.value = 0
        try {
          const toast = useToast()
          const code = errorData.error
          toast.warning(
            code === 'ACCOUNT_DEACTIVATED' ? 'Akun Dinonaktifkan' : 'Sesi Berakhir',
            code === 'ACCOUNT_DEACTIVATED'
              ? 'Akun Anda telah dinonaktifkan oleh administrator.'
              : 'Sesi login Anda telah berakhir. Silakan masuk kembali.'
          )
        } catch {}
        navigateTo('/login', { replace: true })
        setTimeout(() => {
          isHandlingSessionExpiry = false
        }, 2000)
      }

      // Deteksi kegagalan koneksi jaringan / server backend offline (tidak ada response dari backend)
      const isNetworkError =
        !err?.response ||
        status === 0 ||
        (err?.name === 'FetchError' && !err?.response) ||
        (typeof err?.message === 'string' && (
          err.message.includes('<no response>') ||
          err.message.includes('Failed to fetch') ||
          err.message.includes('NetworkError') ||
          err.message.includes('ERR_CONNECTION_REFUSED') ||
          err.message.includes('ECONNREFUSED')
        ))

      // Deteksi error gateway / proxy (502 Bad Gateway, 503 Service Unavailable, 504 Gateway Timeout)
      const isGatewayError = status === 502 || status === 503 || status === 504

      // Always log technical error to developer console (F12) for debugging, except expected 401 when not logged in
      if (isDev && status !== 401) {
        console.error('[KMS API Error]', {
          method,
          endpoint: path,
          fullUrl: url,
          status,
          error: err,
        })
      }

      let sanitizedMessage = ''
      let errorCode = errorData.error || 'NETWORK_ERROR'

      if (isNetworkError) {
        errorCode = 'SERVER_UNREACHABLE'
        if (isDev) {
          sanitizedMessage = 'Server backend KMS belum aktif atau tidak merespons (port 5000). Pastikan server backend telah dijalankan (npm run dev).'
        } else {
          sanitizedMessage = 'Layanan KMS sedang tidak dapat dijangkau. Mohon periksa koneksi Anda atau hubungi Administrator Sistem.'
        }
      } else if (isGatewayError && (!errorData.message || typeof errorData !== 'object')) {
        errorCode = 'SERVICE_UNAVAILABLE'
        if (isDev) {
          sanitizedMessage = `Gateway Server Error (${status}): Layanan backend sementara tidak dapat dihubungi.`
        } else {
          sanitizedMessage = 'Layanan KMS sedang dalam pemeliharaan atau tidak dapat dijangkau. Silakan coba beberapa saat lagi.'
        }
      } else if (errorData.message && typeof errorData.message === 'string') {
        // Backend mengembalikan payload JSON valid (e.g. 400 Bad Request, 401 Unauthorized, 403 Forbidden, 422 Validation)
        if (
          errorData.message === 'Validasi data input gagal.' &&
          Array.isArray(errorData.details) &&
          errorData.details.length > 0
        ) {
          const detailSummary = errorData.details
            .slice(0, 3)
            .map((d: any) => (d?.field ? `${d.field}: ${d.message}` : d?.message))
            .filter(Boolean)
            .join('; ')
          sanitizedMessage = detailSummary ? `Validasi gagal — ${detailSummary}` : errorData.message
        } else {
          sanitizedMessage = errorData.message
        }
        errorCode = errorData.error || 'API_ERROR'
      } else {
        // Fallback: pastikan tidak membocorkan endpoint URL ke UI
        const rawMessage = typeof err?.message === 'string' ? err.message : ''
        if (rawMessage.includes('http://') || rawMessage.includes('https://') || rawMessage.includes('":')) {
          sanitizedMessage = isDev
            ? `Terjadi kesalahan saat memanggil layanan (${method}). Periksa console browser untuk detail.`
            : 'Terjadi kesalahan pada sistem. Silakan coba beberapa saat lagi.'
        } else {
          sanitizedMessage = rawMessage || 'Terjadi kesalahan sistem'
        }
      }

      throw {
        status: status || 500,
        code: errorCode,
        message: sanitizedMessage,
        details: errorData.details,
      }
    }
  }

  const downloadApiFile = async (pathOrUrl: string, filename: string): Promise<void> => {
    const baseUrl = getApiBaseUrl()
    const url = /^https?:\/\//.test(pathOrUrl)
      ? pathOrUrl
      : `${baseUrl}${pathOrUrl.startsWith('/') ? pathOrUrl : '/' + pathOrUrl}`
    try {
      const blob = await $fetch<Blob>(url, {
        credentials: 'include',
        responseType: 'blob',
      })
      triggerBlobDownload(blob, filename)
    } catch (err: any) {
      const status = err?.status || err?.statusCode || 0
      const serverMsg = typeof err?.data?.message === 'string' ? err.data.message : ''
      const rawMsg = typeof err?.message === 'string' ? err.message : ''
      const safeRaw =
        rawMsg && !rawMsg.includes('http://') && !rawMsg.includes('https://') && !rawMsg.includes('":')
          ? rawMsg
          : ''
      throw {
        status: status || 500,
        message: serverMsg || safeRaw || 'Gagal mengunduh berkas dari server.',
      }
    }
  }

  return {
    fetchApi,
    downloadApiFile,
    getApiBaseUrl,
    API_BASE_URL,
  }
}
