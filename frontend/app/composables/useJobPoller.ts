import { ref, onUnmounted } from 'vue'

export interface JobPollOptions<T> {
  intervalMs?: number
  poll: (signal: AbortSignal) => Promise<T>
  isFinished: (data: T) => boolean
  onProgress?: (data: T) => void
  onComplete: (data: T) => void | Promise<void>
  onError?: (err: any) => void
}

/**
 * Shared async job poller with elapsed-second timer and automatic unmount cleanup.
 * Prevents leaked intervals and stray background requests when navigating away mid-job.
 */
export function useJobPoller() {
  const isRunning = ref(false)
  const elapsedSeconds = ref(0)

  let timer: ReturnType<typeof setInterval> | null = null
  let abortController: AbortController | null = null

  const stop = () => {
    isRunning.value = false
    if (timer) {
      clearInterval(timer)
      timer = null
    }
    if (abortController) {
      abortController.abort()
      abortController = null
    }
  }

  const start = async <T>(options: JobPollOptions<T>) => {
    stop()
    isRunning.value = true
    elapsedSeconds.value = 0
    abortController = new AbortController()
    const signal = abortController.signal
    const intervalMs = options.intervalMs ?? 2500

    timer = setInterval(() => {
      elapsedSeconds.value += 1
    }, 1000)

    try {
      while (isRunning.value && !signal.aborted) {
        const data = await options.poll(signal)
        if (signal.aborted || !isRunning.value) return
        options.onProgress?.(data)
        if (options.isFinished(data)) {
          stop()
          await options.onComplete(data)
          return
        }
        await new Promise<void>((resolve) => {
          const t = setTimeout(resolve, intervalMs)
          signal.addEventListener('abort', () => {
            clearTimeout(t)
            resolve()
          }, { once: true })
        })
      }
    } catch (err: any) {
      if (!signal.aborted) {
        stop()
        options.onError?.(err)
      }
    }
  }

  onUnmounted(stop)

  return {
    isRunning,
    elapsedSeconds,
    start,
    stop,
  }
}
