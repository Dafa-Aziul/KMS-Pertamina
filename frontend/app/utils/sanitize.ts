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
  const safeText = escapeHtml(text)
  const trimmed = query ? query.trim() : ''
  if (!trimmed) return safeText

  const escapedRegex = trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const regex = new RegExp(`(${escapedRegex})`, 'gi')
  return safeText.replace(regex, `<strong class="${tagClass}">$1</strong>`)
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
      ALLOWED_ATTR: ['href', 'title', 'target', 'rel', 'class', 'data-cite-index'],
    })
  }
  return html
}
