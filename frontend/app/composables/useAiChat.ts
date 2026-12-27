import type { ChatMessage, AiCitationDto, ChatStreamFrame } from '~/types/chat'
import { getApiBaseUrl, triggerBlobDownload } from '~/composables/useApi'
import { clearAllClientSessionState } from '~/composables/useSessionCleanup'

const STORAGE_KEY_PREFIX = 'kms_ai_chat_history_v1'
const MAX_MESSAGES = 50
const SLIDING_WINDOW = 4

// Module-level singleton AbortController & typing timer to allow cancellation across any component instance
let globalActiveAbortController: AbortController | null = null
let globalAbortedByTimeout = false
let globalTypingTimer: ReturnType<typeof setInterval> | null = null
let globalPendingTokens: string[] = []
let globalResolveTyping: (() => void) | null = null

const stopTypingLoop = () => {
  if (globalTypingTimer) {
    clearInterval(globalTypingTimer)
    globalTypingTimer = null
  }
  globalPendingTokens = []
  if (globalResolveTyping) {
    const resolve = globalResolveTyping
    globalResolveTyping = null
    resolve()
  }
}

export function resetGlobalAiChat(userId?: string | null): void {
  if (globalActiveAbortController) {
    globalAbortedByTimeout = false
    globalActiveAbortController.abort()
    globalActiveAbortController = null
  }
  stopTypingLoop()
  if (typeof window !== 'undefined') {
    try {
      if (userId) {
        sessionStorage.removeItem(`${STORAGE_KEY_PREFIX}_${userId}`)
        localStorage.removeItem(`${STORAGE_KEY_PREFIX}_${userId}`)
      }
      sessionStorage.removeItem(STORAGE_KEY_PREFIX)
      localStorage.removeItem(STORAGE_KEY_PREFIX)
    } catch {}
  }
}

export function useAiChat() {
  const router = useRouter()
  const { user } = useAuth()

  const getStorageKey = () =>
    user.value?.id ? `${STORAGE_KEY_PREFIX}_${user.value.id}` : null

  const isOpen = useState<boolean>('kms_ai_chat_open', () => false)
  const messages = useState<ChatMessage[]>('kms_ai_chat_messages', () => [])
  const draftMessage = useState<string>('kms_ai_chat_draft', () => '')
  const isGenerating = useState<boolean>('kms_ai_chat_generating', () => false)
  const errorMessage = useState<string>('kms_ai_chat_error', () => '')

  const loadHistory = () => {
    if (typeof window === 'undefined') return
    const key = getStorageKey()
    if (!key) {
      messages.value = []
      return
    }
    try {
      const saved = sessionStorage.getItem(key)
      if (saved) {
        const parsed = JSON.parse(saved)
        if (Array.isArray(parsed)) {
          messages.value = parsed.map((m: any) => ({
            ...m,
            isStreaming: false, // Ensure restored messages are never stuck in streaming state
          }))
        }
      } else {
        messages.value = []
      }
    } catch {
      // Ignore localStorage read errors
    }
  }

  const persistMessages = () => {
    if (typeof window === 'undefined') return
    const key = getStorageKey()
    if (!key) return
    try {
      if (messages.value.length > MAX_MESSAGES) {
        messages.value = messages.value.slice(-MAX_MESSAGES)
      }
      sessionStorage.setItem(key, JSON.stringify(messages.value))
    } catch {
      // Ignore localStorage write quota errors
    }
  }

  const clearChat = () => {
    resetGlobalAiChat(user.value?.id)
    isGenerating.value = false
    messages.value = []
    errorMessage.value = ''
  }

  const stopGenerating = () => {
    if (globalActiveAbortController) {
      globalAbortedByTimeout = false
      globalActiveAbortController.abort()
      globalActiveAbortController = null
    }
    stopTypingLoop()
    isGenerating.value = false
    const lastMsg = messages.value[messages.value.length - 1]
    if (lastMsg && lastMsg.role === 'assistant') {
      lastMsg.isStreaming = false
    }
    persistMessages()
  }

  const exportChatToMarkdown = () => {
    if (messages.value.length === 0) return
    const dateStr = new Date().toISOString().split('T')[0]
    let md = `# KMS Knowledge Assistant — Catatan Tanya Jawab (${dateStr})\n\n`

    for (const msg of messages.value) {
      // Format header bersih tanpa emote (formal corporate standard)
      const sender = msg.role === 'user' ? 'Pengguna' : 'Asisten KMS'
      const time = msg.timestamp ? ` *(${msg.timestamp})*` : ''

      // Bersihkan seluruh emote / piktografik dari isi percakapan
      const cleanContent = msg.content
        .replace(/\p{Extended_Pictographic}/gu, '')
        .replace(/[\u{FE00}-\u{FE0F}\u{200D}]/gu, '')
        .trim()

      md += `### ${sender}${time}\n\n${cleanContent}\n\n`

      if (msg.citations && msg.citations.length > 0) {
        md += `**Sumber Rujukan:**\n`
        msg.citations.forEach((c) => {
          const cleanLabel = (c.label || '').replace(/\p{Extended_Pictographic}/gu, '').trim()
          const cleanApp = (c.application_name || '').replace(/\p{Extended_Pictographic}/gu, '').trim()
          md += `- [${c.index}] **${cleanLabel}** (${cleanApp} — Tab: ${c.section_tab})\n`
        })
        md += `\n`
      }
      md += `---\n\n`
    }

    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8;' })
    triggerBlobDownload(blob, `KMS-Tanya-Jawab-${dateStr}.md`)
  }

  const handleCitationClick = async (cite: AiCitationDto) => {
    const query: Record<string, string> = {
      version_id: cite.version_id,
      version: cite.version_id,
      tab: cite.section_tab || 'about',
    }
    if (cite.reference_type === 'DOCUMENT' && cite.document_id) {
      query.tab = 'documents'
      query.highlight_doc = cite.document_id
    }

    await router.push({
      path: `/applications/${cite.application_id}`,
      query,
    })
    // Widget chat tetap dibiarkan terbuka agar pengguna dapat membaca halaman sekaligus memverifikasi jawaban AI
  }

  const sendMessage = async (customText?: string) => {
    const textToSend = (customText !== undefined ? customText : draftMessage.value).trim()
    if (!textToSend || isGenerating.value) return
    if (textToSend.length < 2) {
      errorMessage.value = 'Pertanyaan minimal terdiri dari 2 karakter.'
      return
    }

    errorMessage.value = ''
    draftMessage.value = '' // Clear input draft

    const now = new Date()
    const timeFormatted = now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })

    const generateId = (prefix: string) => {
      if (typeof crypto !== 'undefined' && crypto.randomUUID) {
        return crypto.randomUUID()
      }
      return `${prefix}-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`
    }

    const requestUserId = user.value?.id
    const userMsgId = generateId('msg-user')
    const aiMsgId = generateId('msg-ai')

    const persistIfSameUser = () => {
      if (user.value?.id && user.value.id === requestUserId) {
        persistMessages()
      }
    }

    // 1. Tambahkan pesan pengguna
    messages.value.push({
      id: userMsgId,
      role: 'user',
      content: textToSend,
      timestamp: timeFormatted,
    })

    // 2. Tambahkan placeholder pesan AI untuk diisi streaming
    messages.value.push({
      id: aiMsgId,
      role: 'assistant',
      content: '',
      citations: [],
      isStreaming: true,
      timestamp: timeFormatted,
    })

    isGenerating.value = true
    persistMessages()

    // Siapkan sliding window history (maksimal 4 pesan sebelumnya, buang pesan kosong & batasi 2000 karakter)
    const historyPayload = messages.value
      .slice(0, -2) // Kecualikan 2 pesan yang baru saja ditambahkan
      .filter((m) => m.content && m.content.trim().length > 0)
      .slice(-SLIDING_WINDOW)
      .map((m) => ({ role: m.role, content: m.content.trim().slice(0, 2000) }))

    globalActiveAbortController = new AbortController()
    globalAbortedByTimeout = false
    let timeoutId: ReturnType<typeof setTimeout> | null = null
    const resetInactivityTimeout = () => {
      if (timeoutId) clearTimeout(timeoutId)
      timeoutId = setTimeout(() => {
        if (globalActiveAbortController) {
          globalAbortedByTimeout = true
          globalActiveAbortController.abort()
        }
      }, 25000)
    }
    resetInactivityTimeout()

    try {
      const baseUrl = getApiBaseUrl()
      const res = await fetch(`${baseUrl}/ai/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'text/event-stream',
        },
        credentials: 'include', // Kirim HttpOnly Cookie kms_token
        signal: globalActiveAbortController.signal,
        body: JSON.stringify({
          message: textToSend,
          history: historyPayload,
        }),
      })

      if (!res.ok) {
        if (res.status === 401) {
          clearAllClientSessionState(requestUserId)
          try {
            useToast().warning('Sesi Berakhir', 'Sesi login Anda telah berakhir. Silakan masuk kembali.')
          } catch {}
          navigateTo('/login', { replace: true })
          return
        }
        const errorJson = await res.json().catch(() => ({}))
        if (res.status === 429) {
          throw new Error('Batas pertanyaan AI tercapai (maksimal 15 pertanyaan per menit). Silakan tunggu sebentar.')
        }
        throw new Error(errorJson.message || `Gagal memproses pertanyaan (${res.status})`)
      }

      const reader = res.body?.getReader()
      if (!reader) {
        throw new Error('Peramban tidak mendukung pembacaan aliran streaming (ReadableStream).')
      }

      const decoder = new TextDecoder('utf-8')
      let buffer = ''
      let streamEnded = false

      const targetAiMsg = messages.value.find((m) => m.id === aiMsgId)!

      // Adaptive word-by-word typing loop (~16Hz to avoid 45Hz full Markdown/DOMPurify re-parses)
      stopTypingLoop()
      const typingDonePromise = new Promise<void>((resolve) => {
        globalResolveTyping = resolve
        globalTypingTimer = setInterval(() => {
          if (globalPendingTokens.length > 0) {
            const q = globalPendingTokens.length
            const batchSize = q > 90 ? 10 : q > 40 ? 6 : q > 15 ? 4 : 2
            targetAiMsg.content += globalPendingTokens.splice(0, batchSize).join('')
          } else if (streamEnded) {
            stopTypingLoop()
          }
        }, 60)
      })

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        resetInactivityTimeout()

        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n\n')
        buffer = lines.pop() || ''

        for (const line of lines) {
          const trimmedLine = line.trim()
          if (!trimmedLine.startsWith('data:')) continue

          const jsonStr = trimmedLine.replace(/^data:\s*/, '')
          try {
            const frame: ChatStreamFrame = JSON.parse(jsonStr)

            if (frame.type === 'sources') {
              targetAiMsg.citations = frame.citations || []
            } else if (frame.type === 'chunk') {
              const incoming = frame.text || ''
              if (incoming) {
                const tokens = incoming.match(/\S+\s*|\s+/g) || [incoming]
                globalPendingTokens.push(...tokens)
              }
            } else if (frame.type === 'done') {
              streamEnded = true
            } else if (frame.type === 'error') {
              errorMessage.value = frame.message || 'Terjadi kesalahan pada layanan AI.'
              streamEnded = true
              stopTypingLoop()
            }
          } catch {
            // Ignore partial/malformed JSON chunks in buffer
          }
        }
      }

      if (timeoutId) {
        clearTimeout(timeoutId)
        timeoutId = null
      }
      streamEnded = true
      await typingDonePromise

      targetAiMsg.isStreaming = false
      persistIfSameUser()
    } catch (err: any) {
      if (err.name === 'AbortError') {
        if (globalAbortedByTimeout) {
          errorMessage.value = 'Waktu pencarian jawaban habis (25 detik). Silakan coba lagi atau periksa koneksi.'
          const targetAiMsg = messages.value.find((m) => m.id === aiMsgId)
          if (targetAiMsg) {
            if (!targetAiMsg.content) {
              targetAiMsg.content = 'Pencarian jawaban melebihi batas waktu 25 detik. Silakan ajukan pertanyaan kembali atau periksa koneksi server.'
            }
            targetAiMsg.isStreaming = false
          }
          persistIfSameUser()
        }
        return
      }

      errorMessage.value = err.message || 'Gagal menghubungi server KMS.'
      const targetAiMsg = messages.value.find((m) => m.id === aiMsgId)
      if (targetAiMsg) {
        if (!targetAiMsg.content) {
          targetAiMsg.content = 'Maaf, terjadi kendala saat menghubungkan ke Asisten AI KMS. Silakan coba kembali.'
        }
        targetAiMsg.isStreaming = false
      }
      persistIfSameUser()
    } finally {
      if (timeoutId) clearTimeout(timeoutId)
      stopTypingLoop()
      isGenerating.value = false
      globalActiveAbortController = null
      globalAbortedByTimeout = false
    }
  }

  const openChat = () => {
    isOpen.value = true
  }

  const closeChat = () => {
    isOpen.value = false
  }

  const toggleChat = () => {
    isOpen.value = !isOpen.value
  }

  return {
    isOpen,
    messages,
    draftMessage,
    isGenerating,
    errorMessage,
    loadHistory,
    sendMessage,
    stopGenerating,
    clearChat,
    exportChatToMarkdown,
    handleCitationClick,
    openChat,
    closeChat,
    toggleChat,
  }
}
