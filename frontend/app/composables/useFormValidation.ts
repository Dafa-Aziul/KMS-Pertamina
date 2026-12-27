import { computed, reactive, type ComputedRef } from 'vue'

export interface ServerValidationDetail {
  field?: string
  message?: string
}

export interface ValidateFileOptions {
  required?: boolean
  allowedTypes?: readonly string[]
  allowedExtensions?: readonly string[]
  maxSizeMb?: number
  label?: string
}

export interface DistinctValueEntry {
  field: string
  label: string
  value: string | null | undefined
}

export const MAX_IMAGE_SIZE_MB = 10
export const MAX_DOCUMENT_SIZE_MB = 100

export const ALLOWED_IMAGE_MIMES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/svg+xml',
] as const

export const ALLOWED_PROJECT_IMAGE_MIMES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const

export const ALLOWED_DOCUMENT_MIMES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-excel',
  'application/zip',
  'application/x-zip-compressed',
  'image/png',
  'image/jpeg',
] as const

export const ALLOWED_DOCUMENT_EXTENSIONS = [
  '.pdf',
  '.docx',
  '.doc',
  '.xlsx',
  '.xls',
  '.zip',
  '.png',
  '.jpg',
  '.jpeg',
] as const

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const SEMVER_REGEX = /^\d+\.\d+\.\d+$/

/**
 * Validates that a non-empty value is provided (useful for selects / UUID dropdowns).
 */
export function validateRequired(
  value: string | null | undefined,
  label: string
): string | null {
  const trimmed = (value ?? '').trim()
  if (!trimmed) {
    return `${label} wajib diisi.`
  }
  return null
}

/**
 * Validates string length against min/max bounds matching backend Zod schemas.
 */
export function validateMinMax(
  value: string | null | undefined,
  label: string,
  min: number,
  max?: number,
  required = true
): string | null {
  const trimmed = (value ?? '').trim()

  if (trimmed.length === 0) {
    return required ? `${label} wajib diisi.` : null
  }

  if (trimmed.length < min) {
    return `${label} minimal harus ${min} karakter.`
  }

  if (max !== undefined && trimmed.length > max) {
    return `${label} maksimal ${max} karakter.`
  }

  return null
}

/**
 * Validates email format and max length (150 chars) matching backend auth/rbac schemas.
 */
export function validateEmail(
  value: string | null | undefined,
  required = true
): string | null {
  const trimmed = (value ?? '').trim()

  if (trimmed.length === 0) {
    return required ? 'Alamat email wajib diisi.' : null
  }

  if (trimmed.length > 150) {
    return 'Alamat email maksimal 150 karakter.'
  }

  if (!EMAIL_REGEX.test(trimmed)) {
    return 'Format alamat email tidak valid.'
  }

  return null
}

/**
 * Validates Semantic Versioning format (X.Y.Z) matching createVersionSchema.
 */
export function validateSemVer(
  value: string | null | undefined,
  required = true
): string | null {
  const trimmed = (value ?? '').trim()

  if (trimmed.length === 0) {
    return required ? 'Nomor versi wajib diisi.' : null
  }

  if (!SEMVER_REGEX.test(trimmed)) {
    return 'Format nomor versi harus mengikuti Semantic Versioning standar (contoh: 1.1.0, 2.0.0).'
  }

  return null
}

/**
 * Validates HTTP/HTTPS URL format and max length (255 chars) matching linkItemSchema.
 */
export function validateUrl(
  value: string | null | undefined,
  required = false
): string | null {
  const trimmed = (value ?? '').trim()

  if (trimmed.length === 0) {
    return required ? 'URL tautan wajib diisi.' : null
  }

  if (trimmed.length > 255) {
    return 'URL maksimal 255 karakter.'
  }

  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return 'Format URL tidak valid (gunakan http:// atau https://).'
    }
  } catch {
    return 'Format URL tidak valid.'
  }

  return null
}

/**
 * Validates password complexity matching changePasswordSchema (8-100 chars, upper, lower, digit, special).
 */
export function validatePasswordComplexity(
  value: string | null | undefined,
  label = 'Password baru'
): string | null {
  const raw = value ?? ''

  if (raw.length === 0) {
    return `${label} wajib diisi.`
  }
  if (raw.length < 8) {
    return `${label} minimal 8 karakter.`
  }
  if (raw.length > 100) {
    return `${label} maksimal 100 karakter.`
  }
  if (!/[A-Z]/.test(raw)) {
    return `${label} harus mengandung minimal 1 huruf besar.`
  }
  if (!/[a-z]/.test(raw)) {
    return `${label} harus mengandung minimal 1 huruf kecil.`
  }
  if (!/[0-9]/.test(raw)) {
    return `${label} harus mengandung minimal 1 angka.`
  }
  if (!/[^A-Za-z0-9]/.test(raw)) {
    return `${label} harus mengandung minimal 1 karakter spesial.`
  }

  return null
}

/**
 * Validates file presence, MIME type / extension, and max size (MB) matching Multer upload limits.
 */
export function validateFile(
  file: File | null | undefined,
  options: ValidateFileOptions = {}
): string | null {
  const {
    required = false,
    allowedTypes,
    allowedExtensions,
    maxSizeMb,
    label = 'Berkas',
  } = options

  if (!file) {
    return required ? `${label} wajib dipilih.` : null
  }

  const normalizedExts = allowedExtensions?.map((ext) =>
    ext.startsWith('.') ? ext.toLowerCase() : `.${ext.toLowerCase()}`
  )
  const fileNameLower = file.name.toLowerCase()
  const hasAllowedExt = normalizedExts
    ? normalizedExts.some((ext) => fileNameLower.endsWith(ext))
    : true
  const hasAllowedMime = allowedTypes
    ? (file.type ? allowedTypes.includes(file.type) : true)
    : true

  if (allowedTypes && allowedExtensions) {
    const mimeOk = file.type ? allowedTypes.includes(file.type) : false
    if (!mimeOk && !hasAllowedExt) {
      return `Format ${label.toLowerCase()} tidak didukung.`
    }
  } else if ((allowedTypes && !hasAllowedMime) || (allowedExtensions && !hasAllowedExt)) {
    return `Format ${label.toLowerCase()} tidak didukung.`
  }

  if (maxSizeMb !== undefined && file.size > maxSizeMb * 1024 * 1024) {
    return `Ukuran ${label.toLowerCase()} maksimal ${maxSizeMb} MB.`
  }

  return null
}

/**
 * Validates that non-empty values across multiple fields are distinct (e.g. pic_project_id, manager_id, vp_id).
 * Returns a map of conflicting field keys to their inline error messages.
 */
export function validateDistinctValues(
  pairs: readonly DistinctValueEntry[]
): Record<string, string> {
  const conflicts: Record<string, string> = {}
  const byValue = new Map<string, DistinctValueEntry[]>()

  for (const entry of pairs) {
    const val = (entry.value ?? '').trim()
    if (!val) continue
    const group = byValue.get(val) ?? []
    group.push(entry)
    byValue.set(val, group)
  }

  for (const group of byValue.values()) {
    if (group.length < 2) continue
    for (const entry of group) {
      const otherLabels = group
        .filter((other) => other.field !== entry.field)
        .map((other) => other.label)
      conflicts[entry.field] = `${entry.label} tidak boleh sama dengan ${otherLabels.join(' / ')}.`
    }
  }

  return conflicts
}

export interface UseFormValidationReturn {
  errors: Record<string, string>
  setFieldError: (field: string, message: string) => void
  clearFieldError: (field: string) => void
  clearErrors: () => void
  hasErrors: ComputedRef<boolean>
  applyServerValidationErrors: (err: unknown) => string
}

/**
 * Reactive field-level validation state manager and backend 422 error mapper.
 */
export function useFormValidation(): UseFormValidationReturn {
  const errors = reactive<Record<string, string>>({})

  const setFieldError = (field: string, message: string): void => {
    if (!field) return
    errors[field] = message
  }

  const clearFieldError = (field: string): void => {
    if (field in errors) {
      delete errors[field]
    }
  }

  const clearErrors = (): void => {
    for (const key of Object.keys(errors)) {
      delete errors[key]
    }
  }

  const hasErrors = computed<boolean>(() => Object.keys(errors).length > 0)

  const applyServerValidationErrors = (err: unknown): string => {
    clearErrors()

    const errObj = (err ?? {}) as {
      message?: unknown
      details?: unknown
      data?: { message?: unknown; details?: unknown }
    }

    const details = Array.isArray(errObj.details)
      ? (errObj.details as ServerValidationDetail[])
      : Array.isArray(errObj.data?.details)
        ? (errObj.data.details as ServerValidationDetail[])
        : []

    for (const item of details) {
      if (item?.field && item?.message) {
        errors[item.field] = item.message
      }
    }

    if (typeof errObj.message === 'string' && errObj.message.trim().length > 0) {
      return errObj.message
    }

    if (typeof errObj.data?.message === 'string' && errObj.data.message.trim().length > 0) {
      return errObj.data.message
    }

    if (details.length > 0) {
      const preview = details
        .slice(0, 3)
        .map((d) => (d.field && d.message ? `${d.field}: ${d.message}` : d.message))
        .filter(Boolean)
        .join('; ')
      if (preview) {
        return `Validasi gagal — ${preview}`
      }
    }

    return 'Terjadi kesalahan pada server. Silakan periksa kembali data Anda.'
  }

  return {
    errors,
    setFieldError,
    clearFieldError,
    clearErrors,
    hasErrors,
    applyServerValidationErrors,
  }
}
