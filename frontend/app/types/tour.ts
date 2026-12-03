import type { AuthUser } from '~/composables/useAuth'

export type TourKey =
  | 'dashboard'
  | 'projects'
  | 'project-detail'
  | 'application-detail'
  | 'approvals'
  | 'audit'
  | 'functions'
  | 'roles'
  | 'users'
  | 'global'

export interface AppTourUserAccess {
  is_pic?: boolean
  is_member?: boolean
  effective_role_in_app?: string
  can_submit_version?: boolean
  can_create_version?: boolean
  can_manage_members?: boolean
  can_edit_sections?: boolean
}

export interface PageTourContext {
  appUserAccess?: AppTourUserAccess | null
  versionStatus?: string | null
  isVersionEditable?: boolean
  canSubmit?: boolean
  canCreateNewVersion?: boolean
}

export interface TourContext extends PageTourContext {
  user: AuthUser | null
  role: string
  isSuperAdmin: boolean
  hasPermission: (code: string) => boolean
}

export type TourInteractivePanel =
  | 'header-search'
  | 'notifications'
  | 'profile'
  | 'ai-chat'

export interface TourStepDefinition {
  element: string
  panelElement?: string
  interactivePanel?: TourInteractivePanel
  title: string | ((ctx: TourContext) => string)
  description: string | ((ctx: TourContext) => string)
  side?: 'top' | 'right' | 'bottom' | 'left'
  align?: 'start' | 'center' | 'end'
  when?: (ctx: TourContext) => boolean
}
