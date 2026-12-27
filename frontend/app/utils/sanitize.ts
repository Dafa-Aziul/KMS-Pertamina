import DOMPurify from 'dompurify'

/**
 * Escapes HTML characters to prevent XSS injection in raw text interpolation.
 */
export function escapeHtml(str: string): string {
  if (!str) return ''
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
}

/**
 * Safely highlights matching query terms in text without XSS vulnerability.
 * Escapes the input text first, then wraps matching substrings in the safe highlight tag.
 */
export function highlightMatch(
  text: string,
  query: string,
  tagClass = 'font-bold text-[#0066b3] bg-blue-50/90 rounded px-0.5'
): string {
  if (!text) return ''
  const trimmed = query ? query.trim() : ''
  if (!trimmed) return escapeHtml(text)

  const escapedRegex = trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const regex = new RegExp(`(${escapedRegex})`, 'gi')
  return text
    .split(regex)
    .map((part, idx) =>
      idx % 2 === 1
        ? `<strong class="${tagClass}">${escapeHtml(part)}</strong>`
        : escapeHtml(part)
    )
    .join('')
}

/**
 * Replaces valid [N] citation markers in plain text only, skipping HTML tags, <pre>, and <code> blocks.
 */
export function injectCitationBadges(html: string, validIndices: Set<number>): string {
  if (!html || validIndices.size === 0) return html
  const parts = html.split(/(<pre[\s\S]*?<\/pre>|<code[\s\S]*?<\/code>|<[^>]+>)/gi)
  return parts
    .map((part, idx) =>
      idx % 2 === 1
        ? part
        : part.replace(/\[(\d+)\]/g, (match, p1) =>
            validIndices.has(Number(p1))
              ? `<span class="inline-citation-badge" data-cite-index="${p1}">[${p1}]</span>`
              : match
          )
    )
    .join('')
}

/**
 * Restricts external href values to http/https to block javascript:/data: Stored XSS.
 */
export function safeExternalUrl(url?: string | null): string | null {
  const trimmed = (url ?? '').trim()
  if (!trimmed) return null
  try {
    const parsed = new URL(trimmed)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? trimmed : null
  } catch {
    return null
  }
}

/**
 * Sanitizes rich HTML (e.g. parsed from Markdown) to prevent Stored / Reflected XSS.
 * Allows safe formatting tags while neutralizing harmful scripts, iframes, and inline event handlers.
 */
export function sanitizeHtml(html: string): string {
  if (!html) return ''
  if (typeof window !== 'undefined' && DOMPurify?.sanitize) {
    return DOMPurify.sanitize(html, {
      ALLOWED_TAGS: [
        'p', 'br', 'b', 'i', 'strong', 'em', 'strike', 'code', 'pre',
        'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'li', 'blockquote',
        'a', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'span', 'hr'
      ],
      ALLOWED_ATTR: ['href', 'title', 'rel', 'class', 'data-cite-index'],
      ALLOW_DATA_ATTR: false,
    })
  }
  return escapeHtml(html)
}
