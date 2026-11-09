import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

// Master granular permissions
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

  // Approval engine & audit trail
  { permission_code: 'APPROVAL_VIEW_LOGS', permission_name: 'View Approval Logs', module: 'APPROVAL', type: 'READ', description: 'Lihat riwayat jejak audit persetujuan' },
  { permission_code: 'APPROVAL_ACTION_PIC', permission_name: 'Approve as PIC (Tier 1)', module: 'APPROVAL', type: 'ACTION', description: 'Tindakan persetujuan Tier 1 PIC' },
  { permission_code: 'APPROVAL_ACTION_ASST_MGR', permission_name: 'Approve as Team Leader (Tier 2)', module: 'APPROVAL', type: 'ACTION', description: 'Tindakan persetujuan Tier 2 Team Leader / Asst. Manager' },
  { permission_code: 'APPROVAL_ACTION_MGR', permission_name: 'Approve as Manager (Tier 3)', module: 'APPROVAL', type: 'ACTION', description: 'Tindakan persetujuan Tier 3 Manager' },
  { permission_code: 'APPROVAL_ACTION_VP', permission_name: 'Approve as VP (Tier 4)', module: 'APPROVAL', type: 'ACTION', description: 'Tindakan persetujuan Tier 4 VP' },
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

// System roles (Status PIC ditentukan secara kontekstual per aplikasi via applications.pic_id)
const MASTER_ROLES = [
  { role_code: 'ROLE_SUPER_ADMIN', role_name: 'Super Administrator', description: 'Akses penuh dan bypass seluruh sistem', is_system: true },
  { role_code: 'ROLE_VP', role_name: 'Vice President', description: 'Pimpinan divisi tingkat enterprise (Tier 4 Approval)', is_system: true },
  { role_code: 'ROLE_MANAGER', role_name: 'Department Manager', description: 'Manajer divisi/departemen (Tier 3 Approval)', is_system: true },
  { role_code: 'ROLE_TEAM_LEADER', role_name: 'Team Leader', description: 'Pimpinan tim / asisten manajer proyek (Tier 2 Approval)', is_system: true },
  { role_code: 'ROLE_DEVELOPER', role_name: 'Developer / Pegawai Teknis', description: 'Pegawai teknis / developer (otomatis berwenang penuh sebagai PIC saat ditunjuk di applications.pic_id, atau sebagai Anggota Tim di aplikasi lain)', is_system: true }
];

async function main() {
  console.log('[Seed] Starting database seed...');

  // Seed default function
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

  // Seed master permissions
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

  // Seed master roles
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

  // Map roles to permissions
  for (const [code, roleId] of Array.from(roleMap.entries())) {
    let allowedCodes: string[] = [];

    if (code === 'ROLE_SUPER_ADMIN') {
      allowedCodes = MASTER_PERMISSIONS.map((p) => p.permission_code);
    } else if (code === 'ROLE_VP') {
      allowedCodes = [
        'FUNCTION_VIEW', 'PROJECT_VIEW', 'APPLICATION_VIEW', 'VERSION_VIEW',
        'APPROVAL_VIEW_LOGS', 'APPROVAL_ACTION_VP', 'APPROVAL_VERIFY_INTEGRITY'
      ];
    } else if (code === 'ROLE_MANAGER') {
      allowedCodes = [
        'FUNCTION_VIEW', 'PROJECT_VIEW', 'PROJECT_CREATE', 'PROJECT_UPDATE',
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

  // Seed default Super Admin account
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
    console.error('[Seed] Failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
