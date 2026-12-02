<script setup lang="ts">
import {
  LayoutDashboard,
  FolderKanban,
  Bookmark,
  ClipboardCheck,
  ShieldCheck,
  KeyRound,
  Users,
  Building2,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-vue-next'

const route = useRoute()
const { user, isSuperAdmin, hasPermission } = useAuth()
const { fetchApi } = useApi()
const { isCollapsed, isMobileOpen, toggleCollapse, closeMobile } = useSidebar()

const pendingApprovalsCount = useState<number>('global_pending_approvals_count', () => 0)

const canAccessApprovalInbox = computed(() => Boolean(user.value))

const canAccessAudit = computed(() => {
  if (isSuperAdmin.value) return true
  return hasPermission('APPROVAL_VIEW_LOGS') || hasPermission('APPROVAL_VERIFY_INTEGRITY')
})

onMounted(async () => {
  if (!user.value) return
  try {
    const res = await fetchApi<any>('/approvals/pending?mode=my_turn')
    if (res.success && res.data) {
      pendingApprovalsCount.value = Array.isArray(res.data) ? res.data.length : (res.data.items?.length || 0)
    }
  } catch (err) {
    // silently catch fallback
  }
})

const isActive = (path: string) => {
  if (path === '/') {
    return route.path === '/' || route.path === '/dashboard' || route.path.startsWith('/dashboard/')
  }
  if (path === '/approvals') {
    return route.path === '/approvals'
  }
  if (path === '/projects') {
    return route.path.startsWith('/projects') || route.path.startsWith('/applications')
  }
  return route.path.startsWith(path)
}
</script>

<template>
  <aside
    class="sidebar"
    :class="{
      'is-collapsed': isCollapsed,
      'sidebar-open': isMobileOpen,
    }"
  >
    <!-- Brand Header with Logo, Text & Collapse Toggle -->
    <div class="sidebar-header">
      <NuxtLink
        to="/dashboard"
        class="sidebar-brand"
        :title="isCollapsed ? 'KMS Pertamina - Dashboard' : undefined"
        @click="closeMobile"
      >
        <div class="brand-logo overflow-hidden shrink-0">
          <img
            src="/images/LogoPertaminaBlue.png"
            alt="Logo KMS Pertamina"
            class="w-full h-full object-contain p-0.5"
          />
        </div>
        <div v-show="!isCollapsed" class="brand-text">
          <strong>KMS Pertamina</strong>
          <small>Knowledge Management System</small>
        </div>
      </NuxtLink>

      <!-- Toggle Button (Panel Left Close when open, Panel Left Open when collapsed) -->
      <button
        type="button"
        class="sidebar-toggle-btn"
        :title="isCollapsed ? 'Perluas Sidebar' : 'Perkecil Sidebar'"
        :aria-label="isCollapsed ? 'Perluas Sidebar' : 'Perkecil Sidebar'"
        @click="toggleCollapse"
      >
        <PanelLeftOpen v-if="isCollapsed" class="w-4 h-4" />
        <PanelLeftClose v-else class="w-4 h-4" />
      </button>
    </div>

    <!-- Navigation Menu -->
    <nav data-tour="sidebar-nav" class="flex-1 overflow-y-auto overflow-x-hidden space-y-4">
      <!-- Group 1: Workspace Utama -->
      <div class="nav-group">
        <p v-show="!isCollapsed" class="nav-group-label">Menu Utama</p>
        <div class="space-y-1">
          <NuxtLink
            to="/dashboard"
            class="nav-item"
            :class="{ active: isActive('/dashboard') }"
            :title="isCollapsed ? 'Dashboard' : undefined"
            :aria-label="isCollapsed ? 'Dashboard' : undefined"
            @click="closeMobile"
          >
            <LayoutDashboard class="w-4 h-4 shrink-0" aria-hidden="true" />
            <span v-show="!isCollapsed" class="nav-item-text">Dashboard</span>
          </NuxtLink>

          <NuxtLink
            to="/projects"
            class="nav-item"
            :class="{ active: isActive('/projects') }"
            :title="isCollapsed ? 'Projects & Apps' : undefined"
            :aria-label="isCollapsed ? 'Projects & Apps' : undefined"
            @click="closeMobile"
          >
            <FolderKanban class="w-4 h-4 shrink-0" aria-hidden="true" />
            <span v-show="!isCollapsed" class="nav-item-text">Projects & Apps</span>
          </NuxtLink>

          <NuxtLink
            to="/favorites"
            class="nav-item"
            :class="{ active: isActive('/favorites') }"
            :title="isCollapsed ? 'Favorit' : undefined"
            :aria-label="isCollapsed ? 'Favorit' : undefined"
            @click="closeMobile"
          >
            <Bookmark class="w-4 h-4 shrink-0" aria-hidden="true" />
            <span v-show="!isCollapsed" class="nav-item-text">Favorit</span>
          </NuxtLink>
        </div>
      </div>

      <!-- Group 2: Tata Kelola & Approval (PBAC Protected) -->
      <div v-if="canAccessApprovalInbox || canAccessAudit" class="nav-group">
        <p v-show="!isCollapsed" class="nav-group-label">Tata Kelola & Review</p>
        <div class="space-y-1">
          <NuxtLink
            v-if="canAccessApprovalInbox"
            to="/approvals"
            data-tour="nav-approvals"
            class="nav-item"
            :class="{ active: isActive('/approvals') }"
            :title="isCollapsed ? (`Approval Inbox${pendingApprovalsCount > 0 ? ' (' + pendingApprovalsCount + ')' : ''}`) : undefined"
            :aria-label="isCollapsed ? (`Approval Inbox${pendingApprovalsCount > 0 ? ' (' + pendingApprovalsCount + ')' : ''}`) : undefined"
            @click="closeMobile"
          >
            <ClipboardCheck class="w-4 h-4 shrink-0" aria-hidden="true" />
            <span v-show="!isCollapsed" class="nav-item-text flex-1">Approval Inbox</span>
            <span v-if="pendingApprovalsCount > 0" class="nav-bubble">
              {{ pendingApprovalsCount }}
            </span>
          </NuxtLink>

          <NuxtLink
            v-if="canAccessAudit"
            to="/approvals/audit"
            data-tour="nav-audit"
            class="nav-item"
            :class="{ active: isActive('/approvals/audit') }"
            :title="isCollapsed ? 'Audit & Verifikasi' : undefined"
            :aria-label="isCollapsed ? 'Audit & Verifikasi' : undefined"
            @click="closeMobile"
          >
            <ShieldCheck class="w-4 h-4 shrink-0" aria-hidden="true" />
            <span v-show="!isCollapsed" class="nav-item-text">Audit & Verifikasi</span>
          </NuxtLink>
        </div>
      </div>

      <!-- Group 3: Administrasi Sistem (PBAC Protected) -->
      <div v-if="isSuperAdmin || hasPermission('manage_roles') || hasPermission('manage_users') || hasPermission('FUNCTION_VIEW')" data-tour="nav-admin" class="nav-group">
        <p v-show="!isCollapsed" class="nav-group-label">Administrasi</p>
        <div class="space-y-1">
          <NuxtLink
            v-if="isSuperAdmin || hasPermission('FUNCTION_VIEW')"
            to="/functions"
            class="nav-item"
            :class="{ active: isActive('/functions') }"
            :title="isCollapsed ? 'Divisi & Fungsi' : undefined"
            :aria-label="isCollapsed ? 'Divisi & Fungsi' : undefined"
            @click="closeMobile"
          >
            <Building2 class="w-4 h-4 shrink-0" aria-hidden="true" />
            <span v-show="!isCollapsed" class="nav-item-text">Divisi & Fungsi</span>
          </NuxtLink>

          <NuxtLink
            v-if="isSuperAdmin || hasPermission('manage_roles')"
            to="/roles"
            class="nav-item"
            :class="{ active: isActive('/roles') }"
            :title="isCollapsed ? 'Role Management' : undefined"
            :aria-label="isCollapsed ? 'Role Management' : undefined"
            @click="closeMobile"
          >
            <KeyRound class="w-4 h-4 shrink-0" aria-hidden="true" />
            <span v-show="!isCollapsed" class="nav-item-text">Role Management</span>
          </NuxtLink>

          <NuxtLink
            v-if="isSuperAdmin || hasPermission('manage_users')"
            to="/users"
            class="nav-item"
            :class="{ active: isActive('/users') }"
            :title="isCollapsed ? 'User Management' : undefined"
            :aria-label="isCollapsed ? 'User Management' : undefined"
            @click="closeMobile"
          >
            <Users class="w-4 h-4 shrink-0" aria-hidden="true" />
            <span v-show="!isCollapsed" class="nav-item-text">User Management</span>
          </NuxtLink>
        </div>
      </div>
    </nav>

    <!-- Sidebar Footer -->
    <div class="sidebar-footer" :class="{ 'is-collapsed': isCollapsed }">
      <div v-show="!isCollapsed" class="footer-text">
        <p class="font-semibold text-white/90 text-[10px]">Pertamina KMS</p>
        <p class="text-[8px] text-white/50">v2.0.0-PROD Enterprise</p>
      </div>
      <span
        class="rounded bg-white/10 font-mono text-white/80 transition-all"
        :class="isCollapsed ? 'px-1.5 py-1 text-[8px]' : 'px-2 py-0.5 text-[9px] self-center'"
        :title="isCollapsed ? 'Pertamina KMS v2.0.0-PROD Enterprise (Aktif)' : undefined"
      >
        {{ isCollapsed ? 'v2.0' : 'Aktif' }}
      </span>
    </div>
  </aside>
</template>
