export function formatDate(value?: string | null, withTime = false): string {
  if (!value) return '-'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '-'
  return date.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  })
}

export function initials(name?: string | null): string {
  if (!name) return '?'
  const parts = name.trim().split(/\s+/)
  const letters = parts.length > 1 ? parts[0]![0]! + parts[1]![0]! : name.slice(0, 2)
  return letters.toUpperCase()
}

export function formatFileSize(bytes?: number | null): string {
  if (!bytes) return '-'
  const units = ['B', 'KB', 'MB', 'GB']
  let size = bytes
  let unit = 0
  while (size >= 1024 && unit < units.length - 1) {
    size /= 1024
    unit++
  }
  return `${size.toFixed(unit === 0 ? 0 : 1)} ${units[unit]}`
}

export const APPLICATION_TYPE_LABELS: Record<string, string> = {
  WEB_APPLICATION: 'Web App',
  MOBILE_APPLICATION: 'Mobile App',
  BACKEND_SERVICE: 'Backend Service',
  INTEGRATION_SYSTEM: 'Integration',
}

export const APPROVAL_TIER_LABELS: Record<string, string> = {
  PIC: 'PIC',
  TEAM_LEADER: 'Team Leader',
  MANAGER: 'Manager',
  VP: 'VP',
}

