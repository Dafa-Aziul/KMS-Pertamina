---
name: kms-db-seeder-migration
description: >-
  Use this skill when executing database migrations or authoring/running the Prisma seed script
  (`prisma/seed.ts`), including master roles, granular permissions, role-permission mappings,
  and initial Super Admin bootstrap.
---

# KMS Database Migration & Seeding Runbook

## 1. System Master Roles
The system mandates exactly 5 system roles:
1. `ROLE_SUPER_ADMIN`: Global system superuser, bypasses all permission and resource access checks.
2. `ROLE_VP`: Vice President, executive approver (Tier 4).
3. `ROLE_MANAGER`: Manager, senior approver (Tier 3).
4. `ROLE_TEAM_LEADER`: Team Leader, project approver (Tier 2).
5. `ROLE_PIC`: PIC / Lead Developer, documentation contributor and Tier 1 approver.

## 2. Granular Master Permission Codes
Seed the following master permissions categorized by module group:

| Module Group | Permission Code | Description |
|---|---|---|
| `FUNCTION` | `FUNCTION_CREATE` | Create new organization functions |
| `FUNCTION` | `FUNCTION_READ` | View list and details of functions |
| `FUNCTION` | `FUNCTION_UPDATE` | Update function metadata |
| `FUNCTION` | `FUNCTION_DELETE` | Delete empty functions |
| `PROJECT` | `PROJECT_CREATE` | Create new projects under functions |
| `PROJECT` | `PROJECT_READ` | View projects user is assigned to |
| `PROJECT` | `PROJECT_UPDATE` | Update project metadata |
| `PROJECT` | `PROJECT_DELETE` | Remove projects |
| `APPLICATION` | `APPLICATION_CREATE` | Register new applications under projects |
| `APPLICATION` | `APPLICATION_READ` | View applications |
| `APPLICATION` | `APPLICATION_UPDATE` | Update application details |
| `APPLICATION` | `APPLICATION_DELETE` | Delete draft applications |
| `VERSION` | `VERSION_CREATE` | Create draft versions or clone (`addVersion`) |
| `VERSION` | `VERSION_UPDATE` | Edit documentation in DRAFT versions |
| `VERSION` | `VERSION_SUBMIT` | Submit DRAFT version for review (`IN_REVIEW`) |
| `APPROVAL` | `APPROVAL_PIC` | Approve/Reject Tier 1 (PIC) |
| `APPROVAL` | `APPROVAL_TEAM_LEADER` | Approve/Reject Tier 2 (Team Leader) |
| `APPROVAL` | `APPROVAL_MANAGER` | Approve/Reject Tier 3 (Manager) |
| `APPROVAL` | `APPROVAL_VP` | Approve/Reject Tier 4 (Vice President) |
| `MINDMAP` | `MINDMAP_VIEW` | View derived virtual mindmap |
| `DOCUMENT` | `DOCUMENT_UPLOAD` | Upload documents and compute SHA-256 |
| `DOCUMENT` | `DOCUMENT_DOWNLOAD`| Download uploaded physical documents |
| `RBAC` | `RBAC_MANAGE` | Assign roles and permissions |

## 3. Seed Implementation Blueprint (`prisma/seed.ts`)
```typescript
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding KMS database...');

  // 1. Seed Default Function
  const itDigital = await prisma.functions.upsert({
    where: { name: 'IT Digital' },
    update: {},
    create: {
      name: 'IT Digital',
      description: 'Divisi Teknologi Informasi dan Transformasi Digital'
    }
  });

  // 2. Seed Master Roles
  const rolesData = [
    { name: 'Super Administrator', role_code: 'ROLE_SUPER_ADMIN', description: 'Full system root access' },
    { name: 'Vice President', role_code: 'ROLE_VP', description: 'Executive division leader and Tier 4 approver' },
    { name: 'Manager', role_code: 'ROLE_MANAGER', description: 'Project manager and Tier 3 approver' },
    { name: 'Team Leader', role_code: 'ROLE_TEAM_LEADER', description: 'Technical lead and Tier 2 approver' },
    { name: 'PIC Developer', role_code: 'ROLE_PIC', description: 'Application PIC and Tier 1 contributor/approver' }
  ];

  const roleMap: Record<string, string> = {};
  for (const r of rolesData) {
    const role = await prisma.roles.upsert({
      where: { role_code: r.role_code },
      update: {},
      create: r
    });
    roleMap[r.role_code] = role.id;
  }

  // 3. Seed Master Permissions
  // (Upsert all permissions listed in table above)...

  // 4. Seed Initial Super Admin User
  const passwordHash = await bcrypt.hash('Admin@KMS2026!', 10);
  await prisma.users.upsert({
    where: { email: 'superadmin@kms.local' },
    update: {},
    create: {
      email: 'superadmin@kms.local',
      password_hash: passwordHash,
      full_name: 'Root Administrator',
      function_id: itDigital.id,
      role_id: roleMap['ROLE_SUPER_ADMIN'],
      job_title: 'Head of Enterprise Architecture',
      status: 'ACTIVE'
    }
  });

  console.log('Database seeding completed successfully.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
```

## 4. CLI Execution
```bash
# Generate Prisma Client
npx prisma generate

# Create and apply migration
npx prisma migrate dev --name init_kms_v2

# Run seed
npx prisma db seed
```
