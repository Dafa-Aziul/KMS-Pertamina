/**
 * Centralized Type-Safe Query Key Factory
 * Standardized across all KMS Pertamina modules for TanStack Query.
 */
export const queryKeys = {
  approvals: {
    all: ['approvals'] as const,
    pending: (mode: string, userId?: string) => ['approvals', 'pending', mode, userId || 'current'] as const,
    logs: (filters: Record<string, any>) => ['approvals', 'logs', filters] as const,
    verify: (versionId: string) => ['approvals', 'verify', versionId] as const,
  },
  projects: {
    all: ['projects'] as const,
    list: (filters: Record<string, any>) => ['projects', 'list', filters] as const,
    detail: (id: string) => ['projects', 'detail', id] as const,
  },
  applications: {
    all: ['applications'] as const,
    detail: (id: string) => ['applications', 'detail', id] as const,
    mindmap: (appId: string, versionId?: string) => ['applications', 'mindmap', appId, versionId || 'default'] as const,
  },
  dashboard: {
    all: ['dashboard'] as const,
    summary: () => ['dashboard', 'summary'] as const,
  },
  admin: {
    roles: (filters: Record<string, any>) => ['admin', 'roles', filters] as const,
    users: (filters: Record<string, any>) => ['admin', 'users', filters] as const,
    functions: (filters?: Record<string, any>) => ['admin', 'functions', filters ?? {}] as const,
    functionDetail: (id: string) => ['admin', 'functions', 'detail', id] as const,
  },
  notifications: {
    all: ['notifications'] as const,
    list: (filters?: Record<string, any> | number) => ['notifications', 'list', filters ?? 1] as const,
  },
} as const

export default queryKeys
