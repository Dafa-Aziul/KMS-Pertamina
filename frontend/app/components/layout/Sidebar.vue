<script setup lang="ts">
import {
  LayoutDashboard,
  FolderKanban,
  FileText,
  ClipboardCheck,
  ShieldCheck,
  KeyRound,
  Users,
  ExternalLink,
  ChevronRight,
  GitBranch,
} from 'lucide-vue-next'

const route = useRoute()
const { user, isSuperAdmin, hasPermission } = useAuth()
const { fetchApi } = useApi()

const pendingApprovalsCount = ref(0)

onMounted(async () => {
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
  if (path === '/') return route.path === '/'
  return route.path.startsWith(path)
}
</script>

<template>
  <aside class="sidebar">
    <!-- Brand Logo -->
    <NuxtLink to="/" class="brand">
      <div class="brand-logo">
        KMS
      </div>
      <div>
        <strong>KMS Pertamina</strong>
        <small>Knowledge Management</small>
      </div>
    </NuxtLink>

    <!-- Navigation Menu -->
    <nav class="flex-1 overflow-y-auto px-3 py-2 space-y-5">
      <!-- Group 1: Workspace Utama -->
      <div class="nav-group">
        <p class="nav-group-label">Menu Utama</p>
        <div class="space-y-1">
          <NuxtLink
            to="/"
            class="nav-item"
            :class="{ active: isActive('/') }"
          >
            <LayoutDashboard class="w-4 h-4 shrink-0" />
            <span>Dashboard</span>
          </NuxtLink>

          <NuxtLink
            to="/projects"
            class="nav-item"
            :class="{ active: isActive('/projects') }"
          >
            <FolderKanban class="w-4 h-4 shrink-0" />
            <span>Projects & Apps</span>
          </NuxtLink>

          <NuxtLink
            to="/mindmap"
            class="nav-item"
            :class="{ active: isActive('/mindmap') }"
          >
            <GitBranch class="w-4 h-4 shrink-0" />
            <span>Virtual Mindmap</span>
          </NuxtLink>
        </div>
      </div>

      <!-- Group 2: Tata Kelola & Approval -->
      <div class="nav-group">
        <p class="nav-group-label">Tata Kelola & Review</p>
        <div class="space-y-1">
          <NuxtLink
            to="/approvals"
            class="nav-item"
            :class="{ active: isActive('/approvals') }"
          >
            <ClipboardCheck class="w-4 h-4 shrink-0" />
            <span class="flex-1">Approval Inbox</span>
            <span v-if="pendingApprovalsCount > 0" class="nav-bubble">
              {{ pendingApprovalsCount }}
            </span>
          </NuxtLink>

          <NuxtLink
            to="/approvals/audit"
            class="nav-item"
            :class="{ active: isActive('/approvals/audit') }"
          >
            <ShieldCheck class="w-4 h-4 shrink-0" />
            <span>Audit & Verifikasi</span>
          </NuxtLink>
        </div>
      </div>

      <!-- Group 3: Administrasi Sistem (PBAC Protected) -->
      <div v-if="isSuperAdmin || hasPermission('manage_roles') || hasPermission('manage_users')" class="nav-group">
        <p class="nav-group-label">Administrasi</p>
        <div class="space-y-1">
          <NuxtLink
            v-if="isSuperAdmin || hasPermission('manage_roles')"
            to="/admin/roles"
            class="nav-item"
            :class="{ active: isActive('/admin/roles') }"
          >
            <KeyRound class="w-4 h-4 shrink-0" />
            <span>Role & PBAC</span>
          </NuxtLink>

          <NuxtLink
            v-if="isSuperAdmin || hasPermission('manage_users')"
            to="/admin/users"
            class="nav-item"
            :class="{ active: isActive('/admin/users') }"
          >
            <Users class="w-4 h-4 shrink-0" />
            <span>Pengguna & Scoping</span>
          </NuxtLink>
        </div>
      </div>
    </nav>

    <!-- Sidebar Footer -->
    <div class="sidebar-footer">
      <div>
        <p class="font-semibold text-white/90 text-[10px]">Pertamina KMS</p>
        <p class="text-[8px] text-white/50">v2.0.0-PROD Enterprise</p>
      </div>
      <span class="px-2 py-0.5 rounded bg-white/10 text-[9px] font-mono text-white/80 self-center">
        Live
      </span>
    </div>
  </aside>
</template>

