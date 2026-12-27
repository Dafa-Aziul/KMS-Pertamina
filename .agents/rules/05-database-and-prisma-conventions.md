# Database & Prisma Conventions

All database operations and models in KMS **MUST** adhere to the following rules:

---

## 1. Primary Keys & Identifiers
* All primary keys **MUST** use UUID v4:
  ```prisma
  id String @id @default(uuid()) @db.VarChar(36)
  ```
* Never use auto-incrementing integer IDs for domain entities.

---

## 2. Foreign Key Deletion Policies
* **Parent-Child Cascades (`onDelete: Cascade`)**:
  - `application_versions` belonging to an application.
  - The 10 documentation sections belonging to an `application_version`.
  - Feature sub-entities (`feature_flows`, `feature_screens`, `role_feature_access`).
* **Protected Entities (`onDelete: Restrict`)**:
  - `functions` cannot be deleted if projects or users are linked.
  - `roles` cannot be deleted if `users` are assigned (`users.role` is `onDelete: Restrict`; `role_permissions` uses `onDelete: Cascade`).
* **Optional References (`onDelete: SetNull`)**:
  - Approver / creator assignments in `projects` (`pic_project_id`, `manager_id`, `vp_id`).
  - `applications.pic_id` and `notifications.actor_id`.

---

## 3. Atomic Multi-Table Mutations
* Any operation modifying more than one table, or performing status transitions, **MUST** be executed within an interactive transaction:
  ```typescript
  await prisma.$transaction(async (tx) => {
    // tx.model.operation()
  });
  ```
* Never issue separate uncoordinated `prisma.model.create()` or `prisma.model.update()` calls for multi-step mutations.

---

## 4. Query Performance & Concurrency
* **Pagination & Counts**: When listing entities, always run `findMany` and `count` concurrently using `Promise.all`:
  ```typescript
  const [items, total] = await Promise.all([
    prisma.projects.findMany({ skip, take, where }),
    prisma.projects.count({ where })
  ]);
  ```
* **Selected Fields**: Avoid over-fetching massive relation trees when only shallow metadata is required.
