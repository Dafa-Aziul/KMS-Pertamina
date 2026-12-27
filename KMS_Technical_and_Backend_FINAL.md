# Knowledge Management System (KMS)
# Technical, Database, & Backend Architecture Specification — FINAL (`KMS_Technical_and_Backend_FINAL.md`)

**Document Identifier:** Enterprise KMS — Master Technical & Backend Architecture Specification  
**Version:** 2.0.0-PROD (FINAL)  
**Status:** Approved & Locked for Implementation  
**Audience:** Backend Engineers, Software Architects, DevOps, QA Engineers, & Autonomous AI Agents  
**Language Specification:** Technical English with Bilingual Domain Terminology  

---

## 1. Definitive Tech Stack & Architecture Constraints

All backend code, configurations, and queries in this repository **MUST strictly conform** to the approved technology stack matrix below:

| Architectural Layer | Approved Technology | Prohibited Alternatives (DO NOT USE) | Rationale / Enforced Standard |
|---|---|---|---|
| **Runtime Environment** | Node.js v20+ / v24+ LTS (+ Python 3.x Sidecar for `auto_doc/`) | Deno, Bun, Go | Enterprise stability; Python FastAPI sidecar isolated for `.docx` SDD/UAT generation |
| **Language** | TypeScript (Strict Mode, mandatory `@/*` path aliases) | Plain JavaScript, untyped `any`, relative `./`/`../` imports | Compile-time safety and clean module boundaries |
| **Framework** | Express.js (`express` v4.21+) | Fastify, NestJS, Koa, Hono | Minimalist, unopinionated, high observability |
| **Database Engine** | MySQL 8.0+ / MariaDB 10.5+ | PostgreSQL, SQLite, MongoDB | User ecosystem fit (XAMPP / Laragon / Cloud RDS) |
| **Primary Key Standard** | UUID v4 (`VARCHAR(36)`) | Auto-increment `INT`/`BIGINT` | Prevents ID enumeration; enables safe distributed seeding |
| **ORM** | Prisma ORM (`@prisma/client`) | TypeORM, Drizzle, Sequelize, Raw SQL | Type-safe queries, migration tracking, transactions |
| **Authentication** | HttpOnly Secure Cookie + JWT (`HS256`) | LocalStorage token, Session Store | Defense-in-depth against XSS and token exfiltration |
| **Password Hashing** | `bcryptjs` (Pure JS) | `argon2` / `bcrypt` (C++ native) | Prevents node-gyp / MSBuild build failures on Windows |
| **Cryptography** | Node.js native `crypto` module | External crypto libraries | Deterministic SHA-256 & HMAC-SHA256 signatures |
| **File Storage** | Local Disk Storage (Entity-First: `./storage/public` & `./storage/private`) | AWS S3, GCS, Cloudinary | Local enterprise compliance, no external cloud dependencies |
| **Vector Store** | LanceDB Embedded (`@lancedb/lancedb` at `./storage/vectors`) | Qdrant Docker, pgvector, Chroma | In-process, ultra-fast (Rust/Arrow), zero Docker/external setup |
| **AI LLM & Embeddings** | Multi-Provider (`AI_PROVIDER: gemini \| openrouter \| local`; default Google `@google/genai`: `gemini-embedding-001` & `gemini-2.5-flash`) | LangChain bloat, hardcoded proprietary SDKs | Clean adapter abstraction, deterministic temperature, SSE streaming |
| **Auto-Doc Sidecar** | Python FastAPI (`auto_doc/`, via `AUTO_DOC_SERVICE_URL`) | Blocking Node.js Office rendering | Isolated async SDD/UAT `.docx` generation, SolDes parsing, & 10-section export |
| **API Documentation** | Swagger UI (`swagger-ui-express`) | Manual HTML docs, Postman collections | Standardized OpenAPI specification mounted at `/api-docs` |

---

## 2. Visual Entity Relationship Diagram (Mermaid ERD)

The KMS database consists of **26 distinct physical tables**. All enums are modeled as `String @db.VarChar(...)` in `prisma/schema.prisma`, and the documentation foreign key across all 10 sections is `application_version_id`. The Virtual Mindmap has **NO physical table**; it is a derived view aggregated dynamically from sections 4, 5, 7, and 10.

```mermaid
erDiagram
    functions ||--o{ projects : "contains"
    functions ||--o{ users : "employs"
    roles ||--o{ users : "assigned_to"
    roles ||--o{ role_permissions : "granted"
    permissions ||--o{ role_permissions : "includes"
    users ||--o{ projects : "pic_project_manager_vp"
    users ||--o{ applications : "pic_of"
    users ||--o{ user_applications : "assigned_to"
    applications ||--o{ user_applications : "manages"
    projects ||--o{ applications : "contains"
    applications ||--o{ application_versions : "versions"
    application_versions ||--o{ version_approval_logs : "audit_trail"
    users ||--o{ version_approval_logs : "approves"
    users ||--o{ notifications : "receives_or_triggers"

    application_versions ||--o| application_about : "has_one"
    application_versions ||--o| application_information : "has_one"
    application_versions ||--o{ application_links : "has_many"
    application_versions ||--o{ application_roles : "defines"
    application_versions ||--o{ application_role_attachments : "role_usecases"
    application_versions ||--o{ application_features : "provides"
    application_roles ||--o{ role_feature_access : "allowed"
    application_features ||--o{ role_feature_access : "accessed_by"
    application_features ||--o{ feature_flows : "has_flows"
    application_features ||--o{ feature_screens : "has_screens"
    application_versions ||--o{ application_architecture_layers : "layered_by"
    application_versions ||--o{ application_architecture_diagrams : "arch_diagrams"
    application_versions ||--o{ application_technology_stack : "built_with"
    application_versions ||--o{ application_development_history : "logs_history"
    application_versions ||--o{ application_team_developers : "developed_by"
    application_versions ||--o{ application_documents : "attaches"
```

---

## 3. Complete 26-Table Data Dictionary (MySQL 8.0+ Optimized)

All IDs use UUIDv4 `VARCHAR(36)`. All status/category/tier fields are `VARCHAR` columns in Prisma (`prisma/schema.prisma`) rather than native MySQL ENUM types.

### 3.1. Core Organizational & Governance Tables

#### 1. `functions` (Division Master)
| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| `id` | `VARCHAR(36)` | PRIMARY KEY | Unique UUID v4 |
| `name` | `VARCHAR(100)` | NOT NULL, UNIQUE | Function name (e.g., "IT Digital Development") |
| `description` | `TEXT` | NULL | Overview and organizational scope |
| `created_at` | `DATETIME` | NOT NULL, DEFAULT NOW | Timestamp created |
| `updated_at` | `DATETIME` | NOT NULL, DEFAULT NOW | Timestamp updated |

#### 2. `projects` (Project Initiative Master)
| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| `id` | `VARCHAR(36)` | PRIMARY KEY | Unique UUID v4 |
| `project_name` | `VARCHAR(150)` | NOT NULL | Project name |
| `function_id` | `VARCHAR(36)` | NOT NULL, FK(`functions.id`) | Owning division (`onDelete: Restrict`) |
| `pic_project_id` | `VARCHAR(36)` | NULL, FK(`users.id`) | Tier 2 PIC Project leader |
| `manager_id` | `VARCHAR(36)` | NULL, FK(`users.id`) | Tier 3 Department Manager |
| `vp_id` | `VARCHAR(36)` | NULL, FK(`users.id`) | Tier 4 Vice President |
| `description` | `TEXT` | NULL | Project objective |
| `image_url` | `VARCHAR(255)` | NULL | Cover image path (`storage/public/projects/{id}/...`) |
| `created_at` | `DATETIME` | NOT NULL, DEFAULT NOW | Timestamp created |
| `updated_at` | `DATETIME` | NOT NULL, DEFAULT NOW | Timestamp updated |

#### 3. `applications` (Application Master Entity)
| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| `id` | `VARCHAR(36)` | PRIMARY KEY | Unique UUID v4 |
| `project_id` | `VARCHAR(36)` | NOT NULL, FK(`projects.id`) | Parent project (`onDelete: Cascade`) |
| `application_name` | `VARCHAR(150)` | NOT NULL | Official application name |
| `application_type` | `VARCHAR(50)` | NOT NULL | `WEB_APPLICATION`, `MOBILE_APPLICATION`, `BACKEND_SERVICE`, `INTEGRATION_SYSTEM` |
| `pic_id` | `VARCHAR(36)` | NULL, FK(`users.id`) | Single Responsible Lead Developer / Tier 1 PIC |
| `approval_tier_target` | `VARCHAR(30)` | NOT NULL, DEFAULT 'PIC_PROJECT' | Publishing target: `PIC`, `PIC_PROJECT`, `MANAGER`, `VP` |
| `description` | `TEXT` | NULL | High-level application summary |
| `development_status` | `VARCHAR(30)` | NOT NULL, DEFAULT 'DEVELOPMENT' | `DEVELOPMENT`, `PRODUCTION`, `MAINTENANCE`, `DEPRECATED` |
| `image_url` | `VARCHAR(255)` | NULL | Relative path to uploaded application icon |
| `created_at` | `DATETIME` | NOT NULL, DEFAULT NOW | Timestamp created |
| `updated_at` | `DATETIME` | NOT NULL, DEFAULT NOW | Timestamp updated |

#### 4. `application_versions` (Version Snapshot Container)
| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| `id` | `VARCHAR(36)` | PRIMARY KEY | Unique UUID v4 |
| `application_id` | `VARCHAR(36)` | NOT NULL, FK(`applications.id`) | Parent application (`@@unique([application_id, version_number])`) |
| `version_number` | `VARCHAR(30)` | NOT NULL | Semantic version string (e.g., "1.0.0", "1.1.0") |
| `status` | `VARCHAR(30)` | NOT NULL, DEFAULT 'DRAFT' | `DRAFT`, `IN_REVIEW`, `PUBLISHED`, `REJECTED` |
| `is_active` | `BOOLEAN` | NOT NULL, DEFAULT FALSE | `true` only for the single active published version |
| `change_note` | `TEXT` | NULL | Changelog and release summary |
| `created_by` | `VARCHAR(36)` | NOT NULL, FK(`users.id`) | Creator user ID |
| `created_at` | `DATETIME` | NOT NULL, DEFAULT NOW | Timestamp created |
| `updated_at` | `DATETIME` | NOT NULL, DEFAULT NOW | Timestamp updated |

---

### 3.2. RBAC & Resource Assignment Tables

#### 5. `roles` (System Role Definitions)
| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| `id` | `VARCHAR(36)` | PRIMARY KEY | Unique UUID v4 |
| `role_name` | `VARCHAR(100)` | NOT NULL | Role display name |
| `role_code` | `VARCHAR(50)` | NOT NULL, UNIQUE | e.g., `ROLE_SUPER_ADMIN`, `ROLE_VP`, `ROLE_MANAGER`, `ROLE_PIC_PROJECT`, `ROLE_DEVELOPER` |
| `description` | `TEXT` | NULL | Role scope explanation |
| `is_system` | `BOOLEAN` | NOT NULL, DEFAULT FALSE | Protects built-in roles from deletion |
| `created_at` | `DATETIME` | NOT NULL, DEFAULT NOW | Timestamp created |
| `updated_at` | `DATETIME` | NOT NULL, DEFAULT NOW | Timestamp updated |

#### 6. `permissions` (Granular Master Permissions — 39 Active)
| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| `id` | `VARCHAR(36)` | PRIMARY KEY | Unique UUID v4 |
| `permission_code` | `VARCHAR(100)` | NOT NULL, UNIQUE | Code: e.g. `FUNCTION_CREATE`, `VERSION_SUBMIT` |
| `permission_name` | `VARCHAR(150)` | NOT NULL | Human-readable name |
| `module` | `VARCHAR(50)` | NOT NULL | `FUNCTION`, `PROJECT`, `APPLICATION`, `VERSION`, `APPROVAL`, `DOCS`, `RBAC` |
| `type` | `VARCHAR(30)` | NOT NULL | `READ`, `WRITE`, `ACTION` |
| `description` | `TEXT` | NULL | Permission intent |

#### 7. `role_permissions` (Pivot: Role to Permission)
| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| `id` | `VARCHAR(36)` | PRIMARY KEY | Unique UUID v4 |
| `role_id` | `VARCHAR(36)` | NOT NULL, FK(`roles.id`) | Target role (`@@unique([role_id, permission_id])`) |
| `permission_id` | `VARCHAR(36)` | NOT NULL, FK(`permissions.id`) | Granted permission |

#### 8. `users` (User Accounts)
| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| `id` | `VARCHAR(36)` | PRIMARY KEY | Unique UUID v4 |
| `function_id` | `VARCHAR(36)` | NOT NULL, FK(`functions.id`) | Home division |
| `role_id` | `VARCHAR(36)` | NOT NULL, FK(`roles.id`) | Assigned RBAC role |
| `name` | `VARCHAR(150)` | NOT NULL | User's full name |
| `email` | `VARCHAR(150)` | NOT NULL, UNIQUE | Corporate email address |
| `password` | `VARCHAR(255)` | NOT NULL | Pure JS `bcryptjs` hash |
| `job_title` | `VARCHAR(100)` | NULL | Organizational title |
| `status` | `VARCHAR(20)` | NOT NULL, DEFAULT 'ACTIVE' | `ACTIVE` / `INACTIVE` (checked at 0 ms via `PermissionCache.isUserInactive`) |
| `completed_tours` | `JSON` | NULL | DB-backed Interactive Product Tour completion state |
| `created_at` | `DATETIME` | NOT NULL, DEFAULT NOW | Timestamp created |
| `updated_at` | `DATETIME` | NOT NULL, DEFAULT NOW | Timestamp updated |

#### 9. `user_applications` (Pivot: Application Resource Scope)
| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| `id` | `VARCHAR(36)` | PRIMARY KEY | Unique UUID v4 |
| `user_id` | `VARCHAR(36)` | NOT NULL, FK(`users.id`) | Assigned user (`@@unique([user_id, application_id])`) |
| `application_id` | `VARCHAR(36)` | NOT NULL, FK(`applications.id`) | Assigned application |
| `assigned_at` | `DATETIME` | NOT NULL, DEFAULT NOW | Timestamp assigned |

---

### 3.3. Approval Engine & Cryptographic Audit Table

#### 10. `version_approval_logs` (Sequential Approvals & Audit Trail)
| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| `id` | `VARCHAR(36)` | PRIMARY KEY | Unique UUID v4 |
| `application_version_id` | `VARCHAR(36)` | NOT NULL, FK(`application_versions.id`) | Target version |
| `tier_level` | `VARCHAR(30)` | NOT NULL | `PIC`, `PIC_PROJECT`, `MANAGER`, `VP` |
| `approver_id` | `VARCHAR(36)` | NOT NULL, FK(`users.id`) | User performing action |
| `action` | `VARCHAR(30)` | NOT NULL | `APPROVED`, `REJECTED` |
| `approval_code` | `VARCHAR(50)` | NOT NULL, UNIQUE | Generated audit code: `APR-YYYYMMDD-HEX8` |
| `content_hash` | `VARCHAR(64)` | NOT NULL | SHA-256 hash of canonical snapshot |
| `signature_hash` | `VARCHAR(128)` | NOT NULL | HMAC-SHA256 signature using `APP_CRYPTO_SECRET` |
| `ip_address` | `VARCHAR(45)` | NOT NULL | Client IP address for non-repudiation |
| `user_agent` | `TEXT` | NOT NULL | Client user agent string |
| `comments` | `TEXT` | NULL | Approver comments or rejection reasons |
| `action_at` | `DATETIME` | NOT NULL, DEFAULT NOW | Timestamp signed |

---

### 3.4. The 10 Documentation Section Tables (15 Physical Tables, Scoped to `application_version_id`)

#### 11. `application_about` (Section 1)
| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| `id` | `VARCHAR(36)` | PRIMARY KEY | Unique UUID v4 |
| `application_version_id` | `VARCHAR(36)` | NOT NULL, UNIQUE, FK | Scoped version |
| `overview` | `TEXT` | NOT NULL | Executive overview |
| `objective` | `TEXT` | NOT NULL | System objective |
| `target_user` | `TEXT` | NOT NULL | Intended user groups |
| `created_at` / `updated_at` | `DATETIME` | NOT NULL | Audit timestamps |

#### 12. `application_information` (Section 2 — Incl. 18 PREMCO Fields)
| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| `id` | `VARCHAR(36)` | PRIMARY KEY | Unique UUID v4 |
| `application_version_id` | `VARCHAR(36)` | NOT NULL, UNIQUE, FK | Scoped version |
| `status` | `VARCHAR(50)` | NULL | Operational status |
| `first_developed` / `last_updated` | `DATE` | NULL | Lifecycle dates |
| `total_users` | `VARCHAR(50)` | NULL | Estimated user count |
| `developer` | `VARCHAR(150)` | NULL | Developer / vendor name |
| `solution_design_no`, `rfc_number`, `work_order_number`, `document_classification`, `dev_system_type`, `business_relationship_no`, `business_it_solution_no`, `value_chain`, `application_landscape` | `VARCHAR` | NULL | PREMCO Document Identity & Codification fields |
| `business_requestor`, `business_user`, `value_rp`, `coverage_area` | `VARCHAR` | NULL | PREMCO Demographics fields |
| `access_internal`, `access_internal_remark`, `access_published_internet`, `access_published_internet_remark`, `security_penetration_test`, `security_secure_coding`, `security_reverse_proxy` | `VARCHAR` / `TEXT` | NULL | PREMCO How to Access & Application Security Checklist fields |
| `created_at` / `updated_at` | `DATETIME` | NOT NULL | Audit timestamps |

#### 13. `application_links` (Section 3)
| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| `id` | `VARCHAR(36)` | PRIMARY KEY | Unique UUID v4 |
| `application_version_id` | `VARCHAR(36)` | NOT NULL, FK | Scoped version |
| `link_type` | `VARCHAR(50)` | NOT NULL | Link category |
| `label` | `VARCHAR(100)` | NOT NULL | Link label (e.g., "Figma Design") |
| `url` | `VARCHAR(255)` | NOT NULL | Target destination URL |
| `created_at` / `updated_at` | `DATETIME` | NOT NULL | Audit timestamps |

#### 14. `application_roles` (Section 4 — Mindmap Branch: Users)
| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| `id` | `VARCHAR(36)` | PRIMARY KEY | Unique UUID v4 |
| `application_version_id` | `VARCHAR(36)` | NOT NULL, FK | Scoped version |
| `role_name` | `VARCHAR(100)` | NOT NULL | Functional actor name |
| `access_level` | `VARCHAR(100)` | NULL | Actor access level |
| `description` | `TEXT` | NULL | Responsibilities and capabilities |
| `created_at` / `updated_at` | `DATETIME` | NOT NULL | Audit timestamps |

#### 15. `application_role_attachments` (Section 4 — Role Use Case Attachments)
| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| `id` | `VARCHAR(36)` | PRIMARY KEY | Unique UUID v4 |
| `application_version_id` | `VARCHAR(36)` | NOT NULL, FK | Scoped version |
| `title` | `VARCHAR(150)` | NOT NULL | Attachment title |
| `file_name` | `VARCHAR(255)` | NOT NULL | Stored/original filename |
| `file_url` | `VARCHAR(255)` | NOT NULL | Public/served file path |
| `mime_type` | `VARCHAR(100)` | NOT NULL | MIME content type |
| `file_size` | `BIGINT` | NOT NULL | Size in bytes |
| `file_hash` | `VARCHAR(64)` | NOT NULL | SHA-256 checksum |
| `created_at` | `DATETIME` | NOT NULL, DEFAULT NOW | Timestamp created |

#### 16. `application_features` (Section 5 — Mindmap Branch: Features)
| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| `id` | `VARCHAR(36)` | PRIMARY KEY | Unique UUID v4 |
| `application_version_id` | `VARCHAR(36)` | NOT NULL, FK | Scoped version |
| `feature_name` | `VARCHAR(150)` | NOT NULL | Feature title |
| `description` | `TEXT` | NOT NULL | Functional behavior and specs |
| `build_date` / `last_updated` | `DATE` | NULL | Feature build/update dates |

#### 17. `role_feature_access` (Sub-Section 5.1 — Access Matrix)
| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| `id` | `VARCHAR(36)` | PRIMARY KEY | Unique UUID v4 |
| `role_id` | `VARCHAR(36)` | NOT NULL, FK(`application_roles.id`) | Functional role (`@@unique([role_id, feature_id])`) |
| `feature_id` | `VARCHAR(36)` | NOT NULL, FK(`application_features.id`) | Feature accessible |
| `created_at` | `DATETIME` | NOT NULL, DEFAULT NOW | Timestamp created |

#### 18. `feature_flows` (Sub-Section 5.2 — Business Flows)
| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| `id` | `VARCHAR(36)` | PRIMARY KEY | Unique UUID v4 |
| `feature_id` | `VARCHAR(36)` | NOT NULL, FK(`application_features.id`) | Target feature |
| `flow_name` | `VARCHAR(150)` | NOT NULL | Flow title |
| `flow_type` | `VARCHAR(50)` | NOT NULL | Flow diagram category |
| `source_url` | `VARCHAR(255)` | NULL | Optional external source URL |
| `preview_url` | `VARCHAR(255)` | NOT NULL | Stored flow preview image URL |
| `description` | `TEXT` | NULL | Flow notes |
| `created_at` / `updated_at` | `DATETIME` | NOT NULL | Audit timestamps |

#### 19. `feature_screens` (Sub-Section 5.3 — Screen Mockups)
| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| `id` | `VARCHAR(36)` | PRIMARY KEY | Unique UUID v4 |
| `feature_id` | `VARCHAR(36)` | NOT NULL, FK(`application_features.id`) | Target feature |
| `screen_name` | `VARCHAR(150)` | NOT NULL | Screen identifier |
| `description` | `TEXT` | NULL | Screen layout notes |
| `image_url` | `VARCHAR(255)` | NOT NULL | Path to uploaded screen image |
| `created_at` / `updated_at` | `DATETIME` | NOT NULL | Audit timestamps |

#### 20. `application_architecture_layers` (Section 6)
| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| `id` | `VARCHAR(36)` | PRIMARY KEY | Unique UUID v4 |
| `application_version_id` | `VARCHAR(36)` | NOT NULL, FK | Scoped version |
| `layer_order` | `INT` | NOT NULL | Architectural tier order |
| `layer_name` | `VARCHAR(100)` | NOT NULL | Layer name (e.g., Presentation, Data Layer) |
| `layer_type` | `VARCHAR(50)` | NOT NULL | Layer classification |
| `description` | `TEXT` | NULL | Layer responsibilities |

#### 21. `application_architecture_diagrams` (Section 6 — Diagram / ERD Gallery)
| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| `id` | `VARCHAR(36)` | PRIMARY KEY | Unique UUID v4 |
| `application_version_id` | `VARCHAR(36)` | NOT NULL, FK | Scoped version |
| `diagram_type` | `VARCHAR(50)` | NOT NULL, DEFAULT 'SYSTEM_ARCHITECTURE' | e.g., `SYSTEM_ARCHITECTURE`, `ERD` |
| `title` | `VARCHAR(150)` | NOT NULL | Diagram title |
| `file_name` | `VARCHAR(255)` | NOT NULL | Original/stored filename |
| `file_url` | `VARCHAR(255)` | NOT NULL | Served diagram image URL |
| `mime_type` | `VARCHAR(100)` | NOT NULL | MIME content type |
| `file_size` | `BIGINT` | NOT NULL | Size in bytes |
| `file_hash` | `VARCHAR(64)` | NOT NULL | SHA-256 checksum |
| `created_at` | `DATETIME` | NOT NULL, DEFAULT NOW | Timestamp created |

#### 22. `application_technology_stack` (Section 7 — Mindmap Branch: Technology)
| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| `id` | `VARCHAR(36)` | PRIMARY KEY | Unique UUID v4 |
| `application_version_id` | `VARCHAR(36)` | NOT NULL, FK | Scoped version |
| `category` | `VARCHAR(100)` | NOT NULL | Technology category (e.g., Language, Framework, Database) |
| `technology_name` | `VARCHAR(100)` | NOT NULL | Technology name |
| `value` | `TEXT` | NULL | Version string, notes, or role |

#### 23. `application_development_history` (Section 8)
| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| `id` | `VARCHAR(36)` | PRIMARY KEY | Unique UUID v4 |
| `application_version_id` | `VARCHAR(36)` | NOT NULL, FK | Scoped version |
| `history_date` | `DATE` | NOT NULL | Event date |
| `title` | `VARCHAR(150)` | NOT NULL | Event title |
| `description` | `TEXT` | NOT NULL | Technical details |

#### 24. `application_team_developers` (Section 9)
| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| `id` | `VARCHAR(36)` | PRIMARY KEY | Unique UUID v4 |
| `application_version_id` | `VARCHAR(36)` | NOT NULL, FK | Scoped version |
| `role` | `VARCHAR(100)` | NOT NULL | Technical role (Tech Lead, BE, FE, QA) |
| `name` | `VARCHAR(150)` | NOT NULL | Developer full name |
| `contact` | `VARCHAR(150)` | NULL | Email or contact info |

#### 25. `application_documents` (Section 10 — Mindmap Branch: Documents)
| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| `id` | `VARCHAR(36)` | PRIMARY KEY | Unique UUID v4 |
| `application_version_id` | `VARCHAR(36)` | NOT NULL, FK | Scoped version |
| `document_name` | `VARCHAR(150)` | NOT NULL | Display document name |
| `category` | `VARCHAR(100)` | NOT NULL | e.g., `BRD`, `FSD`, `SDD`, `UAT`, `SOP` |
| `version_number` | `VARCHAR(30)` | NOT NULL | Document version string |
| `summary` | `TEXT` | NULL | Document summary |
| `total_pages` | `INT` | NULL | Optional page count |
| `file_name` | `VARCHAR(255)` | NOT NULL | Stored filename |
| `file_path` | `VARCHAR(255)` | NOT NULL | Physical disk storage path |
| `file_hash` | `VARCHAR(64)` | NOT NULL | SHA-256 file stream checksum |
| `file_extension` | `VARCHAR(20)` | NOT NULL | File extension |
| `file_size` | `BIGINT` | NOT NULL | Physical file size in bytes |
| `last_updated` | `DATETIME` | NOT NULL, DEFAULT NOW | Last updated timestamp |

---

### 3.5. Real-Time Notification Table (DB + SSE)

#### 26. `notifications` (Hybrid Notification Persistence)
| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| `id` | `VARCHAR(36)` | PRIMARY KEY | Unique UUID v4 |
| `user_id` | `VARCHAR(36)` | NOT NULL, FK(`users.id`) | Recipient user (`UserNotifications`) |
| `actor_id` | `VARCHAR(36)` | NULL, FK(`users.id`) | Triggering actor (`NotificationActor`) |
| `type` | `VARCHAR(50)` | NOT NULL | One of 12 `NOTIFICATION_TYPES` |
| `title` | `VARCHAR(200)` | NOT NULL | Notification headline |
| `message` | `TEXT` | NOT NULL | Notification body |
| `reference_type` | `VARCHAR(50)` | NULL | `VERSION`, `APPLICATION`, or `PROJECT` |
| `reference_id` | `VARCHAR(36)` | NULL | Primary reference UUID |
| `project_id` / `application_id` / `version_id` | `VARCHAR(36)` | NULL | Deep-link routing UUIDs |
| `is_read` | `BOOLEAN` | NOT NULL, DEFAULT FALSE | Read flag |
| `read_at` / `deleted_at` | `DATETIME` | NULL | Read & Soft Delete timestamps |
| `created_at` | `DATETIME` | NOT NULL, DEFAULT NOW | Timestamp created |

---

## 4. Prisma Schema Reference (`prisma/schema.prisma`)

The authoritative Prisma schema configured for MySQL is located at `prisma/schema.prisma`:

```prisma
datasource db {
  provider = "mysql"
  url      = env("DATABASE_URL")
}

generator client {
  provider = "prisma-client-js"
}

enum VersionStatus {
  DRAFT
  IN_REVIEW
  PUBLISHED
  REJECTED
}

enum ApprovalTier {
  PIC
  PIC_PROJECT
  MANAGER
  VP
}

enum ApprovalAction {
  APPROVED
  REJECTED
}

enum ApplicationType {
  WEB_APPLICATION
  MOBILE_APPLICATION
  BACKEND_SERVICE
  INTEGRATION_SYSTEM
}

enum DevelopmentStatus {
  DEVELOPMENT
  PRODUCTION
  MAINTENANCE
  DEPRECATED
}

enum TechCategory {
  LANGUAGE
  FRAMEWORK
  DATABASE
  CACHE
  DEVOPS
  SECURITY
}

enum DocumentType {
  BRD
  FSD
  SOP
  USER_MANUAL
  ARCHITECTURE_DIAGRAM
}

enum HistoryCategory {
  FEATURE_RELEASE
  BUGFIX
  INFRASTRUCTURE_MIGRATION
  SECURITY_PATCH
}

enum LinkType {
  FIGMA
  SWAGGER
  POSTMAN
  CI_CD
  PRODUCTION
  DOCUMENTATION
}

enum ComplexityLevel {
  LOW
  MEDIUM
  HIGH
}

enum Environment {
  DEV
  STAGING
  PROD
}

enum ProjectStatus {
  ACTIVE
  ON_HOLD
  ARCHIVED
}

model functions {
  id          String     @id @default(uuid()) @db.VarChar(36)
  name        String     @db.VarChar(150)
  code        String     @unique @db.VarChar(50)
  description String?    @db.Text
  created_at  DateTime   @default(now())
  updated_at  DateTime   @updated_at
  projects    projects[]
  users       users[]
}

model projects {
  id            String          @id @default(uuid()) @db.VarChar(36)
  function_id   String          @db.VarChar(36)
  name          String          @db.VarChar(200)
  code          String          @unique @db.VarChar(50)
  description   String?         @db.Text
  status        ProjectStatus   @default(ACTIVE)
  created_at    DateTime        @default(now())
  updated_at    DateTime        @updated_at
  function      functions       @relation(fields: [function_id], references: [id])
  applications  applications[]
}

model applications {
  id                   String              @id @default(uuid()) @db.VarChar(36)
  project_id           String              @db.VarChar(36)
  name                 String              @db.VarChar(200)
  app_code             String              @unique @db.VarChar(50)
  description          String?             @db.Text
  application_type     ApplicationType
  development_status   DevelopmentStatus
  approval_tier_target ApprovalTier        @default(MANAGER)
  created_at           DateTime            @default(now())
  updated_at           DateTime            @updated_at
  project              projects            @relation(fields: [project_id], references: [id])
  versions             application_versions[]
  user_applications    user_applications[]
}

model application_versions {
  id                    String                            @id @default(uuid()) @db.VarChar(36)
  application_id        String                            @db.VarChar(36)
  version_number        String                            @db.VarChar(20)
  change_note           String?                           @db.Text
  status                String                            @default("DRAFT") @db.VarChar(20)
  is_active             Boolean                           @default(false)
  created_by            String                            @db.VarChar(36)
  created_at            DateTime                          @default(now())
  updated_at            DateTime                          @updated_at
  application           applications                      @relation(fields: [application_id], references: [id])
  creator               users                             @relation("VersionCreator", fields: [created_by], references: [id])
  approval_logs         version_approval_logs[]
  about                 application_about?
  information           application_information?
  links                 application_links[]
  roles                 application_roles[]
  features              application_features[]
  architecture_layers   application_architecture_layers[]
  technology_stack      application_technology_stack[]
  development_history   application_development_history[]
  team_developers       application_team_developers[]
  documents             application_documents[]

  @@unique([application_id, version_number])
}

model roles {
  id               String             @id @default(uuid()) @db.VarChar(36)
  name             String             @db.VarChar(100)
  role_code        String             @unique @db.VarChar(50)
  description      String?            @db.Text
  created_at       DateTime           @default(now())
  updated_at       DateTime           @updated_at
  users            users[]
  role_permissions role_permissions[]
}

model permissions {
  id               String             @id @default(uuid()) @db.VarChar(36)
  name             String             @db.VarChar(100)
  permission_code  String             @unique @db.VarChar(100)
  module_group     String             @db.VarChar(50)
  description      String?            @db.Text
  created_at       DateTime           @default(now())
  role_permissions role_permissions[]
}

model role_permissions {
  id            String      @id @default(uuid()) @db.VarChar(36)
  role_id       String      @db.VarChar(36)
  permission_id String      @db.VarChar(36)
  created_at    DateTime    @default(now())
  role          roles       @relation(fields: [role_id], references: [id])
  permission    permissions @relation(fields: [permission_id], references: [id])

  @@unique([role_id, permission_id])
}

model users {
  id                    String                  @id @default(uuid()) @db.VarChar(36)
  function_id           String                  @db.VarChar(36)
  role_id               String                  @db.VarChar(36)
  full_name             String                  @db.VarChar(150)
  email                 String                  @unique @db.VarChar(150)
  password_hash         String                  @db.VarChar(255)
  is_active             Boolean                 @default(true)
  created_at            DateTime                @default(now())
  updated_at            DateTime                @updated_at
  function              functions               @relation(fields: [function_id], references: [id])
  role                  roles                   @relation(fields: [role_id], references: [id])
  user_applications     user_applications[]
  created_versions      application_versions[]  @relation("VersionCreator")
  approval_logs         version_approval_logs[]
  team_developer_profiles application_team_developers[]
}

model user_applications {
  id             String       @id @default(uuid()) @db.VarChar(36)
  user_id        String       @db.VarChar(36)
  application_id String       @db.VarChar(36)
  created_at     DateTime     @default(now())
  user           users        @relation(fields: [user_id], references: [id])
  application    applications @relation(fields: [application_id], references: [id])

  @@unique([user_id, application_id])
}

model version_approval_logs {
  id             String               @id @default(uuid()) @db.VarChar(36)
  version_id     String               @db.VarChar(36)
  approver_id    String               @db.VarChar(36)
  approval_tier  ApprovalTier
  action         ApprovalAction
  approval_code  String               @unique @db.VarChar(100)
  content_hash   String               @db.VarChar(64)
  signature_hash String               @db.VarChar(128)
  notes          String?              @db.Text
  ip_address     String               @db.VarChar(45)
  user_agent     String               @db.Text
  created_at     DateTime             @default(now())
  version        application_versions @relation(fields: [version_id], references: [id])
  approver       users                @relation(fields: [approver_id], references: [id])
}

model application_about {
  id             String               @id @default(uuid()) @db.VarChar(36)
  version_id     String               @unique @db.VarChar(36)
  summary        String               @db.Text
  business_value String?              @db.Text
  scope_included String?              @db.Text
  scope_excluded String?              @db.Text
  created_at     DateTime             @default(now())
  updated_at     DateTime             @updated_at
  version        application_versions @relation(fields: [version_id], references: [id])
}

model application_information {
  id            String               @id @default(uuid()) @db.VarChar(36)
  version_id    String               @unique @db.VarChar(36)
  repo_url      String?              @db.VarChar(255)
  host_type     String?              @db.VarChar(100)
  server_ip     String?              @db.VarChar(100)
  database_type String?              @db.VarChar(100)
  database_host String?              @db.VarChar(100)
  database_name String?              @db.VarChar(100)
  app_port      Int?
  environment   Environment          @default(DEV)
  created_at    DateTime             @default(now())
  updated_at    DateTime             @updated_at
  version       application_versions @relation(fields: [version_id], references: [id])
}

model application_links {
  id         String               @id @default(uuid()) @db.VarChar(36)
  version_id String               @db.VarChar(36)
  title      String               @db.VarChar(150)
  url        String               @db.VarChar(500)
  link_type  LinkType
  created_at DateTime             @default(now())
  version    application_versions @relation(fields: [version_id], references: [id])
}

model application_roles {
  id                  String               @id @default(uuid()) @db.VarChar(36)
  version_id          String               @db.VarChar(36)
  role_name           String               @db.VarChar(100)
  description         String?              @db.Text
  created_at          DateTime             @default(now())
  version             application_versions @relation(fields: [version_id], references: [id])
  role_feature_access role_feature_access[]
}

model application_features {
  id                  String                @id @default(uuid()) @db.VarChar(36)
  version_id          String                @db.VarChar(36)
  parent_id           String?               @db.VarChar(36)
  feature_name        String                @db.VarChar(150)
  description         String?               @db.Text
  complexity          ComplexityLevel       @default(MEDIUM)
  created_at          DateTime              @default(now())
  version             application_versions  @relation(fields: [version_id], references: [id])
  parent              application_features? @relation("FeatureHierarchy", fields: [parent_id], references: [id])
  sub_features        application_features[]@relation("FeatureHierarchy")
  role_feature_access role_feature_access[]
  flows               feature_flows[]
  screens             feature_screens[]
}

model role_feature_access {
  id         String               @id @default(uuid()) @db.VarChar(36)
  role_id    String               @db.VarChar(36)
  feature_id String               @db.VarChar(36)
  can_access Boolean              @default(true)
  created_at DateTime             @default(now())
  role       application_roles    @relation(fields: [role_id], references: [id])
  feature    application_features @relation(fields: [feature_id], references: [id])

  @@unique([role_id, feature_id])
}

model feature_flows {
  id          String               @id @default(uuid()) @db.VarChar(36)
  feature_id  String               @db.VarChar(36)
  step_order  Int
  title       String               @db.VarChar(150)
  description String               @db.Text
  created_at  DateTime             @default(now())
  feature     application_features @relation(fields: [feature_id], references: [id])
}

model feature_screens {
  id          String               @id @default(uuid()) @db.VarChar(36)
  feature_id  String               @db.VarChar(36)
  screen_name String               @db.VarChar(150)
  screen_url  String               @db.VarChar(500)
  description String?              @db.Text
  created_at  DateTime             @default(now())
  feature     application_features @relation(fields: [feature_id], references: [id])
}

model application_architecture_layers {
  id              String               @id @default(uuid()) @db.VarChar(36)
  version_id      String               @db.VarChar(36)
  layer_order     Int
  layer_name      String               @db.VarChar(100)
  description     String?              @db.Text
  technology_used String?              @db.VarChar(200)
  created_at      DateTime             @default(now())
  version         application_versions @relation(fields: [version_id], references: [id])
}

model application_technology_stack {
  id             String               @id @default(uuid()) @db.VarChar(36)
  version_id     String               @db.VarChar(36)
  tech_category  TechCategory
  tech_name      String               @db.VarChar(100)
  version_string String?              @db.VarChar(50)
  purpose        String?              @db.Text
  created_at     DateTime             @default(now())
  version        application_versions @relation(fields: [version_id], references: [id])
}

model application_development_history {
  id          String               @id @default(uuid()) @db.VarChar(36)
  version_id  String               @db.VarChar(36)
  event_date  DateTime
  title       String               @db.VarChar(200)
  description String               @db.Text
  category    HistoryCategory
  created_at  DateTime             @default(now())
  version     application_versions @relation(fields: [version_id], references: [id])
}

model application_team_developers {
  id         String               @id @default(uuid()) @db.VarChar(36)
  version_id String               @db.VarChar(36)
  user_id    String?              @db.VarChar(36)
  full_name  String               @db.VarChar(150)
  role_title String               @db.VarChar(100)
  email      String?              @db.VarChar(150)
  created_at DateTime             @default(now())
  version    application_versions @relation(fields: [version_id], references: [id])
  user       users?               @relation(fields: [user_id], references: [id])
}

model application_documents {
  id              String               @id @default(uuid()) @db.VarChar(36)
  version_id      String               @db.VarChar(36)
  document_type   DocumentType
  file_name       String               @db.VarChar(255)
  file_path       String               @db.VarChar(500)
  file_size_bytes BigInt
  mime_type       String               @db.VarChar(100)
  file_hash       String               @db.VarChar(64)
  created_at      DateTime             @default(now())
  version         application_versions @relation(fields: [version_id], references: [id])
}
```

---

## 5. Backend Layered Architecture & Code Structure

The repository maintains strict separation of concerns across 6 layers:

```
d:\Magang\KMS\
├── prisma/
│   ├── schema.prisma                  # Authoritative 24-table Prisma schema
│   └── seed.ts                        # Minimal seed: Super Admin & Master Permissions
├── storage/
│   ├── public/                        # Public media: projects/{id}/images, apps/{id}/icon, .../screens, .../flows
│   └── private/                       # Protected documents: apps/{id}/versions/{versionId}/documents
├── src/
│   ├── config/
│   │   ├── database.ts                # PrismaClient singleton
│   │   └── env.ts                     # Environment validation
│   ├── constants/
│   │   ├── permissions.ts             # Master permission code constants
│   │   └── status.ts                  # Enums: VersionStatus, ApprovalTier, ApplicationType
│   ├── controllers/                   # HTTP Parsing & Envelope Responses (Zero Business Logic)
│   │   ├── auth.controller.ts
│   │   ├── function.controller.ts
│   │   ├── project.controller.ts
│   │   ├── application.controller.ts
│   │   ├── version.controller.ts
│   │   ├── approval.controller.ts
│   │   ├── document.controller.ts
│   │   ├── search.controller.ts       # Global Omnibox Search Controller
│   │   ├── user.controller.ts         # User Management Controller
│   │   └── role.controller.ts         # Role & Dynamic Permission Controller
│   ├── middlewares/                   # Gatekeepers & Security Guards
│   │   ├── auth.middleware.ts         # JWT HttpOnly Cookie extractor
│   │   ├── permission.middleware.ts   # Action Guard: requirePermission(...) with In-Memory Cache
│   │   ├── resource.middleware.ts     # Scope Guard: requireResourceAccess(...)
│   │   ├── upload.middleware.ts       # Multer configuration & file filter
│   │   └── error.middleware.ts        # Global error boundary & uncaught exception handler
│   ├── services/                      # Business Logic & Prisma Transactions (All Mutations)
│   │   ├── auth.service.ts
│   │   ├── function.service.ts
│   │   ├── project.service.ts
│   │   ├── application.service.ts
│   │   ├── version.service.ts         # Add Version deep-clone transaction
│   │   ├── approval.service.ts        # Sequential approval engine & auto-publish
│   │   ├── crypto.service.ts          # Canonical JSON SHA-256 & HMAC-SHA256 signature
│   │   ├── mindmap.service.ts         # Derived 4-branch aggregation service
│   │   ├── search.service.ts          # Global unified multi-entity search service
│   │   ├── user.service.ts            # User Management CRUD service
│   │   └── role.service.ts            # Role Management & dynamic permission assignment
│   ├── utils/
│   │   ├── api-response.ts            # Envelope response helper (success & error)
│   │   ├── pagination.ts              # Standard pagination & query parameter helper
│   │   ├── permission-cache.ts        # In-Memory PermissionCache singleton (0 ms latency)
│   │   └── file-hash.ts               # File stream SHA-256 checksum calculator
│   ├── routes/
│   │   ├── index.ts                   # Router aggregator mounted at /api/v1
│   │   ├── auth.routes.ts
│   │   ├── function.routes.ts
│   │   ├── project.routes.ts
│   │   ├── application.routes.ts
│   │   ├── version.routes.ts
│   │   ├── approval.routes.ts
│   │   ├── search.routes.ts           # Global search router
│   │   ├── user.routes.ts             # User Management routes
│   │   └── role.routes.ts             # Role & Permission routes
│   ├── app.ts                         # Express app configuration & middleware pipeline
│   └── server.ts                      # Server bootstrap & port listener
├── package.json
└── tsconfig.json
```

---

## 6. Standard API Envelopes, Pagination, & Query Patterns

### 6.1. Standard API Response Helper (`src/utils/api-response.ts`)
All controllers **MUST** format responses using `ApiResponse`:

```typescript
import { Response } from 'express';

export class ApiResponse {
  static success<T>(res: Response, message: string, data: T, statusCode = 200, meta?: any) {
    return res.status(statusCode).json({
      success: true,
      message,
      data,
      ...(meta && { meta })
    });
  }

  static error(res: Response, message: string, errorConstant: string, statusCode = 400, details?: any) {
    return res.status(statusCode).json({
      success: false,
      message,
      error: errorConstant,
      ...(details && { details })
    });
  }
}
```

### 6.2. Standard Pagination & Query Helper (`src/utils/pagination.ts`)
Provides type-safe parsing of query strings, enforces pagination bounds (Default `limit: 10`, Max `limit: 100`), and computes metadata:

```typescript
export interface PaginationParams {
  page: number;
  limit: number;
  skip: number;
  take: number;
  sortBy: string;
  sortOrder: 'asc' | 'desc';
  search?: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total_items: number;
  total_pages: number;
  has_next: boolean;
  has_prev: boolean;
}

export interface PaginatedResult<T> {
  items: T[];
  meta: PaginationMeta;
}

export function parsePaginationParams(query: any, defaultSortBy = 'created_at'): PaginationParams {
  const page = Math.max(1, parseInt(query.page as string, 10) || 1);
  const rawLimit = parseInt(query.limit as string, 10) || 10;
  // Enforce boundary: Minimum 1, Maximum 100 items per page
  const limit = Math.min(100, Math.max(1, rawLimit));
  
  const skip = (page - 1) * limit;
  const take = limit;
  const sortBy = (query.sortBy as string) || defaultSortBy;
  const sortOrder = (query.sortOrder as string)?.toLowerCase() === 'asc' ? 'asc' : 'desc';
  const search = typeof query.search === 'string' && query.search.trim().length > 0 
    ? query.search.trim() 
    : undefined;

  return { page, limit, skip, take, sortBy, sortOrder, search };
}

export function buildPaginationMeta(totalItems: number, page: number, limit: number): PaginationMeta {
  const total_pages = Math.ceil(totalItems / limit) || 1;
  return {
    page,
    limit,
    total_items: totalItems,
    total_pages,
    has_next: page < total_pages,
    has_prev: page > 1
  };
}
```

### 6.3. Standard Database Query & Search Filtering Pattern (Prisma ORM)
All list queries in `services/` must follow this standardized pattern:
1. Parse query params via `parsePaginationParams(query)`.
2. Construct dynamic `where` clause with multi-field `OR` for search and exact match for filters.
3. Execute `findMany` and `count` concurrently using `Promise.all` to minimize database roundtrips.
4. Return items along with `buildPaginationMeta(total, page, limit)`.

```typescript
// Example: Standard Service Method Pattern
export async function getApplicationsPaginated(params: PaginationParams, filters?: { projectId?: string; status?: string }) {
  const where: any = {};

  // Exact-match filters
  if (filters?.projectId) where.project_id = filters.projectId;
  if (filters?.status) where.development_status = filters.status;

  // Multi-column search filter (MySQL case-insensitive)
  if (params.search) {
    where.OR = [
      { application_name: { contains: params.search } },
      { description: { contains: params.search } }
    ];
  }

  // Concurrent Execution (findMany + count)
  const [items, total] = await Promise.all([
    prisma.applications.findMany({
      where,
      skip: params.skip,
      take: params.take,
      orderBy: { [params.sortBy]: params.sortOrder },
      include: {
        project: { select: { id: true, project_name: true } },
        versions: {
          where: { is_active: true },
          select: { id: true, version_number: true, status: true }
        }
      }
    }),
    prisma.applications.count({ where })
  ]);

  return {
    items,
    meta: buildPaginationMeta(total, params.page, params.limit)
  };
}
```

---

## 7. The 3 Mandatory Middleware Guards

Every protected API endpoint in KMS must pass through the pipeline in strict order:

```mermaid
flowchart LR
    REQ[HTTP Request] --> G1[Guard 1: authGuard]
    G1 -->|Valid JWT Cookie| G2["Guard 2: requirePermission(CODE)"]
    G2 -->|Role Has Permission / SuperAdmin| G3["Guard 3: requireResourceAccess(Scope)"]
    G3 -->|User Assigned to Project/App| CTL[Controller -> Service]
```

### 7.1. Guard 1: Authentication Guard (`backend/src/middlewares/auth.middleware.ts`)
Validates the HttpOnly cookie (`AUTH_COOKIE_NAME`) with `HS256`, checks `PermissionCache.isUserInactive` (`403 ACCOUNT_DEACTIVATED`) and `PermissionCache.isTokenStale` (`401 SESSION_INVALIDATED`), and attaches `req.user`.

```typescript
import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '@/config/env';
import { ApiResponse } from '@/utils/api-response';
import { AUTH_COOKIE_NAME, getAuthClearCookieOptions } from '@/utils/auth-cookie';
import { PermissionCache } from '@/utils/permission-cache';
import type { UserApplicationAccessDto } from '@/helpers/rbac.helper';

export interface UserSession {
  userId: string;
  email: string;
  name: string;
  roleId: string;
  roleCode: string;
  functionId: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: UserSession;
      appAccess?: UserApplicationAccessDto;
    }
  }
}

export function authGuard(req: Request, res: Response, next: NextFunction): void {
  const token = req.cookies?.[AUTH_COOKIE_NAME];
  if (!token) {
    ApiResponse.error(res, 'Autentikasi diperlukan. Silakan login terlebih dahulu.', 'UNAUTHORIZED', 401);
    return;
  }

  try {
    const decoded = jwt.verify(token, env.JWT_SECRET, {
      algorithms: ['HS256']
    }) as UserSession & { iat?: number };

    if (PermissionCache.isUserInactive(decoded.userId)) {
      res.clearCookie(AUTH_COOKIE_NAME, getAuthClearCookieOptions());
      ApiResponse.error(res, 'Akun pengguna Anda telah dinonaktifkan. Silakan hubungi Administrator.', 'ACCOUNT_DEACTIVATED', 403);
      return;
    }

    if (PermissionCache.isTokenStale(decoded.userId, decoded.iat)) {
      res.clearCookie(AUTH_COOKIE_NAME, getAuthClearCookieOptions());
      ApiResponse.error(res, 'Hak akses atau divisi Anda telah diperbarui. Silakan login kembali.', 'SESSION_INVALIDATED', 401);
      return;
    }

    req.user = decoded;
    next();
  } catch {
    ApiResponse.error(res, 'Sesi login tidak valid atau telah kedaluwarsa. Silakan login kembali.', 'INVALID_TOKEN', 401);
  }
}
```

### 7.2. Guard 2: Permission Guard (`backend/src/middlewares/permission.middleware.ts`)
Enforces Action-Level PBAC with **0 ms DB latency** via In-Memory `PermissionCache`, plus contextual checks from `req.appAccess` (`VIEWER`, `MEMBER`, `is_pic`, `is_pic_project`).

```typescript
import { Request, Response, NextFunction } from 'express';
import { PermissionCache } from '@/utils/permission-cache';
import { ApiResponse } from '@/utils/api-response';
import { SYSTEM_ROLES } from '@/constants/status';
import {
  CONTEXTUAL_PIC_EXCLUSIVE_PERMISSIONS,
  CONTEXTUAL_PIC_GRANTED_PERMISSIONS,
  CONTEXTUAL_VIEWER_BLOCKED_PERMISSIONS
} from '@/helpers/rbac.helper';

export function requirePermission(permissionCode: string) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      ApiResponse.error(res, 'Autentikasi diperlukan sebelum memeriksa izin akses.', 'UNAUTHORIZED', 401);
      return;
    }
    if (req.user.roleCode === SYSTEM_ROLES.SUPER_ADMIN) {
      next();
      return;
    }
    if (req.appAccess) {
      if (
        req.appAccess.effective_role_in_app === 'VIEWER' &&
        CONTEXTUAL_VIEWER_BLOCKED_PERMISSIONS.has(permissionCode)
      ) {
        ApiResponse.error(res, 'Akses ditolak. Anda hanya memiliki akses baca pada aplikasi ini.', 'FORBIDDEN', 403);
        return;
      }
      if (
        CONTEXTUAL_PIC_EXCLUSIVE_PERMISSIONS.has(permissionCode) &&
        (req.appAccess.effective_role_in_app === 'MEMBER' || req.appAccess.effective_role_in_app === 'VIEWER')
      ) {
        ApiResponse.error(res, 'Akses ditolak. Hanya PIC Utama atau pimpinan proyek yang berwenang.', 'FORBIDDEN', 403);
        return;
      }
      if (
        (req.appAccess.is_pic || req.appAccess.is_pic_project) &&
        CONTEXTUAL_PIC_GRANTED_PERMISSIONS.has(permissionCode)
      ) {
        next();
        return;
      }
    }
    if (!PermissionCache.hasPermission(req.user.roleId, permissionCode)) {
      ApiResponse.error(res, 'Akses ditolak. Anda tidak memiliki izin untuk melakukan aksi ini.', 'FORBIDDEN', 403);
      return;
    }
    next();
  };
}
```

### 7.3. Guard 3: Resource Access Guard (`backend/src/middlewares/resource.middleware.ts`)
Enforces 4-Tier Hierarchical Resource Scoping, builds `req.appAccess` via `RbacHelper.buildUserApplicationAccess`, allows custom roles division-level read access, and grants parent project visibility when assigned to any child application.

```typescript
import { Request, Response, NextFunction } from 'express';
import { prisma } from '@/config/database';
import { ApiResponse } from '@/utils/api-response';
import { SYSTEM_ROLES } from '@/constants/status';
import { RbacHelper } from '@/helpers/rbac.helper';

export function requireResourceAccess(targetType: 'project' | 'application') {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    if (!req.user) {
      ApiResponse.error(res, 'Autentikasi diperlukan sebelum memeriksa otorisasi sumber daya.', 'UNAUTHORIZED', 401);
      return;
    }
    const { userId, roleCode, functionId } = req.user;

    if (targetType === 'application') {
      const appId = req.params.appId;
      if (!appId) {
        ApiResponse.error(res, 'ID aplikasi wajib disertakan.', 'BAD_REQUEST', 400);
        return;
      }
      const app = await prisma.applications.findUnique({
        where: { id: appId },
        select: {
          id: true, pic_id: true, project_id: true,
          project: { select: { function_id: true, pic_project_id: true, manager_id: true, vp_id: true } },
          members: { where: { user_id: userId }, select: { user_id: true } }
        }
      });
      if (!app) {
        ApiResponse.error(res, 'Aplikasi tidak ditemukan.', 'NOT_FOUND', 404);
        return;
      }
      const appAccess = RbacHelper.buildUserApplicationAccess(app, req.user);
      req.appAccess = appAccess;

      if (roleCode === SYSTEM_ROLES.SUPER_ADMIN || roleCode === SYSTEM_ROLES.VP) { next(); return; }
      if (roleCode === SYSTEM_ROLES.MANAGER && app.project.function_id === functionId) { next(); return; }
      if (app.project.pic_project_id === userId || app.project.manager_id === userId || app.project.vp_id === userId) { next(); return; }
      if (appAccess.is_pic || appAccess.is_member) { next(); return; }
      if (roleCode !== SYSTEM_ROLES.DEVELOPER && roleCode !== SYSTEM_ROLES.PIC_PROJECT && req.method === 'GET' && app.project.function_id === functionId) { next(); return; }

      ApiResponse.error(res, 'Anda tidak memiliki hak akses ke aplikasi ini.', 'FORBIDDEN_RESOURCE', 403);
      return;
    }
    // Project scope: allows SUPER_ADMIN/VP, MANAGER (own function_id or manager_id),
    // structural leaders (pic_project_id/manager_id/vp_id), custom roles in division,
    // and any user assigned to a child application via pic_id or user_applications.
    next();
  };
}
```

### 7.4. Guard 3 vs Guard 2 Scope Boundaries & Project View-Only Mode

To ensure total architectural clarity across the engineering team:
1. **Hierarchical Scoping Scope:** Guard 3 (`requireResourceAccess`) is attached **ONLY** to endpoints that operate on specific Projects (`/projects/:projectId/...`) or Applications (`/applications/:appId/...`) and their child version/documentation trees.
2. **Global Administrative Modules:** Modules such as User Management (`/api/v1/users`), Role Management (`/api/v1/roles`), and Division Master (`/api/v1/functions`) have NO concept of project/application ownership. They are protected strictly by **Guard 1 (`authGuard`)** and **Guard 2 (`requirePermission`)**.
3. **Default Role Lockdown:** By default, User and Role Management permissions (`USER_*`, `ROLE_*`) are granted exclusively to `ROLE_SUPER_ADMIN`. VP, Manager, PIC Project, and PIC cannot access User or Role Management.
4. **Dynamic Super Admin Delegation:** Super Admin can dynamically delegate any administrative or operational permission (such as `USER_VIEW`, `USER_CREATE`, `ROLE_VIEW`, `PROJECT_CREATE`) to any role at runtime via `PUT /api/v1/roles/:roleId/permissions`. When saved, `PermissionCache.refresh()` invalidates the in-memory cache instantly with 0 ms DB latency and zero server restart.
5. **Project View-Only vs Management:** PIC Project and PIC by default hold `PROJECT_VIEW` (View-Only). In the frontend, they can browse the projects catalog, but the `[+ Create Project]` button is omitted. Any direct HTTP request to `POST /api/v1/projects` is rejected with `403 FORBIDDEN` by Guard 2 (`requirePermission('PROJECT_CREATE')`).
6. **Frontend Synchronization Contract:** The frontend calls `GET /api/v1/auth/me` upon login to retrieve user info and their flat `permissions: string[]` list. All sidebar menus, page guards, and buttons render conditionally based on `permissions.includes(...)`.

---

## 8. Master Permission Seed Catalog (39 Active Granular Permissions)

The standard database seed includes the following 39 active permissions in Role Management *(the 4 legacy `APPROVAL_ACTION_*` codes were removed from Role Management & seed because 4-tier approval authority is hardcoded via explicit assignment)*:

```typescript
export const MASTER_PERMISSIONS = [
  // FUNCTION MODULE
  { code: 'FUNCTION_VIEW', name: 'View Functions', group: 'FUNCTION' },
  { code: 'FUNCTION_CREATE', name: 'Create Function', group: 'FUNCTION' },
  { code: 'FUNCTION_UPDATE', name: 'Update Function', group: 'FUNCTION' },
  { code: 'FUNCTION_DELETE', name: 'Delete Function', group: 'FUNCTION' },

  // PROJECT MODULE
  { code: 'PROJECT_VIEW', name: 'View Projects', group: 'PROJECT' },
  { code: 'PROJECT_CREATE', name: 'Create Project', group: 'PROJECT' },
  { code: 'PROJECT_UPDATE', name: 'Update Project', group: 'PROJECT' },
  { code: 'PROJECT_DELETE', name: 'Delete Project', group: 'PROJECT' },

  // APPLICATION MODULE
  { code: 'APPLICATION_VIEW', name: 'View Applications', group: 'APPLICATION' },
  { code: 'APPLICATION_CREATE', name: 'Create Application', group: 'APPLICATION' },
  { code: 'APPLICATION_UPDATE', name: 'Update Application', group: 'APPLICATION' },
  { code: 'APPLICATION_DELETE', name: 'Delete Application', group: 'APPLICATION' },
  { code: 'APPLICATION_ASSIGN_USER', name: 'Assign User to Application', group: 'APPLICATION' },

  // VERSION MODULE
  { code: 'VERSION_VIEW', name: 'View Versions', group: 'VERSION' },
  { code: 'VERSION_CREATE', name: 'Create Version (Add Version)', group: 'VERSION' },
  { code: 'VERSION_SUBMIT', name: 'Submit Version for Review', group: 'VERSION' },
  { code: 'VERSION_DELETE', name: 'Delete Draft Version', group: 'VERSION' },

  // APPROVAL MODULE (Actions per tier hardcoded via explicit assignment; Audit remains PBAC)
  { code: 'APPROVAL_VIEW_LOGS', name: 'View Approval Logs', group: 'APPROVAL' },
  { code: 'APPROVAL_VERIFY_INTEGRITY', name: 'Verify Cryptographic Integrity', group: 'APPROVAL' },

  // 10 DOCUMENTATION SECTIONS (EDIT HANYA PADA DRAFT)
  { code: 'DOC_SECTION_ABOUT_EDIT', name: 'Edit About Section', group: 'DOCS' },
  { code: 'DOC_SECTION_INFO_EDIT', name: 'Edit Information Section', group: 'DOCS' },
  { code: 'DOC_SECTION_LINKS_EDIT', name: 'Edit Links Section', group: 'DOCS' },
  { code: 'DOC_SECTION_ROLES_EDIT', name: 'Edit Roles Section', group: 'DOCS' },
  { code: 'DOC_SECTION_FEATURES_EDIT', name: 'Edit Features Section', group: 'DOCS' },
  { code: 'DOC_SECTION_ARCH_EDIT', name: 'Edit Architecture Section', group: 'DOCS' },
  { code: 'DOC_SECTION_TECH_EDIT', name: 'Edit Technology Section', group: 'DOCS' },
  { code: 'DOC_SECTION_HISTORY_EDIT', name: 'Edit History Section', group: 'DOCS' },
  { code: 'DOC_SECTION_TEAM_EDIT', name: 'Edit Team Section', group: 'DOCS' },
  { code: 'DOC_SECTION_FILES_UPLOAD', name: 'Upload Physical Documents', group: 'DOCS' },
  { code: 'DOC_SECTION_FILES_DELETE', name: 'Delete Physical Documents', group: 'DOCS' },

  // RBAC & USER MANAGEMENT
  { code: 'USER_VIEW', name: 'View Users', group: 'RBAC' },
  { code: 'USER_CREATE', name: 'Create User', group: 'RBAC' },
  { code: 'USER_UPDATE', name: 'Update User', group: 'RBAC' },
  { code: 'USER_DELETE', name: 'Delete User', group: 'RBAC' },
  { code: 'ROLE_VIEW', name: 'View Roles & Permissions', group: 'RBAC' },
  { code: 'ROLE_CREATE', name: 'Create Role', group: 'RBAC' },
  { code: 'ROLE_UPDATE', name: 'Update Role', group: 'RBAC' },
  { code: 'ROLE_UPDATE_PERMISSIONS', name: 'Update Role Permissions', group: 'RBAC' },
  { code: 'ROLE_DELETE', name: 'Delete Role', group: 'RBAC' }
];
```

### 8.1. Default Role-Permissions Seed Matrix

The standard database seed maps initial permissions across the 5 system roles as follows:

| System Role | Granted Permissions in Default Seed | Administrative / Project Permissions Scope |
|---|---|---|
| **`ROLE_SUPER_ADMIN`** | All 39 active permissions | Programmatic master-key bypass for PBAC modules (excluding 4-tier approval actions, which require explicit assignment). Sole default manager of Users and Roles. |
| **`ROLE_VP`** | `FUNCTION_VIEW`, `PROJECT_VIEW`, `APPLICATION_VIEW`, `VERSION_VIEW`, `APPROVAL_VIEW_LOGS`, `APPROVAL_VERIFY_INTEGRITY` | Executive Cross-Function Visibility & Tier 4 Approver (when assigned to `projects.vp_id`). Zero access to `/users` or `/roles` by default. |
| **`ROLE_MANAGER`** | `FUNCTION_VIEW`, `PROJECT_VIEW`, `PROJECT_CREATE`, `PROJECT_UPDATE`, `APPLICATION_*`, `VERSION_*`, `APPROVAL_VIEW_LOGS`, `APPROVAL_VERIFY_INTEGRITY`, `DOC_SECTION_*` | Strict division-level management of Projects and Applications (`AND`-combined filters prevent `?function_id=` bypass). Tier 3 Approver (when assigned to `projects.manager_id`). Zero access to `/users` or `/roles` by default. |
| **`ROLE_PIC_PROJECT`** | `PROJECT_VIEW`, `APPLICATION_VIEW`, `APPLICATION_CREATE`, `APPLICATION_UPDATE`, `APPLICATION_ASSIGN_USER`, `VERSION_VIEW`, `VERSION_CREATE`, `VERSION_SUBMIT`, `APPROVAL_VIEW_LOGS`, `APPROVAL_VERIFY_INTEGRITY`, `DOC_SECTION_*` | **Project View-Only (`PROJECT_VIEW`)**; cannot create projects or move outside own division. Manages child applications under assigned projects. Tier 2 Approver (when assigned to `projects.pic_project_id`). |
| **`ROLE_DEVELOPER`** | `PROJECT_VIEW`, `APPLICATION_VIEW`, `VERSION_VIEW`, `APPROVAL_VIEW_LOGS`, `DOC_SECTION_*` | **Project View-Only (`PROJECT_VIEW`)**. Does **not** include `FUNCTION_VIEW` or `APPROVAL_VERIFY_INTEGRITY` in the default seed. Assigned members & `applications.pic_id` can submit for review (`can_submit_version`); Tier 1 Approver when `applications.pic_id === userId`. |

---

## 9. Core Business Logic Implementation Blueprints

### 9.1. Deep-Clone `addVersion` Transaction (`src/services/version.service.ts`)
Clones all 10 documentation sections atomically when updating a published application:

```typescript
import { prisma } from '../config/database';

export async function addVersionDeepClone(
  applicationId: string,
  sourceVersionId: string,
  newVersionNumber: string,
  releaseNotes: string,
  userId: string
) {
  return await prisma.$transaction(async (tx) => {
    // 1. Verify source version exists
    const source = await tx.application_versions.findUnique({
      where: { id: sourceVersionId },
      include: {
        about: true,
        information: true,
        links: true,
        roles: true,
        features: { include: { flows: true, screens: true } },
        architecture_layers: true,
        technology_stack: true,
        development_history: true,
        team_developers: true,
        documents: true
      }
    });

    if (!source) throw new Error('SOURCE_VERSION_NOT_FOUND');

    // 2. Create new version record in DRAFT
    const newVersion = await tx.application_versions.create({
      data: {
        application_id: applicationId,
        version_number: newVersionNumber,
        release_notes: releaseNotes,
        status: 'DRAFT',
        is_active: false,
        created_by: userId
      }
    });

    const newVersionId = newVersion.id;

    // 3. Clone About
    if (source.about) {
      await tx.application_about.create({
        data: {
          version_id: newVersionId,
          summary: source.about.summary,
          business_value: source.about.business_value,
          scope_included: source.about.scope_included,
          scope_excluded: source.about.scope_excluded
        }
      });
    }

    // 4. Clone Information
    if (source.information) {
      await tx.application_information.create({
        data: {
          version_id: newVersionId,
          repo_url: source.information.repo_url,
          host_type: source.information.host_type,
          server_ip: source.information.server_ip,
          database_type: source.information.database_type,
          database_host: source.information.database_host,
          database_name: source.information.database_name,
          app_port: source.information.app_port,
          environment: source.information.environment
        }
      });
    }

    // 5. Clone Links
    if (source.links.length > 0) {
      await tx.application_links.createMany({
        data: source.links.map(l => ({
          version_id: newVersionId,
          title: l.title,
          url: l.url,
          link_type: l.link_type
        }))
      });
    }

    // 6. Clone Roles & build ID map for feature access pivot
    const roleIdMap = new Map<string, string>();
    for (const r of source.roles) {
      const createdRole = await tx.application_roles.create({
        data: {
          version_id: newVersionId,
          role_name: r.role_name,
          description: r.description
        }
      });
      roleIdMap.set(r.id, createdRole.id);
    }

    // 7. Clone Features (Handle Parent Hierarchy & Sub-items)
    const featureIdMap = new Map<string, string>();
    const rootFeatures = source.features.filter(f => !f.parent_id);
    const childFeatures = source.features.filter(f => f.parent_id);

    for (const f of rootFeatures) {
      const created = await tx.application_features.create({
        data: {
          version_id: newVersionId,
          feature_name: f.feature_name,
          description: f.description,
          complexity: f.complexity
        }
      });
      featureIdMap.set(f.id, created.id);
      await cloneFeatureSubItems(tx, f, created.id);
    }

    for (const f of childFeatures) {
      const newParentId = featureIdMap.get(f.parent_id!);
      const created = await tx.application_features.create({
        data: {
          version_id: newVersionId,
          parent_id: newParentId,
          feature_name: f.feature_name,
          description: f.description,
          complexity: f.complexity
        }
      });
      featureIdMap.set(f.id, created.id);
      await cloneFeatureSubItems(tx, f, created.id);
    }

    // 8. Clone Role-Feature Access Matrix
    const originalAccess = await tx.role_feature_access.findMany({
      where: { role_id: { in: Array.from(roleIdMap.keys()) } }
    });

    for (const acc of originalAccess) {
      const newRoleId = roleIdMap.get(acc.role_id);
      const newFeatureId = featureIdMap.get(acc.feature_id);
      if (newRoleId && newFeatureId) {
        await tx.role_feature_access.create({
          data: {
            role_id: newRoleId,
            feature_id: newFeatureId,
            can_access: acc.can_access
          }
        });
      }
    }

    // 9. Clone Architecture Layers
    if (source.architecture_layers.length > 0) {
      await tx.application_architecture_layers.createMany({
        data: source.architecture_layers.map(a => ({
          version_id: newVersionId,
          layer_order: a.layer_order,
          layer_name: a.layer_name,
          description: a.description,
          technology_used: a.technology_used
        }))
      });
    }

    // 10. Clone Technology Stack
    if (source.technology_stack.length > 0) {
      await tx.application_technology_stack.createMany({
        data: source.technology_stack.map(t => ({
          version_id: newVersionId,
          tech_category: t.tech_category,
          tech_name: t.tech_name,
          version_string: t.version_string,
          purpose: t.purpose
        }))
      });
    }

    // 11. Clone Development History
    if (source.development_history.length > 0) {
      await tx.application_development_history.createMany({
        data: source.development_history.map(h => ({
          version_id: newVersionId,
          event_date: h.event_date,
          title: h.title,
          description: h.description,
          category: h.category
        }))
      });
    }

    // 12. Clone Team Developers
    if (source.team_developers.length > 0) {
      await tx.application_team_developers.createMany({
        data: source.team_developers.map(d => ({
          version_id: newVersionId,
          user_id: d.user_id,
          full_name: d.full_name,
          role_title: d.role_title,
          email: d.email
        }))
      });
    }

    // 13. Clone Documents
    if (source.documents.length > 0) {
      await tx.application_documents.createMany({
        data: source.documents.map(doc => ({
          version_id: newVersionId,
          document_type: doc.document_type,
          file_name: doc.file_name,
          file_path: doc.file_path,
          file_size_bytes: doc.file_size_bytes,
          mime_type: doc.mime_type,
          file_hash: doc.file_hash
        }))
      });
    }

    return newVersion;
  });
}

async function cloneFeatureSubItems(tx: any, originalFeature: any, newFeatureId: string) {
  if (originalFeature.flows && originalFeature.flows.length > 0) {
    await tx.feature_flows.createMany({
      data: originalFeature.flows.map((fl: any) => ({
        feature_id: newFeatureId,
        step_order: fl.step_order,
        title: fl.title,
        description: fl.description
      }))
    });
  }

  if (originalFeature.screens && originalFeature.screens.length > 0) {
    await tx.feature_screens.createMany({
      data: originalFeature.screens.map((sc: any) => ({
        feature_id: newFeatureId,
        screen_name: sc.screen_name,
        screen_url: sc.screen_url,
        description: sc.description
      }))
    });
  }
}
```

---

### 9.2. Deterministic Canonical Hashing & HMAC-SHA256 (`src/services/crypto.service.ts`)

```typescript
import crypto from 'crypto';

export class CryptoService {
  /**
   * Sorts object keys recursively to produce deterministic Canonical JSON
   */
  static canonicalizeJson(obj: any): string {
    if (obj === null || typeof obj !== 'object') {
      return JSON.stringify(obj);
    }
    if (Array.isArray(obj)) {
      return '[' + obj.map(item => this.canonicalizeJson(item)).join(',') + ']';
    }
    const sortedKeys = Object.keys(obj).sort();
    const keyValPairs = sortedKeys.map(key => {
      return JSON.stringify(key) + ':' + this.canonicalizeJson(obj[key]);
    });
    return '{' + keyValPairs.join(',') + '}';
  }

  /**
   * Computes SHA-256 hash of canonical JSON string
   */
  static calculateContentHash(data: any): string {
    const canonicalString = this.canonicalizeJson(data);
    return crypto.createHash('sha256').update(canonicalString, 'utf8').digest('hex');
  }

  /**
   * Signs content hash using HMAC-SHA256 and server secret
   */
  static signHash(contentHash: string): string {
    const secret = process.env.APP_CRYPTO_SECRET!;
    return crypto.createHmac('sha256', secret).update(contentHash).digest('hex');
  }

  /**
   * Generates formatted audit approval code
   */
  static generateApprovalCode(): string {
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const rand = crypto.randomUUID().slice(0, 8).toUpperCase();
    return `APV-${dateStr}-${rand}`;
  }
}
```

---

### 9.3. Sequential Approval Engine & Auto-Publish (`src/services/approval.service.ts`)

```typescript
import { prisma } from '../config/database';
import { CryptoService } from './crypto.service';

const TIER_ORDER: Record<string, number> = {
  PIC: 1,
  PIC_PROJECT: 2,
  MANAGER: 3,
  VP: 4
};

export async function processApprovalAction(
  versionId: string,
  approverId: string,
  userTier: 'PIC' | 'PIC_PROJECT' | 'MANAGER' | 'VP',
  action: 'APPROVED' | 'REJECTED',
  notes: string | undefined,
  ipAddress: string,
  userAgent: string
) {
  return await prisma.$transaction(async (tx) => {
    // 1. Fetch version and application configuration
    const version = await tx.application_versions.findUnique({
      where: { id: versionId },
      include: {
        application: true,
        approval_logs: true,
        about: true,
        information: true,
        links: true,
        roles: true,
        features: true,
        architecture_layers: true,
        technology_stack: true,
        development_history: true,
        team_developers: true,
        documents: true
      }
    });

    if (!version) throw new Error('VERSION_NOT_FOUND');
    if (version.status !== 'IN_REVIEW') throw new Error('VERSION_NOT_IN_REVIEW');

    const app = version.application;
    const currentTierRank = TIER_ORDER[userTier];

    // 2. Enforce Sequential Progression: Check previous tier approved
    if (currentTierRank > 1) {
      const prevTier = Object.keys(TIER_ORDER).find(k => TIER_ORDER[k] === currentTierRank - 1);
      const prevApproval = version.approval_logs.find(l => l.approval_tier === prevTier && l.action === 'APPROVED');
      if (!prevApproval) {
        throw new Error('PREVIOUS_TIER_NOT_APPROVED');
      }
    }

    // 3. Compute Cryptographic Hashes
    const snapshotPayload = {
      version_id: version.id,
      version_number: version.version_number,
      about: version.about,
      information: version.information,
      links: version.links,
      roles: version.roles,
      features: version.features,
      architecture_layers: version.architecture_layers,
      technology_stack: version.technology_stack,
      development_history: version.development_history,
      team_developers: version.team_developers,
      documents: version.documents
    };

    const contentHash = CryptoService.calculateContentHash(snapshotPayload);
    const signatureHash = CryptoService.signHash(contentHash);
    const approvalCode = CryptoService.generateApprovalCode();

    // 4. Record Audit Log
    const log = await tx.version_approval_logs.create({
      data: {
        version_id: versionId,
        approver_id: approverId,
        approval_tier: userTier,
        action,
        approval_code: approvalCode,
        content_hash: contentHash,
        signature_hash: signatureHash,
        notes,
        ip_address: ipAddress,
        user_agent: userAgent
      }
    });

    // 5. If Rejected -> Update status to REJECTED
    if (action === 'REJECTED') {
      await tx.application_versions.update({
        where: { id: versionId },
        data: { status: 'REJECTED' }
      });
      return { log, published: false, status: 'REJECTED' };
    }

    // 6. If Approved -> Check if target tier is reached
    const targetTierRank = TIER_ORDER[app.approval_tier_target];
    if (currentTierRank >= targetTierRank) {
      // Auto-Publish Transition
      // Deactivate older active version
      await tx.application_versions.updateMany({
        where: { application_id: app.id, is_active: true },
        data: { is_active: false }
      });

      // Activate this version
      await tx.application_versions.update({
        where: { id: versionId },
        data: {
          status: 'PUBLISHED',
          is_active: true
        }
      });

      return { log, published: true, status: 'PUBLISHED' };
    }

    return { log, published: false, status: 'IN_REVIEW' };
  });
}
```

---

### 9.4. Virtual Mindmap Aggregation Engine (`src/services/mindmap.service.ts`)

```typescript
import { prisma } from '../config/database';

export async function getVirtualMindmap(versionId: string) {
  // Query 4 branches in parallel
  const [roles, features, techStack, documents] = await Promise.all([
    prisma.application_roles.findMany({
      where: { version_id: versionId },
      select: { id: true, role_name: true, description: true }
    }),
    prisma.application_features.findMany({
      where: { version_id: versionId },
      select: { id: true, parent_id: true, feature_name: true, complexity: true }
    }),
    prisma.application_technology_stack.findMany({
      where: { version_id: versionId },
      select: { id: true, tech_category: true, tech_name: true, version_string: true }
    }),
    prisma.application_documents.findMany({
      where: { version_id: versionId },
      select: { id: true, document_type: true, file_name: true, file_size_bytes: true, file_hash: true }
    })
  ]);

  // Transform features into tree
  const rootFeatures = features.filter(f => !f.parent_id);
  const childFeatures = features.filter(f => f.parent_id);

  const featureNodes = rootFeatures.map(parent => ({
    id: parent.id,
    name: parent.feature_name,
    complexity: parent.complexity,
    children: childFeatures
      .filter(child => child.parent_id === parent.id)
      .map(child => ({ id: child.id, name: child.feature_name, complexity: child.complexity }))
  }));

  // Group tech stack by category
  const techCategories = Array.from(new Set(techStack.map(t => t.tech_category)));
  const techNodes = techCategories.map(cat => ({
    category: cat,
    technologies: techStack
      .filter(t => t.tech_category === cat)
      .map(t => ({ id: t.id, name: t.tech_name, version: t.version_string }))
  }));

  return {
    version_id: versionId,
    branches: {
      users: roles.map(r => ({ id: r.id, name: r.role_name, description: r.description })),
      features: featureNodes,
      technology: techNodes,
      documents: documents.map(d => ({
        id: d.id,
        type: d.document_type,
        name: d.file_name,
        size_bytes: Number(d.file_size_bytes),
        hash: d.file_hash
      }))
    }
  };
}
```

---

### 9.5. On-Demand Integrity Verification Algorithm (`src/services/crypto.service.ts`)

```typescript
export async function verifyVersionIntegrity(versionId: string) {
  const version = await prisma.application_versions.findUnique({
    where: { id: versionId },
    include: {
      about: true,
      information: true,
      links: true,
      roles: true,
      features: true,
      architecture_layers: true,
      technology_stack: true,
      development_history: true,
      team_developers: true,
      documents: true,
      approval_logs: { orderBy: { created_at: 'desc' }, take: 1 }
    }
  });

  if (!version) throw new Error('VERSION_NOT_FOUND');
  if (version.approval_logs.length === 0) throw new Error('NO_APPROVAL_LOG_FOUND');

  const latestLog = version.approval_logs[0];

  // Re-generate Canonical JSON snapshot from current database state
  const snapshotPayload = {
    version_id: version.id,
    version_number: version.version_number,
    about: version.about,
    information: version.information,
    links: version.links,
    roles: version.roles,
    features: version.features,
    architecture_layers: version.architecture_layers,
    technology_stack: version.technology_stack,
    development_history: version.development_history,
    team_developers: version.team_developers,
    documents: version.documents
  };

  const currentContentHash = CryptoService.calculateContentHash(snapshotPayload);
  const isMatch = (currentContentHash === latestLog.content_hash);

  return {
    version_id: versionId,
    version_number: version.version_number,
    status: version.status,
    approval_code: latestLog.approval_code,
    approved_at: latestLog.created_at,
    stored_hash: latestLog.content_hash,
    computed_hash: currentContentHash,
    is_valid: isMatch,
    verification_status: isMatch ? 'INTEGRITY_VERIFIED' : 'TAMPER_DETECTED'
  };
}
```

---

### 9.6. Global Unified Multi-Entity Search Engine Blueprint (`src/services/search.service.ts`)
Executes parallel searches across Applications, Projects, Features, and Documents for the global header omnibox:

```typescript
import { prisma } from '../config/database';

export interface GlobalSearchResult {
  query: string;
  total_matches: number;
  results: {
    applications: Array<{ id: string; name: string; app_code: string; description: string | null; project_name: string }>;
    projects: Array<{ id: string; name: string; code: string; function_name: string }>;
    features: Array<{ id: string; name: string; description: string | null; application_name: string; version_number: string }>;
    documents: Array<{ id: string; file_name: string; document_type: string; application_name: string }>;
  };
}

export async function searchGlobal(keyword: string, limitPerCategory = 5): Promise<GlobalSearchResult> {
  const cleanKeyword = keyword.trim();
  if (!cleanKeyword) {
    return {
      query: '',
      total_matches: 0,
      results: { applications: [], projects: [], features: [], documents: [] }
    };
  }

  // Execute 4 categorical searches in parallel
  const [apps, projs, feats, docs] = await Promise.all([
    // 1. Applications Search
    prisma.applications.findMany({
      where: {
        OR: [
          { name: { contains: cleanKeyword } },
          { app_code: { contains: cleanKeyword } },
          { description: { contains: cleanKeyword } }
        ]
      },
      take: limitPerCategory,
      select: {
        id: true,
        name: true,
        app_code: true,
        description: true,
        project: { select: { name: true } }
      }
    }),

    // 2. Projects Search
    prisma.projects.findMany({
      where: {
        OR: [
          { name: { contains: cleanKeyword } },
          { code: { contains: cleanKeyword } },
          { description: { contains: cleanKeyword } }
        ]
      },
      take: limitPerCategory,
      select: {
        id: true,
        name: true,
        code: true,
        function: { select: { name: true } }
      }
    }),

    // 3. Features Search
    prisma.application_features.findMany({
      where: {
        OR: [
          { feature_name: { contains: cleanKeyword } },
          { description: { contains: cleanKeyword } }
        ]
      },
      take: limitPerCategory,
      select: {
        id: true,
        feature_name: true,
        description: true,
        version: {
          select: {
            version_number: true,
            application: { select: { name: true } }
          }
        }
      }
    }),

    // 4. Documents Search
    prisma.application_documents.findMany({
      where: {
        OR: [
          { file_name: { contains: cleanKeyword } },
          { document_type: { in: ['BRD', 'FSD', 'SOP'] } } // Filterable by keyword
        ]
      },
      take: limitPerCategory,
      select: {
        id: true,
        file_name: true,
        document_type: true,
        version: {
          select: {
            application: { select: { name: true } }
          }
        }
      }
    })
  ]);

  const total = apps.length + projs.length + feats.length + docs.length;

  return {
    query: cleanKeyword,
    total_matches: total,
    results: {
      applications: apps.map(a => ({
        id: a.id,
        name: a.name,
        app_code: a.app_code,
        description: a.description,
        project_name: a.project.name
      })),
      projects: projs.map(p => ({
        id: p.id,
        name: p.name,
        code: p.code,
        function_name: p.function.name
      })),
      features: feats.map(f => ({
        id: f.id,
        name: f.feature_name,
        description: f.description,
        application_name: f.version.application.name,
        version_number: f.version.version_number
      })),
      documents: docs.map(d => ({
        id: d.id,
        file_name: d.file_name,
        document_type: d.document_type,
        application_name: d.version.application.name
      }))
    }
  };
}
```

---

## 10. Complete REST API Catalog (With Query Parameters)

Mounted at base URL `/api/v1`:

### 10.1. Authentication (`/api/v1/auth`)
| Method | Route | Guards | Request Body | Response Envelope |
|---|---|---|---|---|
| `POST` | `/auth/login` | Public (+ rate limiters) | `{ email, password }` | `{ success: true, data: { user } }` + Sets HttpOnly Cookie |
| `POST` | `/auth/logout` | `authGuard` | None | `{ success: true, message: 'Logged out' }` + Clears Cookie |
| `GET` | `/auth/me` | `authGuard` | None | `{ success: true, data: { user, permissions } }` (incl. `completed_tours`) |
| `PATCH` | `/auth/change-password` | `authGuard` (+ `passwordChangeLimiter`) | `{ current_password, new_password }` | Change own account password |
| `PATCH` | `/auth/tour-progress` | `authGuard` | `{ tour_key, completed }` / progress payload | Persist Driver.js Interactive Product Tour state in `users.completed_tours` |

### 10.2. Executive Dashboard & Real-Time Notifications (`/api/v1/dashboard`, `/api/v1/notifications`)
| Method | Route | Guards | Query Parameters | Description |
|---|---|---|---|---|
| `GET` | `/dashboard` & `/dashboard/summary` | `authGuard` | None | On-the-fly scoped executive KPI & activity summary |
| `GET` | `/notifications/stream` | `authGuard` (no rate limit) | None | Long-lived Server-Sent Events (SSE) stream via `SseManager` |
| `GET` | `/notifications` | `authGuard` | `?page=1&limit=10&...` | List user notifications (12 types, soft-delete aware) |
| `PATCH` | `/notifications/read-all` | `authGuard` | None | Mark all unread notifications as read |
| `PATCH` | `/notifications/:notificationId/read` | `authGuard` | None | Mark single notification as read |
| `PATCH` | `/notifications/:notificationId/restore` | `authGuard` | None | Restore soft-deleted notification |
| `DELETE` | `/notifications/:notificationId` | `authGuard` | None | Soft-delete notification (`deleted_at`) |

### 10.3. Global Unified Omnibox Search (`/api/v1/search`)
| Method | Route | Guards | Query Parameters | Description |
|---|---|---|---|---|
| `GET` | `/search` | `authGuard` | `?q=keyword&limit=5` | RBAC-scoped instant search across up to 7 entities (Apps, Projects, Features, Documents, Functions, Roles, Users) |

### 10.4. Functions & Projects (`/api/v1/functions`, `/api/v1/projects`)
| Method | Route | Guards | Query Parameters | Description |
|---|---|---|---|---|
| `GET` | `/functions` | `authGuard`, `requirePermission('FUNCTION_VIEW')` | `?page=1&limit=10&search=&sortBy=name&sortOrder=asc` | List paginated functions |
| `GET` | `/functions/:functionId` | `authGuard`, `requirePermission('FUNCTION_VIEW')` | None | Get division detail |
| `POST` | `/functions` | `authGuard`, `requirePermission('FUNCTION_CREATE')` | None | Create new division |
| `PUT` | `/functions/:functionId` | `authGuard`, `requirePermission('FUNCTION_UPDATE')` | None | Update division |
| `DELETE` | `/functions/:functionId` | `authGuard`, `requirePermission('FUNCTION_DELETE')` | None | Delete division (restricted if projects/users exist) |
| `GET` | `/projects` | `authGuard`, `requirePermission('PROJECT_VIEW')` | `?page=1&limit=10&search=&function_id=&sortBy=created_at&sortOrder=desc` | List scoped projects (`AND`-combined division scope) |
| `GET` | `/projects/:projectId` | `authGuard`, `requirePermission('PROJECT_VIEW')`, `requireResourceAccess('project')` | None | Get project detail & structural leaders |
| `POST` | `/projects` | `authGuard`, `requirePermission('PROJECT_CREATE')`, `uploadImage('project-image').single('image')` | None | Create project (direct cover image upload via `image`) |
| `PUT` | `/projects/:projectId` | `authGuard`, `requirePermission('PROJECT_UPDATE')`, `requireResourceAccess('project')`, `uploadImage('project-image').single('image')` | None | Update project metadata/leaders/cover image |
| `DELETE` | `/projects/:projectId` | `authGuard`, `requirePermission('PROJECT_DELETE')`, `requireResourceAccess('project')` | None | Delete project |

### 10.5. Applications & Versions (`/api/v1/applications`, `/api/v1/approvals`)
| Method | Route | Guards | Query Parameters | Description |
|---|---|---|---|---|
| `GET` | `/applications` | `authGuard`, `requirePermission('APPLICATION_VIEW')` | `?page=1&limit=10&search=&project_id=&application_type=&development_status=` | List accessible applications (4-tier scoped) |
| `POST` | `/applications` | `authGuard`, `requirePermission('APPLICATION_CREATE')`, `uploadImage('app-icon').single('icon')` | None | Create application (direct `icon` upload), auto-sync PIC, & auto-init Version `1.0.0` DRAFT |
| `GET` | `/applications/:appId` | `authGuard`, `requireResourceAccess('application')`, `requirePermission('APPLICATION_VIEW')` | None | Get application details, `user_access`, members, & active version |
| `PUT` | `/applications/:appId` | `authGuard`, `requireResourceAccess('application')`, `requirePermission('APPLICATION_UPDATE')`, `uploadImage('app-icon').single('icon')` | None | Update application metadata, status, PIC, or icon |
| `DELETE` | `/applications/:appId` | `authGuard`, `requireResourceAccess('application')`, `requirePermission('APPLICATION_DELETE')` | None | Delete application |
| `POST` | `/applications/:appId/users` | `authGuard`, `requireResourceAccess('application')`, `requirePermission('APPLICATION_ASSIGN_USER')` | None | Assign team members / collaborators |
| `DELETE` | `/applications/:appId/users/:userId` | `authGuard`, `requireResourceAccess('application')`, `requirePermission('APPLICATION_ASSIGN_USER')` | None | Remove team member / collaborator |
| `GET` | `/applications/:appId/mindmap` | `authGuard`, `requireResourceAccess('application')`, `requirePermission('APPLICATION_VIEW')` | None | Derived 4-branch Virtual Mindmap (active/latest version) |
| `GET` | `/applications/:appId/versions` | `authGuard`, `requireResourceAccess('application')`, `requirePermission('VERSION_VIEW')` | `?page=1&limit=10&status=&search=` | List versions |
| `GET` | `/applications/:appId/versions/compare` | `authGuard`, `requireResourceAccess('application')`, `requirePermission('VERSION_VIEW')` | `?base=:baseId&target=:targetId` | Compute 10-section diff between two versions (`VersionDiffHelper`) |
| `GET` | `/applications/:appId/versions/:versionId` | `authGuard`, `requireResourceAccess('application')`, `requirePermission('VERSION_VIEW')` | None | Get version detail & approval logs |
| `POST` | `/applications/:appId/versions` | `authGuard`, `requireResourceAccess('application')`, `requirePermission('VERSION_CREATE')` | None | **Add Version** (`version_number`, `change_note`; `FOR UPDATE` lock + batch `createMany` deep-clone) |
| `POST` | `/applications/:appId/versions/:versionId/submit` | `authGuard`, `requireResourceAccess('application')` | None | Submit `DRAFT`/`REJECTED` -> `IN_REVIEW` (`SUPER_ADMIN`, `PIC`, `PIC_PROJECT`, `isMember`; no auto-approve Tier 1) |
| `DELETE` | `/applications/:appId/versions/:versionId` | `authGuard`, `requireResourceAccess('application')`, `requirePermission('VERSION_DELETE')` | None | Delete `DRAFT`/`REJECTED` version |
| `GET` | `/approvals/pending` | `authGuard` (chain-scoped) | `?mode=my_turn\|all_in_review&page=1&limit=10` | Approval Inbox (Super Admin monitors `all_in_review` read-only) |
| `GET` | `/approvals` | `authGuard`, `requirePermission('APPROVAL_VIEW_LOGS')` | `?page=1&limit=10&tier_level=&action=` | View approval audit logs |
| `POST` | `/approvals/:versionId/action` | `authGuard`, `ApprovalHelper.verifyApproverAuthority` | None | Approve/Reject via Strict Assignment (no Super Admin bypass; checks `TAMPER_DETECTED`) |
| `GET` | `/approvals/:versionId/verify` | `authGuard`, `requirePermission('APPROVAL_VERIFY_INTEGRITY')` | None | **On-Demand** Cryptographic Verification (`INTEGRITY_VALID` / `TAMPER_DETECTED`) |

### 10.6. 10 Documentation Sections, Auto-Doc, SolDes Import, & Export (`/api/v1/applications/:appId/versions/:versionId`)
All routes inherit `authGuard` and `requireResourceAccess('application')`. Mutations on `IN_REVIEW`/`PUBLISHED` versions return `422 IMMUTABLE_VERSION`.

| Area | Routes | Guards / Uploads |
|---|---|---|
| **Bulk & Mindmap** | `GET /sections`, `GET /mindmap` | `VERSION_VIEW` / `APPLICATION_VIEW` |
| **Sec 1: About** | `POST /about`, `PUT /about` | `DOC_SECTION_ABOUT_EDIT` |
| **Sec 2: Information** | `POST /information`, `PUT /information` | `DOC_SECTION_INFO_EDIT` (incl. 18 PREMCO fields) |
| **Sec 3: Links** | `POST /links`, `PUT /links`, `DELETE /links/:linkId` | `DOC_SECTION_LINKS_EDIT` |
| **Sec 4: Roles & Use Cases** | `POST /roles`, `PUT /roles`, `DELETE /roles/:roleId`, `GET /role-usecases`, `POST /role-usecases` (up to 10 `files`), `DELETE /role-usecases/:attachmentId` | `DOC_SECTION_ROLES_EDIT` / `VERSION_VIEW` |
| **Sec 5: Features, Flows & Screens** | `POST /features`, `PUT /features/:featureId`, `DELETE /features/:featureId`, `POST /features/:featureId/flows` (`image`), `DELETE /features/:featureId/flows/:flowId`, `POST /features/:featureId/screens` (`image`), `DELETE /features/:featureId/screens/:screenId` | `DOC_SECTION_FEATURES_EDIT` |
| **Sec 6: Architecture & Diagrams** | `POST /architecture`, `PUT /architecture`, `DELETE /architecture/:layerId`, `GET /architecture-diagrams`, `POST /architecture-diagrams` (up to 10 `files`), `DELETE /architecture-diagrams/:diagramId` | `DOC_SECTION_ARCH_EDIT` / `VERSION_VIEW` |
| **Sec 7: Tech Stack** | `POST /tech-stacks`, `PUT /tech-stacks`, `DELETE /tech-stacks/:techId` | `DOC_SECTION_TECH_EDIT` |
| **Sec 8: History** | `POST /history`, `PUT /history`, `DELETE /history/:historyId` | `DOC_SECTION_HISTORY_EDIT` |
| **Sec 9: Team** | `POST /team`, `PUT /team`, `DELETE /team/:memberId` | `DOC_SECTION_TEAM_EDIT` |
| **Sec 10: Documents** | `GET /documents`, `POST /documents` (`file`), `GET /documents/:docId/download`, `DELETE /documents/:docId` | `VERSION_VIEW` / `DOC_SECTION_FILES_UPLOAD` / `DOC_SECTION_FILES_DELETE` |
| **Auto-Doc Sidecar** | `POST /documents/auto-generate` (200 MB JSON limit), `GET /documents/auto-generate/:jobId` | `DOC_SECTION_FILES_UPLOAD` |
| **SolDes Import (Flow 1)** | `POST /soldes/parse` (`file`), `GET /soldes/parse/:jobId`, `POST /soldes/apply` | `DOC_SECTION_FILES_UPLOAD` / `VERSION_VIEW` |
| **KMS `.docx` Export (Flow 2)** | `POST /documents/generate-from-sections`, `GET /documents/generate-from-sections/:jobId`, `GET /documents/generate-from-sections/:jobId/download` | `VERSION_VIEW` |

### 10.7. Users & RBAC (`/api/v1/users`, `/api/v1/roles`)
*Protected by Guard 1 (`authGuard`) and Guard 2 (`requirePermission`), except `/users/options` which requires only `authGuard`.*

| Method | Route | Guards | Query Parameters | Description |
|---|---|---|---|---|
| `GET` | `/users/options` | `authGuard` | Optional filters | Lightweight active user picker list for assignment dropdowns |
| `GET` | `/users` | `authGuard`, `requirePermission('USER_VIEW')` | `?page=1&limit=10&search=&role_id=&function_id=&status=` | List users with filtering, sorting, & search |
| `POST` | `/users` | `authGuard`, `requirePermission('USER_CREATE')` | None | Create new user account (defaults to `status = 'ACTIVE'`) |
| `GET` | `/users/:userId` | `authGuard`, `requirePermission('USER_VIEW')` | None | Get specific user account profile |
| `PUT` | `/users/:userId` | `authGuard`, `requirePermission('USER_UPDATE')` | None | Update user profile, division, role, or `ACTIVE`/`INACTIVE` status |
| `POST` | `/users/:userId/applications` | `authGuard`, `requirePermission('USER_UPDATE')` | None | Sync user's assigned applications (`user_applications`) |
| `DELETE` | `/users/:userId` | `authGuard`, `requirePermission('USER_DELETE')` | None | Deactivate or delete user account |
| `GET` | `/roles/permissions` | `authGuard`, `requirePermission('ROLE_VIEW')` | None | Fetch the 39 active master permissions catalog |
| `GET` | `/roles` | `authGuard`, `requirePermission('ROLE_VIEW')` | None | List roles and granted permissions |
| `POST` | `/roles` | `authGuard`, `requirePermission('ROLE_CREATE')` | None | Create custom enterprise role (Unified All-in-One) |
| `GET` | `/roles/:roleId` | `authGuard`, `requirePermission('ROLE_VIEW')` | None | Get role details with currently mapped permissions |
| `PUT` | `/roles/:roleId` | `authGuard`, `requirePermission('ROLE_UPDATE')` | None | Update role metadata & permissions simultaneously |
| `PUT` | `/roles/:roleId/permissions` | `authGuard`, `requirePermission('ROLE_UPDATE_PERMISSIONS')` | None | Dynamically mutate role permissions (`PermissionCache.refresh()` post-commit) |
| `DELETE` | `/roles/:roleId` | `authGuard`, `requirePermission('ROLE_DELETE')` | None | Delete custom enterprise role |

### 10.8. AI Knowledge Assistant (`/api/v1/ai`)
| Method | Route | Guards | Rate Limit | Description |
|---|---|---|---|---|
| `POST` | `/ai/chat` | `authGuard` | `aiChatLimiter` | Stream AI response with numbered citations `[1]`, `[2]` via SSE (`text/event-stream`). Strict RBAC vector filtering |
| `POST` | `/ai/reindex` | `authGuard`, `requireSuperAdmin` | `aiReindexLimiter` | Reindex all active `PUBLISHED` versions + `PLATFORM_GUIDE` chunks globally (`ROLE_SUPER_ADMIN` only) |
| `POST` | `/ai/reindex/:appId` | `authGuard`, `requireResourceAccess('application')`, `requirePermission('APPLICATION_UPDATE')` | `aiReindexLimiter` | Enqueue active `PUBLISHED` version of a specific application for vector indexing |

---

## 11. Developer CLI Runbook & Scripts

Standard commands executed in `d:\Magang\KMS\backend`:

```bash
# 1. Install dependencies
npm install

# 2. Generate Prisma Client
npx prisma generate

# 3. Run database migrations (creates 26 tables in MySQL)
npx prisma migrate dev --name init_kms_v2

# 4. Seed database (Super Admin, Roles, Master Permissions)
npx prisma db seed

# 5. Start development server (with hot reload via tsx)
npm run dev

# 6. Type-check & build for production
npm run build

# 7. Start production server
npm run start
```

---

## 12. Hybrid RAG AI Assistant Architecture & Ingestion Pipeline

### 12.1. Dual-Pipeline Overview
1. **Ingestion Pipeline (Write Path):** Triggered asynchronously on version transition to `PUBLISHED` in `ApprovalService` (or via manual re-index). Serializes 10 documentation sections from MySQL, parses attached files (`.pdf` via `unpdf`, `.docx` via `mammoth`), and indexes official `PLATFORM_GUIDE` documents. Chunks text with overlap, batches embeddings (default `gemini-embedding-001`), and executes an atomic *Delete-Then-Insert* in LanceDB.
2. **Retrieval & Generation Pipeline (Read Path):** Resolves authorized `app_id`s for `req.user` via `ResourceScopeHelper`. Searches LanceDB with `.where("app_id IN (...)")`, merges role-filtered `PLATFORM_GUIDE` chunks, applies adaptive cosine similarity threshold (**`>= 0.40`** with cloud embeddings / **`>= 0.05`** with local fallback), feeds top chunks into a 3-layer XML-sandboxed prompt, and streams via SSE using the configured `AI_PROVIDER` (`gemini` default `gemini-2.5-flash` | `openrouter` | `local`).

### 12.2. Vector Storage Table Schema (`kms_knowledge_chunks`)
Located at `./storage/vectors` via `@lancedb/lancedb`:
- `id`: `VARCHAR(36)` (Chunk UUID)
- `vector`: `FLOAT32[N]` (Embedding vector)
- `text`: `TEXT` (Chunk text with Contextual Header)
- `project_id`, `app_id`, `app_name`, `version_id`, `version_number`: Entity metadata
- `source_type` / `reference_type`: `'SECTION' | 'DOCUMENT' | 'PLATFORM_GUIDE'`
- `section_tab`: Tab discriminator (`'about' | 'information' | 'links' | 'roles' | 'features' | 'architecture' | 'tech_stacks' | 'history' | 'team' | 'documents'`) or route path for `PLATFORM_GUIDE`
- `document_id`: Document UUID if attachment, allowed roles CSV if `PLATFORM_GUIDE`, or empty string
- `source_label`: Display label for citation cards

### 12.3. Safety Guardrails & Resilience
- **Adaptive Similarity Score Gate:** `AiRagHelper.getSimilarityThreshold()` returns `0.40` when `GEMINI_API_KEY` is configured (cloud embeddings) and `0.05` for local fallback. Queries below threshold are refused politely without invoking the LLM.
- **Mixed-Intent Separation:** System prompt answers KMS questions from context and rejects external coding requests.
- **Sequential Ingestion Queue:** In-memory FIFO worker with deduplication and cooldown prevents memory spikes and API rate limiting.
- **Role- & RBAC-Scoped Cache:** In-memory LRU cache (TTL 15 min, max 200 entries) keyed by `SHA256(normalizedQuery || ROLE:${roleCode}|SCOPE:${sortedAllowedAppIds | ALL})` via `AiQueryCache.buildKey`. Live RBAC/permission inquiries bypass the cache so DB role edits reflect immediately.
- **Multi-Provider Support:** Configured via `AI_PROVIDER` (`gemini` | `openrouter` | `local`), `AI_CHAT_MODEL` (default `gemini-2.5-flash`), `AI_EMBEDDING_MODEL` (default `gemini-embedding-001`), and `OPENROUTER_BASE_URL`.
- **JSONL Observability:** Logs all queries, scores, and `KNOWLEDGE_GAP` / `BLOCKED_OOT` events to `./storage/logs/ai-audit.jsonl`.
