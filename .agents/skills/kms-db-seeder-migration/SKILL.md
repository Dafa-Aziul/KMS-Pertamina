---
name: kms-db-seeder-migration
description: >-
  Use this skill when executing database migrations or authoring/running the Prisma seed script
  (`prisma/seed.ts`), including master roles, granular permissions, role-permission mappings,
  and initial Super Admin bootstrap.
---

# KMS Database Migration & Seeding Runbook (`kms-db-seeder-migration`)

This runbook defines the authoritative database seeding procedure for KMS, establishing the baseline Function, the 5 System Roles, the 44 Granular Master Permissions, default Role-Permission mappings, and the initial Super Admin account.

---

## 1. System Master Roles (5 Fixed Architectural Roles)

The KMS platform mandates 5 default system roles in `roles`:
1. `ROLE_SUPER_ADMIN`: Global system superuser. Programmatic master-key bypass for all permissions and resources. Sole authority by default over User and Role Management, with full power to dynamically delegate any permission to any role at runtime.
2. `ROLE_VP`: Vice President. Cross-functional enterprise visibility and Tier 4 (Executive) Approver. No user/role management by default.
3. `ROLE_MANAGER`: Department/Division Manager. Unlocks all projects and applications in their assigned division (`function_id`). Tier 3 Approver. No user/role management by default (delegatable by Super Admin).
4. `ROLE_TEAM_LEADER`: Team Leader / Asst. Manager. Appointed on `projects.team_leader_id`, unlocking the project and all applications in it. Tier 2 Approver. Has `PROJECT_VIEW` (View-Only on projects; cannot create/delete projects).
5. `ROLE_DEVELOPER`: Developer / Pegawai Teknis. Assigned to specific applications via `user_applications` or appointed as `applications.pic_id`. When appointed as `applications.pic_id` on an application, the Contextual PIC Engine automatically grants full PIC authority on that application; on other applications where they are only in `user_applications`, they act as regular team members.

---

## 2. Granular Master Permissions (44 System Permissions)

All operations across all modules are governed by 44 granular permissions in the `permissions` table:

| Module Group | Permission Code | Description |
|---|---|---|
| **FUNCTION** | `FUNCTION_VIEW` | View list and details of organization divisions |
| **FUNCTION** | `FUNCTION_CREATE` | Create new organization division |
| **FUNCTION** | `FUNCTION_UPDATE` | Update division details |
| **FUNCTION** | `FUNCTION_DELETE` | Delete empty organization division |
| **PROJECT** | `PROJECT_VIEW` | View projects catalog (View-Only mode) |
| **PROJECT** | `PROJECT_CREATE` | Create new project under division |
| **PROJECT** | `PROJECT_UPDATE` | Update project metadata and status |
| **PROJECT** | `PROJECT_DELETE` | Archive or delete project |
| **PROJECT** | `PROJECT_ASSIGN_USER` | Assign managers/leads to project (`user_projects`) |
| **APPLICATION** | `APPLICATION_VIEW` | View applications catalog |
| **APPLICATION** | `APPLICATION_CREATE` | Register new application under project |
| **APPLICATION** | `APPLICATION_UPDATE` | Update application metadata |
| **APPLICATION** | `APPLICATION_DELETE` | Delete draft application |
| **APPLICATION** | `APPLICATION_ASSIGN_USER` | Assign PIC/developers to application (`user_applications`) |
| **VERSION** | `VERSION_VIEW` | View versions list and metadata |
| **VERSION** | `VERSION_CREATE` | Create draft version / trigger `addVersion` deep-clone |
| **VERSION** | `VERSION_SUBMIT` | Submit DRAFT version for review (`IN_REVIEW`) |
| **VERSION** | `VERSION_DELETE` | Delete unapproved draft version |
| **APPROVAL** | `APPROVAL_VIEW_LOGS` | View sequential approval audit logs |
| **APPROVAL** | `APPROVAL_ACTION_PIC` | Approve/Reject Tier 1 (PIC) |
| **APPROVAL** | `APPROVAL_ACTION_ASST_MGR` | Approve/Reject Tier 2 (Team Leader) |
| **APPROVAL** | `APPROVAL_ACTION_MGR` | Approve/Reject Tier 3 (Manager) |
| **APPROVAL** | `APPROVAL_ACTION_VP` | Approve/Reject Tier 4 (Vice President) |
| **APPROVAL** | `APPROVAL_VERIFY_INTEGRITY` | On-demand cryptographic SHA-256 verification |
| **DOCS** | `DOC_SECTION_ABOUT_EDIT` | Edit About section (DRAFT only) |
| **DOCS** | `DOC_SECTION_INFO_EDIT` | Edit Information section (DRAFT only) |
| **DOCS** | `DOC_SECTION_LINKS_EDIT` | Edit Links section (DRAFT only) |
| **DOCS** | `DOC_SECTION_ROLES_EDIT` | Edit Roles section (DRAFT only) |
| **DOCS** | `DOC_SECTION_FEATURES_EDIT` | Edit Features & flows section (DRAFT only) |
| **DOCS** | `DOC_SECTION_ARCH_EDIT` | Edit Architecture layers section (DRAFT only) |
| **DOCS** | `DOC_SECTION_TECH_EDIT` | Edit Tech Stack section (DRAFT only) |
| **DOCS** | `DOC_SECTION_HISTORY_EDIT` | Edit Development History section (DRAFT only) |
| **DOCS** | `DOC_SECTION_TEAM_EDIT` | Edit Team Developers section (DRAFT only) |
| **DOCS** | `DOC_SECTION_FILES_UPLOAD` | Upload physical documents with SHA-256 (DRAFT only) |
| **DOCS** | `DOC_SECTION_FILES_DELETE` | Delete physical document (DRAFT only) |
| **RBAC** | `USER_VIEW` | View users catalog and account details |
| **RBAC** | `USER_CREATE` | Create new user account |
| **RBAC** | `USER_UPDATE` | Update user profile, division, or role |
| **RBAC** | `USER_DELETE` | Deactivate or delete user account |
| **RBAC** | `ROLE_VIEW` | View roles catalog and assigned permissions |
| **RBAC** | `ROLE_CREATE` | Create custom enterprise role |
| **RBAC** | `ROLE_UPDATE` | Update role name and description |
| **RBAC** | `ROLE_UPDATE_PERMISSIONS` | Dynamically update role-permission mappings |
| **RBAC** | `ROLE_DELETE` | Delete custom enterprise role |

---

## 3. Default Role-Permission Seed Mapping & Dynamic Delegation

### Default Seed Matrix
- **`ROLE_SUPER_ADMIN`**: All 43 permissions.
- **`ROLE_VP`**: `FUNCTION_VIEW`, `PROJECT_VIEW`, `APPLICATION_VIEW`, `VERSION_VIEW`, `APPROVAL_VIEW_LOGS`, `APPROVAL_ACTION_VP`, `APPROVAL_VERIFY_INTEGRITY`. *(Zero administrative USER/ROLE access by default)*.
- **`ROLE_MANAGER`**: Division-level project/app governance, Tier 3 approval, version submit, and all 10 doc section edits. *(Zero administrative USER/ROLE access by default; delegatable by Super Admin)*.
- **`ROLE_TEAM_LEADER`**: `PROJECT_VIEW` (View-Only on projects), application management, Tier 2 approval, and doc section edits. *(Zero administrative USER/ROLE access by default)*.
- **`ROLE_DEVELOPER`**: `PROJECT_VIEW` (View-Only on projects), `APPLICATION_VIEW`, `VERSION_VIEW`, `APPROVAL_VIEW_LOGS`, and doc section edits. *(Contextual PIC permissions `APPLICATION_UPDATE`, `APPLICATION_ASSIGN_USER`, `VERSION_CREATE`, `VERSION_DELETE`, `VERSION_SUBMIT`, and `APPROVAL_ACTION_PIC` are granted dynamically per application when `applications.pic_id === user.userId`)*.

### Dynamic Runtime Delegation
Super Admin can grant or revoke ANY permission (such as `USER_VIEW` or `ROLE_VIEW`) to ANY role at runtime via `PUT /api/v1/roles/:roleId/permissions`. When modified, the backend calls `PermissionCache.refresh()` immediately, invalidating the in-memory cache with 0 ms delay.

---

## 4. Authoritative Seed Script (`prisma/seed.ts`)

```typescript
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

// 43 Master Granular Permissions
const MASTER_PERMISSIONS = [
  // FUNCTION MODULE
  { permission_code: 'FUNCTION_VIEW', name: 'View Functions', module_group: 'FUNCTION', description: 'Lihat daftar divisi/fungsi' },
  { permission_code: 'FUNCTION_CREATE', name: 'Create Function', module_group: 'FUNCTION', description: 'Tambah divisi/fungsi baru' },
  { permission_code: 'FUNCTION_UPDATE', name: 'Update Function', module_group: 'FUNCTION', description: 'Ubah informasi divisi/fungsi' },
  { permission_code: 'FUNCTION_DELETE', name: 'Delete Function', module_group: 'FUNCTION', description: 'Hapus divisi/fungsi' },

  // PROJECT MODULE
  { permission_code: 'PROJECT_VIEW', name: 'View Projects', module_group: 'PROJECT', description: 'Lihat daftar proyek' },
  { permission_code: 'PROJECT_CREATE', name: 'Create Project', module_group: 'PROJECT', description: 'Tambah proyek baru' },
  { permission_code: 'PROJECT_UPDATE', name: 'Update Project', module_group: 'PROJECT', description: 'Ubah informasi proyek' },
  { permission_code: 'PROJECT_DELETE', name: 'Delete Project', module_group: 'PROJECT', description: 'Hapus proyek' },
  { permission_code: 'PROJECT_ASSIGN_USER', name: 'Assign User to Project', module_group: 'PROJECT', description: 'Tugaskan manajer/lead ke proyek' },

  // APPLICATION MODULE
  { permission_code: 'APPLICATION_VIEW', name: 'View Applications', module_group: 'APPLICATION', description: 'Lihat daftar aplikasi' },
  { permission_code: 'APPLICATION_CREATE', name: 'Create Application', module_group: 'APPLICATION', description: 'Tambah aplikasi baru' },
  { permission_code: 'APPLICATION_UPDATE', name: 'Update Application', module_group: 'APPLICATION', description: 'Ubah data induk aplikasi' },
  { permission_code: 'APPLICATION_DELETE', name: 'Delete Application', module_group: 'APPLICATION', description: 'Hapus aplikasi' },
  { permission_code: 'APPLICATION_ASSIGN_USER', name: 'Assign User to Application', module_group: 'APPLICATION', description: 'Tugaskan PIC ke aplikasi' },

  // VERSION MODULE
  { permission_code: 'VERSION_VIEW', name: 'View Versions', module_group: 'VERSION', description: 'Lihat daftar versi aplikasi' },
  { permission_code: 'VERSION_CREATE', name: 'Create Version (Add Version)', module_group: 'VERSION', description: 'Buat versi baru (deep-clone snapshot)' },
  { permission_code: 'VERSION_SUBMIT', name: 'Submit Version for Review', module_group: 'VERSION', description: 'Kirim draf versi ke alur peninjauan' },
  { permission_code: 'VERSION_DELETE', name: 'Delete Draft Version', module_group: 'VERSION', description: 'Hapus draf versi yang belum terbit' },

  // APPROVAL ENGINE & AUDIT TRAIL
  { permission_code: 'APPROVAL_VIEW_LOGS', name: 'View Approval Logs', module_group: 'APPROVAL', description: 'Lihat riwayat jejak audit persetujuan' },
  { permission_code: 'APPROVAL_ACTION_PIC', name: 'Approve as PIC (Tier 1)', module_group: 'APPROVAL', description: 'Tindakan persetujuan Tier 1 PIC' },
  { permission_code: 'APPROVAL_ACTION_ASST_MGR', name: 'Approve as Team Leader (Tier 2)', module_group: 'APPROVAL', description: 'Tindakan persetujuan Tier 2 Team Leader / Asst. Manager' },
  { permission_code: 'APPROVAL_ACTION_MGR', name: 'Approve as Manager (Tier 3)', module_group: 'APPROVAL', description: 'Tindakan persetujuan Tier 3 Manager' },
  { permission_code: 'APPROVAL_ACTION_VP', name: 'Approve as VP (Tier 4)', module_group: 'APPROVAL', description: 'Tindakan persetujuan Tier 4 VP' },
  { permission_code: 'APPROVAL_VERIFY_INTEGRITY', name: 'Verify Cryptographic Integrity', module_group: 'APPROVAL', description: 'Verifikasi on-demand sidik jari SHA-256 dokumen' },

  // 10 DOCUMENTATION SECTIONS (EDIT HANYA PADA DRAFT)
  { permission_code: 'DOC_SECTION_ABOUT_EDIT', name: 'Edit About Section', module_group: 'DOCS', description: 'Edit deskripsi & ringkasan aplikasi' },
  { permission_code: 'DOC_SECTION_INFO_EDIT', name: 'Edit Information Section', module_group: 'DOCS', description: 'Edit info server & database' },
  { permission_code: 'DOC_SECTION_LINKS_EDIT', name: 'Edit Links Section', module_group: 'DOCS', description: 'Edit tautan Figma, Swagger, repo' },
  { permission_code: 'DOC_SECTION_ROLES_EDIT', name: 'Edit Roles Section', module_group: 'DOCS', description: 'Edit peran fungsional aplikasi' },
  { permission_code: 'DOC_SECTION_FEATURES_EDIT', name: 'Edit Features Section', module_group: 'DOCS', description: 'Edit fitur & alur proses' },
  { permission_code: 'DOC_SECTION_ARCH_EDIT', name: 'Edit Architecture Section', module_group: 'DOCS', description: 'Edit lapisan arsitektur sistem' },
  { permission_code: 'DOC_SECTION_TECH_EDIT', name: 'Edit Technology Section', module_group: 'DOCS', description: 'Edit daftar tech stack' },
  { permission_code: 'DOC_SECTION_HISTORY_EDIT', name: 'Edit History Section', module_group: 'DOCS', description: 'Edit riwayat rilis & migrasi' },
  { permission_code: 'DOC_SECTION_TEAM_EDIT', name: 'Edit Team Section', module_group: 'DOCS', description: 'Edit personel pengembang' },
  { permission_code: 'DOC_SECTION_FILES_UPLOAD', name: 'Upload Physical Documents', module_group: 'DOCS', description: 'Unggah file dokumen fisik (BRD, FSD)' },
  { permission_code: 'DOC_SECTION_FILES_DELETE', name: 'Delete Physical Documents', module_group: 'DOCS', description: 'Hapus file dokumen fisik' },

  // RBAC & USER MANAGEMENT
  { permission_code: 'USER_VIEW', name: 'View Users', module_group: 'RBAC', description: 'Lihat daftar akun pengguna' },
  { permission_code: 'USER_CREATE', name: 'Create User', module_group: 'RBAC', description: 'Tambah akun pengguna baru' },
  { permission_code: 'USER_UPDATE', name: 'Update User', module_group: 'RBAC', description: 'Ubah informasi pengguna' },
  { permission_code: 'USER_DELETE', name: 'Delete User', module_group: 'RBAC', description: 'Hapus akun pengguna' },
  { permission_code: 'ROLE_VIEW', name: 'View Roles & Permissions', module_group: 'RBAC', description: 'Lihat master role dan hak akses' },
  { permission_code: 'ROLE_CREATE', name: 'Create Role', module_group: 'RBAC', description: 'Tambah peran baru' },
  { permission_code: 'ROLE_UPDATE', name: 'Update Role', module_group: 'RBAC', description: 'Ubah nama dan deskripsi peran' },
  { permission_code: 'ROLE_UPDATE_PERMISSIONS', name: 'Update Role Permissions', module_group: 'RBAC', description: 'Ubah pemetaan hak akses suatu role secara dinamis' },
  { permission_code: 'ROLE_DELETE', name: 'Delete Role', module_group: 'RBAC', description: 'Hapus peran' }
];

// 5 System Roles
const MASTER_ROLES = [
  { role_code: 'ROLE_SUPER_ADMIN', name: 'Super Administrator', description: 'Akses penuh dan bypass seluruh sistem' },
  { role_code: 'ROLE_VP', name: 'Vice President', description: 'Pimpinan divisi tingkat enterprise (Tier 4 Approval)' },
  { role_code: 'ROLE_MANAGER', name: 'Department Manager', description: 'Manajer divisi/departemen (Tier 3 Approval)' },
  { role_code: 'ROLE_TEAM_LEADER', name: 'Team Leader', description: 'Pimpinan tim / asisten manajer proyek (Tier 2 Approval)' },
  { role_code: 'ROLE_PIC', name: 'Person in Charge (Lead Dev)', description: 'Penanggung jawab teknis aplikasi (Tier 1 Approval)' }
];

async function main() {
  console.log('🌱 Starting KMS Database Seeding...');

  // 1. Seed Master Function
  console.log('📁 Seeding default Function...');
  const initialFunction = await prisma.functions.upsert({
    where: { code: 'IT-DIGITAL' },
    update: {
      name: 'IT Digital Development',
      description: 'Divisi Rekayasa & Pengembangan Perangkat Lunak Digital'
    },
    create: {
      name: 'IT Digital Development',
      code: 'IT-DIGITAL',
      description: 'Divisi Rekayasa & Pengembangan Perangkat Lunak Digital'
    }
  });

  // 2. Seed Master Permissions
  console.log(`🔐 Seeding ${MASTER_PERMISSIONS.length} Master Permissions...`);
  const permissionMap = new Map<string, string>();
  for (const perm of MASTER_PERMISSIONS) {
    const record = await prisma.permissions.upsert({
      where: { permission_code: perm.permission_code },
      update: {
        name: perm.name,
        module_group: perm.module_group,
        description: perm.description
      },
      create: perm
    });
    permissionMap.set(perm.permission_code, record.id);
  }

  // 3. Seed Master Roles
  console.log(`🎭 Seeding ${MASTER_ROLES.length} Master Roles...`);
  const roleMap = new Map<string, string>();
  for (const r of MASTER_ROLES) {
    const role = await prisma.roles.upsert({
      where: { role_code: r.role_code },
      update: {
        name: r.name,
        description: r.description
      },
      create: r
    });
    roleMap.set(r.role_code, role.id);
  }

  // 4. Seed Role-Permissions Mapping
  console.log('🔗 Mapping Roles to Permissions...');
  for (const [code, roleId] of roleMap.entries()) {
    let allowedCodes: string[] = [];

    if (code === 'ROLE_SUPER_ADMIN') {
      allowedCodes = MASTER_PERMISSIONS.map(p => p.permission_code);
    } else if (code === 'ROLE_VP') {
      allowedCodes = [
        'FUNCTION_VIEW', 'PROJECT_VIEW', 'APPLICATION_VIEW', 'VERSION_VIEW',
        'APPROVAL_VIEW_LOGS', 'APPROVAL_ACTION_VP', 'APPROVAL_VERIFY_INTEGRITY'
      ];
    } else if (code === 'ROLE_MANAGER') {
      allowedCodes = [
        'FUNCTION_VIEW', 'PROJECT_VIEW', 'PROJECT_CREATE', 'PROJECT_UPDATE', 'PROJECT_ASSIGN_USER',
        'APPLICATION_VIEW', 'APPLICATION_CREATE', 'APPLICATION_UPDATE', 'APPLICATION_ASSIGN_USER',
        'VERSION_VIEW', 'VERSION_CREATE', 'VERSION_SUBMIT',
        'APPROVAL_VIEW_LOGS', 'APPROVAL_ACTION_MGR', 'APPROVAL_VERIFY_INTEGRITY',
        'DOC_SECTION_ABOUT_EDIT', 'DOC_SECTION_INFO_EDIT', 'DOC_SECTION_LINKS_EDIT',
        'DOC_SECTION_ROLES_EDIT', 'DOC_SECTION_FEATURES_EDIT', 'DOC_SECTION_ARCH_EDIT',
        'DOC_SECTION_TECH_EDIT', 'DOC_SECTION_HISTORY_EDIT', 'DOC_SECTION_TEAM_EDIT',
        'DOC_SECTION_FILES_UPLOAD', 'DOC_SECTION_FILES_DELETE'
      ];
    } else if (code === 'ROLE_TEAM_LEADER') {
      allowedCodes = [
        'PROJECT_VIEW', 'APPLICATION_VIEW', 'APPLICATION_CREATE', 'APPLICATION_UPDATE',
        'APPLICATION_ASSIGN_USER', 'VERSION_VIEW', 'VERSION_CREATE', 'VERSION_SUBMIT',
        'APPROVAL_VIEW_LOGS', 'APPROVAL_ACTION_ASST_MGR', 'APPROVAL_VERIFY_INTEGRITY',
        'DOC_SECTION_ABOUT_EDIT', 'DOC_SECTION_INFO_EDIT', 'DOC_SECTION_LINKS_EDIT',
        'DOC_SECTION_ROLES_EDIT', 'DOC_SECTION_FEATURES_EDIT', 'DOC_SECTION_ARCH_EDIT',
        'DOC_SECTION_TECH_EDIT', 'DOC_SECTION_HISTORY_EDIT', 'DOC_SECTION_TEAM_EDIT',
        'DOC_SECTION_FILES_UPLOAD', 'DOC_SECTION_FILES_DELETE'
      ];
    } else if (code === 'ROLE_PIC') {
      allowedCodes = [
        'PROJECT_VIEW', 'APPLICATION_VIEW', 'VERSION_VIEW', 'VERSION_CREATE', 'VERSION_SUBMIT',
        'APPROVAL_VIEW_LOGS', 'APPROVAL_ACTION_PIC',
        'DOC_SECTION_ABOUT_EDIT', 'DOC_SECTION_INFO_EDIT', 'DOC_SECTION_LINKS_EDIT',
        'DOC_SECTION_ROLES_EDIT', 'DOC_SECTION_FEATURES_EDIT', 'DOC_SECTION_ARCH_EDIT',
        'DOC_SECTION_TECH_EDIT', 'DOC_SECTION_HISTORY_EDIT', 'DOC_SECTION_TEAM_EDIT',
        'DOC_SECTION_FILES_UPLOAD', 'DOC_SECTION_FILES_DELETE'
      ];
    }

    for (const permCode of allowedCodes) {
      const permId = permissionMap.get(permCode);
      if (permId) {
        await prisma.role_permissions.upsert({
          where: {
            role_id_permission_id: { role_id: roleId, permission_id: permId }
          },
          update: {},
          create: {
            role_id: roleId,
            permission_id: permId
          }
        });
      }
    }
  }

  // 5. Seed Initial Super Admin Account
  console.log('👤 Seeding default Super Admin account...');
  const superAdminRoleId = roleMap.get('ROLE_SUPER_ADMIN')!;
  const adminEmail = 'admin@kms.local';
  const hashedPassword = await bcrypt.hash('AdminPassword123!', 10);

  const adminUser = await prisma.users.upsert({
    where: { email: adminEmail },
    update: {
      role_id: superAdminRoleId,
      function_id: initialFunction.id
    },
    create: {
      full_name: 'System Administrator',
      email: adminEmail,
      password_hash: hashedPassword,
      function_id: initialFunction.id,
      role_id: superAdminRoleId,
      is_active: true
    }
  });

  console.log('✅ Seeding completed successfully!');
  console.log('───────────────────────────────────────────────────────');
  console.log(`Default Super Admin Email    : ${adminUser.email}`);
  console.log(`Default Super Admin Password : AdminPassword123!`);
  console.log('───────────────────────────────────────────────────────');
}

main()
  .catch((e) => {
    console.error('❌ Seeding failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
```

---

## 5. Execution Instructions
```bash
# 1. Generate Prisma Client
npx prisma generate

# 2. Run Database Migrations
npx prisma migrate dev --name init_kms_v2

# 3. Seed Database
npx prisma db seed
```
