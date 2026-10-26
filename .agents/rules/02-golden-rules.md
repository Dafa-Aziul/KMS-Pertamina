# The 8 Non-Negotiable Architectural Golden Rules

Any code modification that violates these rules is considered a **CRITICAL SYSTEM DEFECT**:

### Golden Rule 1: Strict Immutability of Published Versions
* A version with status `PUBLISHED` is **PERMANENTLY LOCKED / READ-ONLY**.
* **NEVER** write an update endpoint or allow mutations on any documentation section belonging to a `PUBLISHED` version.
* All modifications to existing applications **MUST** occur through the `addVersion` cloning mechanism.

### Golden Rule 2: Multi-Tier Approval Chain Sequence
* Approval progression must follow this exact order:
  $$\text{Tier 1: PIC} \longrightarrow \text{Tier 2: TEAM\_LEADER} \longrightarrow \text{Tier 3: MANAGER} \longrightarrow \text{Tier 4: VP}$$
* An approver can only act if all preceding tiers are marked `APPROVED`.
* When the tier matching `applications.approval_tier_target` approves, the system **MUST automatically execute the Publish Transition**:
  1. Deactivate old active version: `is_active = false`.
  2. Activate this version: `status = 'PUBLISHED'`, `is_active = true`.

### Golden Rule 3: Atomic Mutation via Database Transactions (`tx`)
* Both `addVersion` (deep-cloning 10 sections) and `publishVersion` (switching active pointers) **MUST** be wrapped in `prisma.$transaction(async (tx) => { ... })`. Never execute partial writes outside transactions.

### Golden Rule 4: The 3 Mandatory Middleware Guards
Protected endpoints must pass through the pipeline in strict order:
1. `authGuard`: Validates HttpOnly cookie JWT $\rightarrow$ attaches `req.user`.
2. `requirePermission(code)`: Validates role permissions from DB or token. Super Admin (`ROLE_SUPER_ADMIN`) bypasses.
3. `requireResourceAccess('project' | 'application')`: Validates user assignment in `user_projects` or `user_applications`.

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
