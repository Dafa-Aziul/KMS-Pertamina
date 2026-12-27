---
name: kms-db-seeder-migration
description: >-
  Use this skill when executing database migrations or authoring/running the Prisma seed script
  (`prisma/seed.ts`), including master roles, granular permissions, role-permission mappings,
  and initial Super Admin bootstrap.
---

# KMS Database Migration & Seeding Runbook (`kms-db-seeder-migration`)

This runbook defines the authoritative database seeding procedure for KMS, establishing the baseline Function, the 5 System Roles, the 39 Active Granular Master Permissions, default Role-Permission mappings, and the initial Super Admin account.

---

## 1. System Master Roles (5 Fixed Architectural Roles)

The KMS platform mandates 5 default system roles in `roles`:
1. `ROLE_SUPER_ADMIN`: Global system superuser. Programmatic master-key bypass for all permissions and resources. Sole authority by default over User and Role Management, with full power to dynamically delegate any permission to any role at runtime.
2. `ROLE_VP`: Vice President. Cross-functional enterprise visibility and Tier 4 (Executive) Approver. No user/role management by default.
3. `ROLE_MANAGER`: Department/Division Manager. Unlocks all projects and applications in their assigned division (`function_id`). Tier 3 Approver. No user/role management by default (delegatable by Super Admin).
4. `ROLE_PIC_PROJECT`: PIC Project / Asst. Manager. Appointed on `projects.pic_project_id`, unlocking the project and all applications in it. Tier 2 Approver. Has `PROJECT_VIEW` (View-Only on projects; cannot create/delete projects).
5. `ROLE_DEVELOPER`: Developer / Pegawai Teknis. Assigned to specific applications via `user_applications` or appointed as `applications.pic_id`. When appointed as `applications.pic_id` on an application, the Contextual PIC Engine automatically grants full PIC authority on that application; on other applications where they are only in `user_applications`, they act as regular team members. *(Seed automatically migrates legacy `ROLE_PIC` to `ROLE_DEVELOPER` if present in an existing database.)*

---

## 2. Granular Master Permissions (39 Active System Permissions)

All operations across all modules are governed by 39 active granular permissions in the `permissions` table:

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
| **APPLICATION** | `APPLICATION_VIEW` | View applications catalog |
| **APPLICATION** | `APPLICATION_CREATE` | Register new application under project |
| **APPLICATION** | `APPLICATION_UPDATE` | Update application metadata |
| **APPLICATION** | `APPLICATION_DELETE` | Delete draft application |
| **APPLICATION** | `APPLICATION_ASSIGN_USER` | Assign PIC/developers to application (`user_applications`) |
| **VERSION** | `VERSION_VIEW` | View versions list and metadata |
| **VERSION** | `VERSION_CREATE` | Create draft version / trigger `addVersion` deep-clone |
| **VERSION** | `VERSION_SUBMIT` | Legacy permission constant (submit route is guarded by `requireResourceAccess` + PIC/Member/PIC Project check) |
| **VERSION** | `VERSION_DELETE` | Delete unapproved draft version |
| **APPROVAL** | `APPROVAL_VIEW_LOGS` | View sequential approval audit logs (`/approvals/audit`) |
| **APPROVAL** | `APPROVAL_VERIFY_INTEGRITY` | On-demand cryptographic SHA-256 verification |
*(Note: The 4 `APPROVAL_ACTION_*` codes are deprecated and excluded from `RoleService.getPermissionsCatalog()` & `prisma/seed.ts`; 4-tier approval authority is hardcoded via explicit assignment only.)*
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

### Default Seed Matrix (39 Active Permissions)
- **`ROLE_SUPER_ADMIN`**: All 39 active permissions.
- **`ROLE_VP`**: `FUNCTION_VIEW`, `PROJECT_VIEW`, `APPLICATION_VIEW`, `VERSION_VIEW`, `APPROVAL_VIEW_LOGS`, `APPROVAL_VERIFY_INTEGRITY`. *(Zero administrative USER/ROLE access by default; approval authority on Tier 4 VP is determined strictly by `projects.vp_id === userId`)*.
- **`ROLE_MANAGER`**: Division-level project/app governance, version submit, and all 10 doc section edits. *(Approval authority on Tier 3 Manager is determined strictly by `projects.manager_id === userId`)*.
- **`ROLE_PIC_PROJECT`**: `PROJECT_VIEW` (View-Only on projects), application management, and doc section edits. *(Approval authority on Tier 2 PIC Project is determined strictly by `projects.pic_project_id === userId`)*.
- **`ROLE_DEVELOPER`**: `PROJECT_VIEW` (View-Only on projects), `APPLICATION_VIEW`, `VERSION_VIEW`, `APPROVAL_VIEW_LOGS`, and doc section edits. *(Contextual PIC permissions `APPLICATION_UPDATE`, `APPLICATION_ASSIGN_USER`, `VERSION_CREATE`, and `VERSION_DELETE` are granted dynamically per application when `applications.pic_id === user.userId`; both PIC and assigned `user_applications` members can submit versions for review, and Tier 1 approval is strictly checked via `applications.pic_id === user.userId`)*.

### Dynamic Runtime Delegation
Super Admin can grant or revoke ANY permission (such as `USER_VIEW` or `ROLE_VIEW`) to ANY role at runtime via `PUT /api/v1/roles/:roleId/permissions`. When modified, the backend calls `PermissionCache.refresh()` immediately, invalidating the in-memory cache with 0 ms delay.

---

## 4. Authoritative Seed Script (`prisma/seed.ts`)

```typescript
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

// 39 Active Master Granular Permissions (4 deprecated APPROVAL_ACTION_* codes cleaned up via deleteMany)
const MASTER_PERMISSIONS = [
  // Function module
  { permission_code: 'FUNCTION_VIEW', permission_name: 'View Functions', module: 'FUNCTION', type: 'READ', description: 'Lihat daftar divisi/fungsi' },
  { permission_code: 'FUNCTION_CREATE', permission_name: 'Create Function', module: 'FUNCTION', type: 'WRITE', description: 'Tambah divisi/fungsi baru' },
  { permission_code: 'FUNCTION_UPDATE', permission_name: 'Update Function', module: 'FUNCTION', type: 'WRITE', description: 'Ubah informasi divisi/fungsi' },
  { permission_code: 'FUNCTION_DELETE', permission_name: 'Delete Function', module: 'FUNCTION', type: 'WRITE', description: 'Hapus divisi/fungsi' },

  // Project module
  { permission_code: 'PROJECT_VIEW', permission_name: 'View Projects', module: 'PROJECT', type: 'READ', description: 'Lihat daftar proyek' },
  { permission_code: 'PROJECT_CREATE', permission_name: 'Create Project', module: 'PROJECT', type: 'WRITE', description: 'Tambah proyek baru' },
  { permission_code: 'PROJECT_UPDATE', permission_name: 'Update Project', module: 'PROJECT', type: 'WRITE', description: 'Ubah informasi proyek' },
  { permission_code: 'PROJECT_DELETE', permission_name: 'Delete Project', module: 'PROJECT', type: 'WRITE', description: 'Hapus proyek' },

  // Application module
  { permission_code: 'APPLICATION_VIEW', permission_name: 'View Applications', module: 'APPLICATION', type: 'READ', description: 'Lihat daftar aplikasi' },
  { permission_code: 'APPLICATION_CREATE', permission_name: 'Create Application', module: 'APPLICATION', type: 'WRITE', description: 'Tambah aplikasi baru' },
  { permission_code: 'APPLICATION_UPDATE', permission_name: 'Update Application', module: 'APPLICATION', type: 'WRITE', description: 'Ubah data induk aplikasi' },
  { permission_code: 'APPLICATION_DELETE', permission_name: 'Delete Application', module: 'APPLICATION', type: 'WRITE', description: 'Hapus aplikasi' },
  { permission_code: 'APPLICATION_ASSIGN_USER', permission_name: 'Assign User to Application', module: 'APPLICATION', type: 'WRITE', description: 'Tugaskan PIC ke aplikasi' },

  // Version module
  { permission_code: 'VERSION_VIEW', permission_name: 'View Versions', module: 'VERSION', type: 'READ', description: 'Lihat daftar versi aplikasi' },
  { permission_code: 'VERSION_CREATE', permission_name: 'Create Version (Add Version)', module: 'VERSION', type: 'WRITE', description: 'Buat versi baru (deep-clone snapshot)' },
  { permission_code: 'VERSION_SUBMIT', permission_name: 'Submit Version for Review', module: 'VERSION', type: 'ACTION', description: 'Kirim draf versi ke alur peninjauan' },
  { permission_code: 'VERSION_DELETE', permission_name: 'Delete Draft Version', module: 'VERSION', type: 'WRITE', description: 'Hapus draf versi yang belum terbit' },

  // Approval engine & audit trail (aksi approve per tier hardcoded via assignment eksplisit)
  { permission_code: 'APPROVAL_VIEW_LOGS', permission_name: 'View Approval Logs', module: 'APPROVAL', type: 'READ', description: 'Lihat riwayat jejak audit persetujuan' },
  { permission_code: 'APPROVAL_VERIFY_INTEGRITY', permission_name: 'Verify Cryptographic Integrity', module: 'APPROVAL', type: 'READ', description: 'Verifikasi on-demand sidik jari SHA-256 dokumen' },

  // Documentation sections (editable on DRAFT/REJECTED only)
  { permission_code: 'DOC_SECTION_ABOUT_EDIT', permission_name: 'Edit About Section', module: 'DOCS', type: 'WRITE', description: 'Edit deskripsi & ringkasan aplikasi' },
  { permission_code: 'DOC_SECTION_INFO_EDIT', permission_name: 'Edit Information Section', module: 'DOCS', type: 'WRITE', description: 'Edit info server & database' },
  { permission_code: 'DOC_SECTION_LINKS_EDIT', permission_name: 'Edit Links Section', module: 'DOCS', type: 'WRITE', description: 'Edit tautan Figma, Swagger, repo' },
  { permission_code: 'DOC_SECTION_ROLES_EDIT', permission_name: 'Edit Roles Section', module: 'DOCS', type: 'WRITE', description: 'Edit peran fungsional aplikasi' },
  { permission_code: 'DOC_SECTION_FEATURES_EDIT', permission_name: 'Edit Features Section', module: 'DOCS', type: 'WRITE', description: 'Edit fitur & alur proses' },
  { permission_code: 'DOC_SECTION_ARCH_EDIT', permission_name: 'Edit Architecture Section', module: 'DOCS', type: 'WRITE', description: 'Edit lapisan arsitektur sistem' },
  { permission_code: 'DOC_SECTION_TECH_EDIT', permission_name: 'Edit Technology Section', module: 'DOCS', type: 'WRITE', description: 'Edit daftar tech stack' },
  { permission_code: 'DOC_SECTION_HISTORY_EDIT', permission_name: 'Edit History Section', module: 'DOCS', type: 'WRITE', description: 'Edit riwayat rilis & migrasi' },
  { permission_code: 'DOC_SECTION_TEAM_EDIT', permission_name: 'Edit Team Section', module: 'DOCS', type: 'WRITE', description: 'Edit personel pengembang' },
  { permission_code: 'DOC_SECTION_FILES_UPLOAD', permission_name: 'Upload Physical Documents', module: 'DOCS', type: 'WRITE', description: 'Unggah file dokumen fisik (BRD, FSD)' },
  { permission_code: 'DOC_SECTION_FILES_DELETE', permission_name: 'Delete Physical Documents', module: 'DOCS', type: 'WRITE', description: 'Hapus file dokumen fisik' },

  // RBAC & user management
  { permission_code: 'USER_VIEW', permission_name: 'View Users', module: 'RBAC', type: 'READ', description: 'Lihat daftar akun pengguna' },
  { permission_code: 'USER_CREATE', permission_name: 'Create User', module: 'RBAC', type: 'WRITE', description: 'Tambah akun pengguna baru' },
  { permission_code: 'USER_UPDATE', permission_name: 'Update User', module: 'RBAC', type: 'WRITE', description: 'Ubah informasi pengguna' },
  { permission_code: 'USER_DELETE', permission_name: 'Delete User', module: 'RBAC', type: 'WRITE', description: 'Hapus akun pengguna' },
  { permission_code: 'ROLE_VIEW', permission_name: 'View Roles & Permissions', module: 'RBAC', type: 'READ', description: 'Lihat master role dan hak akses' },
  { permission_code: 'ROLE_CREATE', permission_name: 'Create Role', module: 'RBAC', type: 'WRITE', description: 'Tambah peran baru' },
  { permission_code: 'ROLE_UPDATE', permission_name: 'Update Role', module: 'RBAC', type: 'WRITE', description: 'Ubah nama dan deskripsi peran' },
  { permission_code: 'ROLE_UPDATE_PERMISSIONS', permission_name: 'Update Role Permissions', module: 'RBAC', type: 'WRITE', description: 'Ubah pemetaan hak akses suatu role secara dinamis' },
  { permission_code: 'ROLE_DELETE', permission_name: 'Delete Role', module: 'RBAC', type: 'WRITE', description: 'Hapus peran' }
];

// 5 System Roles
const MASTER_ROLES = [
  { role_code: 'ROLE_SUPER_ADMIN', role_name: 'Super Administrator', description: 'Akses penuh dan bypass seluruh sistem', is_system: true },
  { role_code: 'ROLE_VP', role_name: 'Vice President', description: 'Pimpinan divisi tingkat enterprise (Tier 4 Approval)', is_system: true },
  { role_code: 'ROLE_MANAGER', role_name: 'Department Manager', description: 'Manajer divisi/departemen (Tier 3 Approval)', is_system: true },
  { role_code: 'ROLE_PIC_PROJECT', role_name: 'PIC Project', description: 'Penanggung jawab proyek / koordinator tim (Tier 2 Approval)', is_system: true },
  { role_code: 'ROLE_DEVELOPER', role_name: 'Developer / Pegawai Teknis', description: 'Pegawai teknis / developer yang dapat ditunjuk sebagai penanggung jawab (PIC) aplikasi atau anggota tim', is_system: true }
];

async function main() {
  console.log('[Seed] Starting database seed...');

  // 1. Seed default Function
  const initialFunction = await prisma.functions.upsert({
    where: { name: 'IT Digital Development' },
    update: {
      description: 'Divisi Rekayasa & Pengembangan Perangkat Lunak Digital'
    },
    create: {
      name: 'IT Digital Development',
      description: 'Divisi Rekayasa & Pengembangan Perangkat Lunak Digital'
    }
  });

  // Clean up deprecated APPROVAL_ACTION_* permissions
  await prisma.permissions.deleteMany({
    where: {
      permission_code: {
        in: ['APPROVAL_ACTION_PIC', 'APPROVAL_ACTION_ASST_MGR', 'APPROVAL_ACTION_MGR', 'APPROVAL_ACTION_VP']
      }
    }
  });

  // 2. Seed Master Permissions
  const permissionMap = new Map<string, string>();
  for (const perm of MASTER_PERMISSIONS) {
    const record = await prisma.permissions.upsert({
      where: { permission_code: perm.permission_code },
      update: {
        permission_name: perm.permission_name,
        module: perm.module,
        type: perm.type,
        description: perm.description
      },
      create: perm
    });
    permissionMap.set(perm.permission_code, record.id);
  }

  // Migrate legacy ROLE_PIC to ROLE_DEVELOPER if present in existing DB
  const legacyPicRole = await prisma.roles.findUnique({ where: { role_code: 'ROLE_PIC' } });
  const existingDevRole = await prisma.roles.findUnique({ where: { role_code: 'ROLE_DEVELOPER' } });
  if (legacyPicRole && !existingDevRole) {
    await prisma.roles.update({
      where: { id: legacyPicRole.id },
      data: {
        role_code: 'ROLE_DEVELOPER',
        role_name: 'Developer / Pegawai Teknis'
      }
    });
  }

  // 3. Seed Master Roles
  const roleMap = new Map<string, string>();
  for (const r of MASTER_ROLES) {
    const role = await prisma.roles.upsert({
      where: { role_code: r.role_code },
      update: {
        role_name: r.role_name,
        description: r.description,
        is_system: r.is_system
      },
      create: r
    });
    roleMap.set(r.role_code, role.id);
  }

  // 4. Seed Role-Permissions Mapping
  for (const [code, roleId] of Array.from(roleMap.entries())) {
    let allowedCodes: string[] = [];

    if (code === 'ROLE_SUPER_ADMIN') {
      allowedCodes = MASTER_PERMISSIONS.map((p) => p.permission_code);
    } else if (code === 'ROLE_VP') {
      allowedCodes = [
        'FUNCTION_VIEW', 'PROJECT_VIEW', 'APPLICATION_VIEW', 'VERSION_VIEW',
        'APPROVAL_VIEW_LOGS', 'APPROVAL_VERIFY_INTEGRITY'
      ];
    } else if (code === 'ROLE_MANAGER') {
      allowedCodes = [
        'FUNCTION_VIEW', 'PROJECT_VIEW', 'PROJECT_CREATE', 'PROJECT_UPDATE',
        'APPLICATION_VIEW', 'APPLICATION_CREATE', 'APPLICATION_UPDATE', 'APPLICATION_ASSIGN_USER',
        'VERSION_VIEW', 'VERSION_CREATE', 'VERSION_SUBMIT',
        'APPROVAL_VIEW_LOGS', 'APPROVAL_VERIFY_INTEGRITY',
        'DOC_SECTION_ABOUT_EDIT', 'DOC_SECTION_INFO_EDIT', 'DOC_SECTION_LINKS_EDIT',
        'DOC_SECTION_ROLES_EDIT', 'DOC_SECTION_FEATURES_EDIT', 'DOC_SECTION_ARCH_EDIT',
        'DOC_SECTION_TECH_EDIT', 'DOC_SECTION_HISTORY_EDIT', 'DOC_SECTION_TEAM_EDIT',
        'DOC_SECTION_FILES_UPLOAD', 'DOC_SECTION_FILES_DELETE'
      ];
    } else if (code === 'ROLE_PIC_PROJECT') {
      allowedCodes = [
        'PROJECT_VIEW', 'APPLICATION_VIEW', 'APPLICATION_CREATE', 'APPLICATION_UPDATE',
        'APPLICATION_ASSIGN_USER', 'VERSION_VIEW', 'VERSION_CREATE', 'VERSION_SUBMIT',
        'APPROVAL_VIEW_LOGS', 'APPROVAL_VERIFY_INTEGRITY',
        'DOC_SECTION_ABOUT_EDIT', 'DOC_SECTION_INFO_EDIT', 'DOC_SECTION_LINKS_EDIT',
        'DOC_SECTION_ROLES_EDIT', 'DOC_SECTION_FEATURES_EDIT', 'DOC_SECTION_ARCH_EDIT',
        'DOC_SECTION_TECH_EDIT', 'DOC_SECTION_HISTORY_EDIT', 'DOC_SECTION_TEAM_EDIT',
        'DOC_SECTION_FILES_UPLOAD', 'DOC_SECTION_FILES_DELETE'
      ];
    } else if (code === 'ROLE_DEVELOPER') {
      allowedCodes = [
        'PROJECT_VIEW', 'APPLICATION_VIEW', 'VERSION_VIEW', 'APPROVAL_VIEW_LOGS',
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
      name: 'System Administrator',
      email: adminEmail,
      password: hashedPassword,
      job_title: 'Enterprise Architecture Lead',
      status: 'ACTIVE',
      function_id: initialFunction.id,
      role_id: superAdminRoleId
    }
  });

  console.log(
    `[Seed] Completed (${MASTER_PERMISSIONS.length} permissions, ${MASTER_ROLES.length} roles) | Super Admin: ${adminUser.email} / AdminPassword123!`
  );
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
