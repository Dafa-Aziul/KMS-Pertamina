# The 8 Non-Negotiable Architectural Golden Rules

Any code modification that violates these rules is considered a **CRITICAL SYSTEM DEFECT**:

### Golden Rule 1: Strict Immutability of Published Versions & Single Pipeline
* A version with status `PUBLISHED` is **PERMANENTLY LOCKED / READ-ONLY**.
* **NEVER** write an update endpoint or allow mutations on any documentation section belonging to a `PUBLISHED` version.
* All modifications to existing applications **MUST** occur through the `addVersion` cloning mechanism (with explicit SemVer string and change note).
* **Single Pipeline Constraint**: An application can have at most **ONE non-published version (`DRAFT`, `IN_REVIEW`, or `REJECTED`)** at any given time to eliminate documentation merge conflicts.
* **Auto-Init v1.0.0**: `POST /applications` automatically initializes Version `1.0.0` in `DRAFT` status and registers `pic_id` to `user_applications`.

### Golden Rule 2: Multi-Tier Approval Chain Sequence (Strict Assignment & Strict Audit)
* Approval progression must follow this exact order:
  $$\text{Tier 1: PIC} \longrightarrow \text{Tier 2: PIC\_PROJECT} \longrightarrow \text{Tier 3: MANAGER} \longrightarrow \text{Tier 4: VP}$$
* **Submission (`POST .../submit`)**: Allowed for `ROLE_SUPER_ADMIN`, `app.pic_id`, `project.pic_project_id`, or assigned app members (`user_applications`). Must validate both 10-section completeness AND approval-chain assignee completeness up to `approval_tier_target` (`422 INCOMPLETE_APPROVAL_CHAIN` if any required slot is unassigned). Sets status to `IN_REVIEW` **without** auto-approving Tier 1 (`PIC`) and notifies Tier 1 (`PIC`).
* **Strict Assignment Authority (Hardcoded)**: Tier approval authority is hardcoded via explicit assignee match ONLY (`app.pic_id`, `project.pic_project_id`, `project.manager_id`, `project.vp_id`) — **no** `APPROVAL_ACTION_*` PBAC checks, **no** division/function role fallback, and **no `ROLE_SUPER_ADMIN` bypass**.
* **Approval Inbox (`/approvals`)**: Menu is visible to all logged-in users; `GET /approvals/pending` filters items strictly to versions where the user is in the active approval chain (`SUPER_ADMIN` may monitor all `IN_REVIEW` items read-only in `mode=all_in_review`).
* An approver can only act if all preceding tiers are marked `APPROVED`.
* When the tier matching `applications.approval_tier_target` approves, the system **MUST automatically execute the Publish Transition**:
  1. Deactivate old active version: `is_active = false`.
  2. Activate this version: `status = 'PUBLISHED'`, `is_active = true`.

### Golden Rule 3: Atomic Mutation via Database Transactions (`tx`)
* All multi-entity state mutations **MUST** be wrapped in `prisma.$transaction(async (tx) => { ... })`:
  1. `POST /applications`: Creating application + auto-syncing `pic_id` to `user_applications` + creating Version `1.0.0` DRAFT.
  2. `POST /roles` & `PUT /roles/:roleId`: Unified All-in-One role creation & mutation persisting role identity and `role_permissions` atomically (refreshing `PermissionCache` post-commit).
  3. `addVersion`: Deep-cloning all 10 documentation sections into the new DRAFT.
  4. `publishVersion`: Deactivating previous active version and activating the published version.
* Never execute partial writes outside transactions.

### Golden Rule 4: The 3 Mandatory Middleware Guards & Strict App/Division Isolation
Protected endpoints must pass through the pipeline in strict order:
1. `authGuard`: Validates HttpOnly cookie JWT $\rightarrow$ attaches `req.user`.
2. `requirePermission(code)`: Validates role permissions from `PermissionCache` (39 active Role Management permissions; Audit Trail uses `APPROVAL_VIEW_LOGS` / `APPROVAL_VERIFY_INTEGRITY`, while 4-tier approval actions are hardcoded by explicit assignment). Super Admin (`ROLE_SUPER_ADMIN`) bypasses PBAC action checks.
3. `requireResourceAccess('project' | 'application')`: Validates 4-tier hierarchy (`VP`, `MANAGER`, `pic_project_id`, `pic_id`) and application member assignment in `user_applications`.
* **Strict Division Isolation Below VP**: `ROLE_MANAGER` is strictly locked to `function_id === user.functionId` on both `project` and `application` routes and list queries (`AND`-combined filters prevent `?function_id=` overwrites). All roles below VP are forbidden from creating or moving a project into another `function_id`.
* **Strict App Isolation**: Collaborator developers and interns assigned via `user_applications` (including cross-division loans) can ONLY access the explicitly assigned application (and view its parent project container).
* **Dual-Directional User Assignment**: Managed operationally by PIC/PIC Project at `POST /applications/:appId/users`, or centrally during onboarding by Super Admin at `POST /users/:userId/applications`.

### Golden Rule 5: Cryptographic Integrity Calculation on Approval
* Every approval action recorded in `version_approval_logs` **MUST** include:
  * `content_hash`: Deterministic SHA-256 of Canonical JSON snapshot of all rows + file checksums.
  * `signature_hash`: HMAC-SHA256 signature signed with `APP_CRYPTO_SECRET`.
  * `ip_address` & `user_agent`: Extracted from request metadata for Non-Repudiation.

### Golden Rule 6: Virtual Mindmap has NO Physical Table
* The Mindmap is a **computed / derived view** aggregated on-the-fly from:
  1. `application_roles` (Users branch)
  2. `application_features` (Features branch)
  3. `application_technology_stack` (Technology branch)
  4. `application_documents` (Documents branch)
* **NEVER** create a table named `application_mindmaps`.

### Golden Rule 7: Zero Business Logic in Controllers
* Controllers only parse HTTP requests (`req.params`, `req.query`, `req.body`), validate inputs, call the appropriate Service, and return using `ApiResponse`. All logic, transactions, and Prisma calls reside in `services/`.

### Golden Rule 8: Standardized Pagination, Query Parameters, & Search
* All listing endpoints (`GET /applications`, `GET /projects`, `GET /functions`, `GET /users`, etc.) **MUST** parse query parameters via `parsePaginationParams(req.query)` and return `{ items, meta: buildPaginationMeta(...) }`.
* Database queries in services **MUST** execute `prisma.model.findMany(...)` and `prisma.model.count(...)` concurrently using `Promise.all` to optimize MySQL throughput.
* Pagination limits must be strictly bounded: Default `limit: 10`, Maximum `limit: 100` items per page.
* Case-insensitive multi-column search (`where.OR = [ ... { contains: search } ]`) must be supported across text fields.
