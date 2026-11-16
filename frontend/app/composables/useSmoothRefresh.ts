export function useSmoothRefresh(refetchFn: () => Promise<any> | any, minDurationMs = 650) {
  const isRefreshing = ref(false)

  const triggerRefresh = async () => {
    if (isRefreshing.value) return
    isRefreshing.value = true
    const startTime = Date.now()
    try {
      await refetchFn()
    } catch (err) {
      console.error('[KMS Smooth Refresh Error]', err)
    } finally {
      const elapsed = Date.now() - startTime
      const remaining = Math.max(0, minDurationMs - elapsed)
      setTimeout(() => {
        isRefreshing.value = false
      }, remaining)
    }
  }

  return {
    isRefreshing,
    triggerRefresh,
  }
}
