export const VERSION_STATUS = {
  DRAFT: 'DRAFT',
  IN_REVIEW: 'IN_REVIEW',
  PUBLISHED: 'PUBLISHED',
  REJECTED: 'REJECTED'
} as const;

export type VersionStatus = typeof VERSION_STATUS[keyof typeof VERSION_STATUS];

export const APPROVAL_TIER = {
  PIC: 'PIC',
  TEAM_LEADER: 'TEAM_LEADER',
  MANAGER: 'MANAGER',
  VP: 'VP'
} as const;

export type ApprovalTier = typeof APPROVAL_TIER[keyof typeof APPROVAL_TIER];

export const APPROVAL_ACTION = {
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED'
} as const;

export type ApprovalAction = typeof APPROVAL_ACTION[keyof typeof APPROVAL_ACTION];

export const APPLICATION_TYPE = {
  WEB_APPLICATION: 'WEB_APPLICATION',
  MOBILE_APPLICATION: 'MOBILE_APPLICATION',
  BACKEND_SERVICE: 'BACKEND_SERVICE',
  INTEGRATION_SYSTEM: 'INTEGRATION_SYSTEM'
} as const;

export type ApplicationType = typeof APPLICATION_TYPE[keyof typeof APPLICATION_TYPE];

export const DEVELOPMENT_STATUS = {
  DEVELOPMENT: 'DEVELOPMENT',
  PRODUCTION: 'PRODUCTION',
  MAINTENANCE: 'MAINTENANCE',
  DEPRECATED: 'DEPRECATED'
} as const;

export type DevelopmentStatus = typeof DEVELOPMENT_STATUS[keyof typeof DEVELOPMENT_STATUS];

export const SYSTEM_ROLES = {
  SUPER_ADMIN: 'ROLE_SUPER_ADMIN',
  VP: 'ROLE_VP',
  MANAGER: 'ROLE_MANAGER',
  TEAM_LEADER: 'ROLE_TEAM_LEADER',
  DEVELOPER: 'ROLE_DEVELOPER'
} as const;

export type SystemRole = typeof SYSTEM_ROLES[keyof typeof SYSTEM_ROLES];

export const USER_STATUS = {
  ACTIVE: 'ACTIVE',
  INACTIVE: 'INACTIVE'
} as const;

export type UserStatus = typeof USER_STATUS[keyof typeof USER_STATUS];

export function normalizeUserStatus(raw?: string | boolean | null): UserStatus | undefined {
  if (raw === undefined || raw === null || raw === '') return undefined;
  if (typeof raw === 'boolean') return raw ? USER_STATUS.ACTIVE : USER_STATUS.INACTIVE;
  const upper = String(raw).trim().toUpperCase().replace(/[\s-]+/g, '_');
  if (upper === 'ACTIVE' || upper === 'TRUE' || upper === '1') return USER_STATUS.ACTIVE;
  if (upper === 'INACTIVE' || upper === 'NON_ACTIVE' || upper === 'NONACTIVE' || upper === 'FALSE' || upper === '0') {
    return USER_STATUS.INACTIVE;
  }
  return undefined;
}
