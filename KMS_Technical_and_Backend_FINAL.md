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
| **Runtime Environment** | Node.js v20+ / v24+ LTS | Deno, Bun, Python, Go | Enterprise stability, LTS predictability |
| **Language** | TypeScript (Strict Mode) | Plain JavaScript, untyped `any` | Compile-time safety and type contracts |
| **Framework** | Express.js (`express` v4/v5) | Fastify, NestJS, Koa, Hono | Minimalist, unopinionated, high observability |
| **Database Engine** | MySQL 8.0+ / MariaDB 10.5+ | PostgreSQL, SQLite, MongoDB | User ecosystem fit (XAMPP / Laragon / Cloud RDS) |
| **Primary Key Standard** | UUID v4 (`VARCHAR(36)`) | Auto-increment `INT`/`BIGINT` | Prevents ID enumeration; enables safe distributed seeding |
| **ORM** | Prisma ORM (`@prisma/client`) | TypeORM, Drizzle, Sequelize, Raw SQL | Type-safe queries, migration tracking, transactions |
| **Authentication** | HttpOnly Secure Cookie + JWT | LocalStorage token, Session Store | Defense-in-depth against XSS and token exfiltration |
| **Password Hashing** | `bcryptjs` (Pure JS) | `argon2` / `bcrypt` (C++ native) | Prevents node-gyp / MSBuild build failures on Windows |
| **Cryptography** | Node.js native `crypto` module | External crypto libraries | Deterministic SHA-256 & HMAC-SHA256 signatures |
| **File Storage** | Local Disk Storage (Entity-First: `./storage/public` & `./storage/private`) | AWS S3, GCS, Cloudinary | Local enterprise compliance, no external cloud dependencies |
| **Vector Store** | LanceDB Embedded (`@lancedb/lancedb` at `./storage/vectors`) | Qdrant Docker, pgvector, Chroma | In-process, ultra-fast (Rust/Arrow), zero Docker/external setup |
| **AI LLM & Embeddings** | Google Gemini API (`@google/genai`: `gemini-embedding-001` & `gemini-3.8-flash`) | LangChain bloat, hardcoded proprietary SDKs | Clean adapter abstraction, deterministic temperature 0.1, SSE streaming |
| **API Documentation** | Swagger UI (`swagger-ui-express`, `yamljs`) | Manual HTML docs, Postman collections | Standardized OpenAPI specification mounted at `/api-docs` |

---

## 2. Visual Entity Relationship Diagram (Mermaid ERD)

The KMS database consists of **24 distinct physical tables**. The Virtual Mindmap has **NO physical table**; it is a derived view aggregated dynamically from sections 4, 5, 7, and 10.

```mermaid
erDiagram
    functions ||--o{ projects : "contains"
    functions ||--o{ users : "employs"
    roles ||--o{ users : "assigned_to"
    roles ||--o{ role_permissions : "granted"
    permissions ||--o{ role_permissions : "includes"
    users ||--o{ user_applications : "assigned_to"
    applications ||--o{ user_applications : "manages"
    projects ||--o{ applications : "contains"
    applications ||--o{ application_versions : "versions"
    application_versions ||--o{ version_approval_logs : "audit_trail"
    users ||--o{ version_approval_logs : "approves"

    application_versions ||--o| application_about : "has_one"
    application_versions ||--o| application_information : "has_one"
    application_versions ||--o{ application_links : "has_many"
    application_versions ||--o{ application_roles : "defines"
    application_versions ||--o{ application_features : "provides"
    application_features ||--o{ application_features : "sub_features"
    application_roles ||--o{ role_feature_access : "allowed"
    application_features ||--o{ role_feature_access : "accessed_by"
    application_features ||--o{ feature_flows : "has_flows"
    application_features ||--o{ feature_screens : "has_screens"
    application_versions ||--o{ application_architecture_layers : "layered_by"
    application_versions ||--o{ application_technology_stack : "built_with"
    application_versions ||--o{ application_development_history : "logs_history"
    application_versions ||--o{ application_team_developers : "developed_by"
    application_versions ||--o{ application_documents : "attaches"
```

---

## 3. Complete 24-Table Data Dictionary (MySQL 8.0+ Optimized)

All timestamps use `DATETIME(3)` with default `CURRENT_TIMESTAMP(3)`. All IDs use UUIDv4 `VARCHAR(36)`.

### 3.1. Core Organizational & Governance Tables

#### 1. `functions` (Division Master)
| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| `id` | `VARCHAR(36)` | PRIMARY KEY | Unique UUID v4 |
| `name` | `VARCHAR(150)` | NOT NULL | Function name (e.g., "IT Digital Development") |
| `code` | `VARCHAR(50)` | NOT NULL, UNIQUE | Identifier code (e.g., "IT-DIGITAL") |
| `description` | `TEXT` | NULL | Overview and organizational scope |
| `created_at` | `DATETIME(3)` | NOT NULL, DEFAULT NOW | Timestamp created |
| `updated_at` | `DATETIME(3)` | NOT NULL, DEFAULT NOW | Timestamp updated |

#### 2. `projects` (Project Initiative Master)
| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| `id` | `VARCHAR(36)` | PRIMARY KEY | Unique UUID v4 |
| `function_id` | `VARCHAR(36)` | NOT NULL, FK(`functions.id`) | Owning division |
| `name` | `VARCHAR(200)` | NOT NULL | Project name |
| `code` | `VARCHAR(50)` | NOT NULL, UNIQUE | Unique project code (e.g., "PRJ-KMS") |
| `description` | `TEXT` | NULL | Project objective |
| `status` | `VARCHAR(50)` | NOT NULL, DEFAULT 'ACTIVE' | `ACTIVE`, `ON_HOLD`, `ARCHIVED` |
| `created_at` | `DATETIME(3)` | NOT NULL, DEFAULT NOW | Timestamp created |
| `updated_at` | `DATETIME(3)` | NOT NULL, DEFAULT NOW | Timestamp updated |

#### 3. `applications` (Application Master Entity)
| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| `id` | `VARCHAR(36)` | PRIMARY KEY | Unique UUID v4 |
| `project_id` | `VARCHAR(36)` | NOT NULL, FK(`projects.id`) | Parent project |
| `application_name` | `VARCHAR(150)` | NOT NULL | Official application name |
| `application_type` | `VARCHAR(50)` | NOT NULL | `WEB_APPLICATION`, `MOBILE_APPLICATION`, `BACKEND_SERVICE`, `INTEGRATION_SYSTEM` |
| `pic_id` | `VARCHAR(36)` | NULL, FK(`users.id`) | Single Responsible Lead Developer / Submitter |
| `approval_tier_target` | `VARCHAR(30)` | NOT NULL, DEFAULT 'PIC_PROJECT' | Publishing target: `PIC`, `PIC_PROJECT`, `MANAGER`, `VP` |
| `description` | `TEXT` | NULL | High-level application summary |
| `development_status` | `VARCHAR(30)` | NOT NULL, DEFAULT 'DEVELOPMENT' | `DEVELOPMENT`, `PRODUCTION`, `MAINTENANCE`, `DEPRECATED` |
| `image_url` | `VARCHAR(255)` | NULL | Relative path to uploaded application icon |
| `created_at` | `DATETIME(3)` | NOT NULL, DEFAULT NOW | Timestamp created |
| `updated_at` | `DATETIME(3)` | NOT NULL, DEFAULT NOW | Timestamp updated |

#### 4. `application_versions` (Version Snapshot Container)
| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| `id` | `VARCHAR(36)` | PRIMARY KEY | Unique UUID v4 |
| `application_id` | `VARCHAR(36)` | NOT NULL, FK(`applications.id`) | Parent application |
| `version_number` | `VARCHAR(30)` | NOT NULL | Semantic version string (e.g., "1.0.0", "1.1.0") |
| `status` | `VARCHAR(30)` | NOT NULL, DEFAULT 'DRAFT' | `DRAFT`, `IN_REVIEW`, `PUBLISHED`, `REJECTED` |
| `is_active` | `BOOLEAN` | NOT NULL, DEFAULT FALSE | `true` only for the single active published version |
| `change_note` | `TEXT` | NULL | Changelog and release summary |
| `created_by` | `VARCHAR(36)` | NOT NULL, FK(`users.id`) | Creator user ID |
| `created_at` | `DATETIME(3)` | NOT NULL, DEFAULT NOW | Timestamp created |
| `updated_at` | `DATETIME(3)` | NOT NULL, DEFAULT NOW | Timestamp updated |

---

### 3.2. RBAC & Resource Assignment Tables

#### 5. `roles` (System Role Definitions)
| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| `id` | `VARCHAR(36)` | PRIMARY KEY | Unique UUID v4 |
| `name` | `VARCHAR(100)` | NOT NULL | Role display name |
| `role_code` | `VARCHAR(50)` | NOT NULL, UNIQUE | Unique code: `ROLE_SUPER_ADMIN`, `ROLE_VP`, `ROLE_MANAGER`, `ROLE_PIC_PROJECT`, `ROLE_DEVELOPER` |
| `description` | `TEXT` | NULL | Role scope explanation |
| `created_at` | `DATETIME(3)` | NOT NULL, DEFAULT NOW | Timestamp created |
| `updated_at` | `DATETIME(3)` | NOT NULL, DEFAULT NOW | Timestamp updated |

#### 6. `permissions` (Granular Master Permissions)
| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| `id` | `VARCHAR(36)` | PRIMARY KEY | Unique UUID v4 |
| `name` | `VARCHAR(100)` | NOT NULL | Human-readable name |
| `permission_code` | `VARCHAR(100)` | NOT NULL, UNIQUE | Code: e.g. `FUNCTION_CREATE`, `VERSION_PUBLISH` |
| `module_group` | `VARCHAR(50)` | NOT NULL | `FUNCTION`, `PROJECT`, `APPLICATION`, `VERSION`, `APPROVAL`, `RBAC` |
| `description` | `TEXT` | NULL | Permission intent |
| `created_at` | `DATETIME(3)` | NOT NULL, DEFAULT NOW | Timestamp created |

#### 7. `role_permissions` (Pivot: Role to Permission)
| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| `id` | `VARCHAR(36)` | PRIMARY KEY | Unique UUID v4 |
| `role_id` | `VARCHAR(36)` | NOT NULL, FK(`roles.id`) | Target role |
| `permission_id` | `VARCHAR(36)` | NOT NULL, FK(`permissions.id`) | Granted permission |
| `created_at` | `DATETIME(3)` | NOT NULL, DEFAULT NOW | Timestamp created |

#### 8. `users` (User Accounts)
| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| `id` | `VARCHAR(36)` | PRIMARY KEY | Unique UUID v4 |
| `function_id` | `VARCHAR(36)` | NOT NULL, FK(`functions.id`) | Home division |
| `role_id` | `VARCHAR(36)` | NOT NULL, FK(`roles.id`) | Assigned RBAC role |
| `full_name` | `VARCHAR(150)` | NOT NULL | User's full name |
| `email` | `VARCHAR(150)` | NOT NULL, UNIQUE | Corporate email address |
| `password_hash` | `VARCHAR(255)` | NOT NULL | Pure JS `bcryptjs` hash |
| `is_active` | `BOOLEAN` | NOT NULL, DEFAULT TRUE | Account state |
| `created_at` | `DATETIME(3)` | NOT NULL, DEFAULT NOW | Timestamp created |
| `updated_at` | `DATETIME(3)` | NOT NULL, DEFAULT NOW | Timestamp updated |

#### 9. `user_applications` (Pivot: Application Resource Scope)
| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| `id` | `VARCHAR(36)` | PRIMARY KEY | Unique UUID v4 |
| `user_id` | `VARCHAR(36)` | NOT NULL, FK(`users.id`) | Assigned user |
| `application_id` | `VARCHAR(36)` | NOT NULL, FK(`applications.id`) | Assigned application |
| `created_at` | `DATETIME(3)` | NOT NULL, DEFAULT NOW | Timestamp created |

---

### 3.3. Approval Engine & Cryptographic Audit Table

#### 11. `version_approval_logs` (Sequential Approvals & Audit Trail)
| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| `id` | `VARCHAR(36)` | PRIMARY KEY | Unique UUID v4 |
| `version_id` | `VARCHAR(36)` | NOT NULL, FK(`application_versions.id`) | Target version |
| `approver_id` | `VARCHAR(36)` | NOT NULL, FK(`users.id`) | User performing action |
| `approval_tier` | `VARCHAR(50)` | NOT NULL | `PIC`, `PIC_PROJECT`, `MANAGER`, `VP` |
| `action` | `VARCHAR(50)` | NOT NULL | `APPROVED`, `REJECTED` |
| `approval_code` | `VARCHAR(100)` | NOT NULL, UNIQUE | Generated audit code: `APV-YYYYMMDD-UUID` |
| `content_hash` | `VARCHAR(64)` | NOT NULL | SHA-256 hash of canonical snapshot |
| `signature_hash` | `VARCHAR(128)` | NOT NULL | HMAC-SHA256 signature using `APP_CRYPTO_SECRET` |
| `notes` | `TEXT` | NULL | Approver comments or rejection reasons |
| `ip_address` | `VARCHAR(45)` | NOT NULL | Client IP address for non-repudiation |
| `user_agent` | `TEXT` | NOT NULL | Client user agent string |
| `created_at` | `DATETIME(3)` | NOT NULL, DEFAULT NOW | Timestamp signed |

---

### 3.4. The 10 Documentation Section Tables (Scoped to `version_id`)

#### 12. `application_about` (Section 1)
| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| `id` | `VARCHAR(36)` | PRIMARY KEY | Unique UUID v4 |
| `version_id` | `VARCHAR(36)` | NOT NULL, UNIQUE, FK(`application_versions.id`) | Scoped version |
| `summary` | `TEXT` | NOT NULL | Executive summary |
| `business_value` | `TEXT` | NULL | Expected business benefits |
| `scope_included` | `TEXT` | NULL | In-scope functional boundaries |
| `scope_excluded` | `TEXT` | NULL | Out-of-scope boundaries |
| `created_at` | `DATETIME(3)` | NOT NULL, DEFAULT NOW | Timestamp created |
| `updated_at` | `DATETIME(3)` | NOT NULL, DEFAULT NOW | Timestamp updated |

#### 13. `application_information` (Section 2)
| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| `id` | `VARCHAR(36)` | PRIMARY KEY | Unique UUID v4 |
| `version_id` | `VARCHAR(36)` | NOT NULL, UNIQUE, FK(`application_versions.id`) | Scoped version |
| `repo_url` | `VARCHAR(255)` | NULL | Git repository URL |
| `host_type` | `VARCHAR(100)` | NULL | Hosting model (On-Premise, AWS, Azure, GCP) |
| `server_ip` | `VARCHAR(100)` | NULL | Server IP or hostname |
| `database_type` | `VARCHAR(100)` | NULL | Engine type (e.g., MySQL 8.0) |
| `database_host` | `VARCHAR(100)` | NULL | Database host address |
| `database_name` | `VARCHAR(100)` | NULL | Physical schema name |
| `app_port` | `INT` | NULL | Network application port |
| `environment` | `VARCHAR(50)` | NOT NULL, DEFAULT 'DEV' | `DEV`, `STAGING`, `PROD` |
| `created_at` | `DATETIME(3)` | NOT NULL, DEFAULT NOW | Timestamp created |
| `updated_at` | `DATETIME(3)` | NOT NULL, DEFAULT NOW | Timestamp updated |

#### 14. `application_links` (Section 3)
| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| `id` | `VARCHAR(36)` | PRIMARY KEY | Unique UUID v4 |
| `version_id` | `VARCHAR(36)` | NOT NULL, FK(`application_versions.id`) | Scoped version |
| `title` | `VARCHAR(150)` | NOT NULL | Link title (e.g., "Figma Design") |
| `url` | `VARCHAR(500)` | NOT NULL | Target destination URL |
| `link_type` | `VARCHAR(50)` | NOT NULL | `FIGMA`, `SWAGGER`, `POSTMAN`, `CI_CD`, `PRODUCTION`, `DOCUMENTATION` |
| `created_at` | `DATETIME(3)` | NOT NULL, DEFAULT NOW | Timestamp created |

#### 15. `application_roles` (Section 4 — Mindmap Branch: Users)
| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| `id` | `VARCHAR(36)` | PRIMARY KEY | Unique UUID v4 |
| `version_id` | `VARCHAR(36)` | NOT NULL, FK(`application_versions.id`) | Scoped version |
| `role_name` | `VARCHAR(100)` | NOT NULL | Functional actor name |
| `description` | `TEXT` | NULL | Responsibilities and capabilities |
| `created_at` | `DATETIME(3)` | NOT NULL, DEFAULT NOW | Timestamp created |

#### 16. `application_features` (Section 5 — Mindmap Branch: Features)
| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| `id` | `VARCHAR(36)` | PRIMARY KEY | Unique UUID v4 |
| `version_id` | `VARCHAR(36)` | NOT NULL, FK(`application_versions.id`) | Scoped version |
| `parent_id` | `VARCHAR(36)` | NULL, FK(`application_features.id`) | Parent feature ID (Self-relation) |
| `feature_name` | `VARCHAR(150)` | NOT NULL | Feature title |
| `description` | `TEXT` | NULL | Functional behavior and specs |
| `complexity` | `VARCHAR(50)` | NOT NULL, DEFAULT 'MEDIUM' | `LOW`, `MEDIUM`, `HIGH` |
| `created_at` | `DATETIME(3)` | NOT NULL, DEFAULT NOW | Timestamp created |

#### 17. `role_feature_access` (Sub-Section 5.1 — Access Matrix)
| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| `id` | `VARCHAR(36)` | PRIMARY KEY | Unique UUID v4 |
| `role_id` | `VARCHAR(36)` | NOT NULL, FK(`application_roles.id`) | Functional role |
| `feature_id` | `VARCHAR(36)` | NOT NULL, FK(`application_features.id`) | Feature accessible |
| `can_access` | `BOOLEAN` | NOT NULL, DEFAULT TRUE | Access flag |
| `created_at` | `DATETIME(3)` | NOT NULL, DEFAULT NOW | Timestamp created |

#### 18. `feature_flows` (Sub-Section 5.2 — Business Flows)
| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| `id` | `VARCHAR(36)` | PRIMARY KEY | Unique UUID v4 |
| `feature_id` | `VARCHAR(36)` | NOT NULL, FK(`application_features.id`) | Target feature |
| `step_order` | `INT` | NOT NULL | Sequential execution order |
| `title` | `VARCHAR(150)` | NOT NULL | Step title |
| `description` | `TEXT` | NOT NULL | Flow logic details |
| `created_at` | `DATETIME(3)` | NOT NULL, DEFAULT NOW | Timestamp created |

#### 19. `feature_screens` (Sub-Section 5.3 — Screen Mockups)
| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| `id` | `VARCHAR(36)` | PRIMARY KEY | Unique UUID v4 |
| `feature_id` | `VARCHAR(36)` | NOT NULL, FK(`application_features.id`) | Target feature |
| `screen_name` | `VARCHAR(150)` | NOT NULL | Screen identifier |
| `screen_url` | `VARCHAR(500)` | NOT NULL | URL or path to mockup image |
| `description` | `TEXT` | NULL | Screen layout notes |
| `created_at` | `DATETIME(3)` | NOT NULL, DEFAULT NOW | Timestamp created |

#### 20. `application_architecture_layers` (Section 6)
| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| `id` | `VARCHAR(36)` | PRIMARY KEY | Unique UUID v4 |
| `version_id` | `VARCHAR(36)` | NOT NULL, FK(`application_versions.id`) | Scoped version |
| `layer_order` | `INT` | NOT NULL | Architectural tier order |
| `layer_name` | `VARCHAR(100)` | NOT NULL | Layer name (e.g. Presentation, Data Layer) |
| `description` | `TEXT` | NULL | Layer responsibilities |
| `technology_used` | `VARCHAR(200)` | NULL | Technologies employed in layer |
| `created_at` | `DATETIME(3)` | NOT NULL, DEFAULT NOW | Timestamp created |

#### 21. `application_technology_stack` (Section 7 — Mindmap Branch: Technology)
| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| `id` | `VARCHAR(36)` | PRIMARY KEY | Unique UUID v4 |
| `version_id` | `VARCHAR(36)` | NOT NULL, FK(`application_versions.id`) | Scoped version |
| `tech_category` | `VARCHAR(50)` | NOT NULL | `LANGUAGE`, `FRAMEWORK`, `DATABASE`, `CACHE`, `DEVOPS`, `SECURITY` |
| `tech_name` | `VARCHAR(100)` | NOT NULL | Technology name (e.g. TypeScript, Express) |
| `version_string` | `VARCHAR(50)` | NULL | Semantic version (e.g. "5.4.2") |
| `purpose` | `TEXT` | NULL | Architectural role |
| `created_at` | `DATETIME(3)` | NOT NULL, DEFAULT NOW | Timestamp created |

#### 22. `application_development_history` (Section 8)
| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| `id` | `VARCHAR(36)` | PRIMARY KEY | Unique UUID v4 |
| `version_id` | `VARCHAR(36)` | NOT NULL, FK(`application_versions.id`) | Scoped version |
| `event_date` | `DATETIME(3)` | NOT NULL | Timestamp of event |
| `title` | `VARCHAR(200)` | NOT NULL | Event title |
| `description` | `TEXT` | NOT NULL | Technical details |
| `category` | `VARCHAR(50)` | NOT NULL | `FEATURE_RELEASE`, `BUGFIX`, `INFRASTRUCTURE_MIGRATION`, `SECURITY_PATCH` |
| `created_at` | `DATETIME(3)` | NOT NULL, DEFAULT NOW | Timestamp created |

#### 23. `application_team_developers` (Section 9)
| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| `id` | `VARCHAR(36)` | PRIMARY KEY | Unique UUID v4 |
| `version_id` | `VARCHAR(36)` | NOT NULL, FK(`application_versions.id`) | Scoped version |
| `user_id` | `VARCHAR(36)` | NULL, FK(`users.id`) | Optional internal user reference |
| `full_name` | `VARCHAR(150)` | NOT NULL | Developer full name |
| `role_title` | `VARCHAR(100)` | NOT NULL | Technical role (Tech Lead, Senior Backend, etc.) |
| `email` | `VARCHAR(150)` | NULL | Contact email |
| `created_at` | `DATETIME(3)` | NOT NULL, DEFAULT NOW | Timestamp created |

#### 24. `application_documents` (Section 10 — Mindmap Branch: Documents)
| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| `id` | `VARCHAR(36)` | PRIMARY KEY | Unique UUID v4 |
| `version_id` | `VARCHAR(36)` | NOT NULL, FK(`application_versions.id`) | Scoped version |
| `document_type` | `VARCHAR(50)` | NOT NULL | `BRD`, `FSD`, `SOP`, `USER_MANUAL`, `ARCHITECTURE_DIAGRAM` |
| `file_name` | `VARCHAR(255)` | NOT NULL | Original uploaded filename |
| `file_path` | `VARCHAR(500)` | NOT NULL | Physical disk storage path |
| `file_size_bytes` | `BIGINT` | NOT NULL | Physical file size in bytes |
| `mime_type` | `VARCHAR(100)` | NOT NULL | MIME content type |
| `file_hash` | `VARCHAR(64)` | NOT NULL | SHA-256 file stream checksum |
| `created_at` | `DATETIME(3)` | NOT NULL, DEFAULT NOW | Timestamp created |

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
  release_notes         String?                           @db.Text
  status                VersionStatus                     @default(DRAFT)
  is_active             Boolean                           @default(false)
  published_at          DateTime?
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
      { name: { contains: params.search } },
      { app_code: { contains: params.search } },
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
        project: { select: { id: true, name: true, code: true } },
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

### 7.1. Guard 1: Authentication Guard (`src/middlewares/auth.middleware.ts`)
Validates the HttpOnly cookie `kms_token` and extracts the session.

```typescript
import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { ApiResponse } from '../utils/api-response';

export interface UserSession {
  userId: string;
  email: string;
  roleId: string;
  roleCode: string;
  functionId: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: UserSession;
    }
  }
}

export function authGuard(req: Request, res: Response, next: NextFunction) {
  const token = req.cookies?.kms_token;

  if (!token) {
    return ApiResponse.error(res, 'Authentication required. No session cookie found.', 'UNAUTHORIZED', 401);
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET!) as UserSession;
    req.user = decoded;
    next();
  } catch (err) {
    return ApiResponse.error(res, 'Invalid or expired session token.', 'INVALID_TOKEN', 401);
  }
}
```

### 7.2. Guard 2: Permission Guard (`src/middlewares/permission.middleware.ts`)
Enforces Action-Level PBAC with **0 ms DB latency** via In-Memory `PermissionCache`. `ROLE_SUPER_ADMIN` programmatic bypass.

```typescript
import { Request, Response, NextFunction } from 'express';
import PermissionCache from '../utils/permission-cache';
import { ApiResponse } from '../utils/api-response';

export function requirePermission(permissionCode: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return ApiResponse.error(res, 'Unauthorized.', 'UNAUTHORIZED', 401);
    }

    // 1. Super Admin Programmatic Bypass
    if (req.user.roleCode === 'ROLE_SUPER_ADMIN') {
      return next();
    }

    // 2. High-Performance In-Memory Check (0 ms DB Latency)
    const hasPermission = PermissionCache.hasPermission(req.user.roleId, permissionCode);
    if (!hasPermission) {
      return ApiResponse.error(res, 'Access denied. Missing required permission.', 'FORBIDDEN', 403);
    }

    next();
  };
}
```

### 7.3. Guard 3: Resource Access Guard (`src/middlewares/resource.middleware.ts`)
Enforces 4-Tier Hierarchical Resource Scoping: VP $\rightarrow$ Manager $\rightarrow$ PIC Project $\rightarrow$ PIC.

```typescript
import { Request, Response, NextFunction } from 'express';
import { prisma } from '../config/database';
import { ApiResponse } from '../utils/api-response';

export function requireResourceAccess(targetType: 'project' | 'application') {
  return async (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) return ApiResponse.error(res, 'Unauthorized.', 'UNAUTHORIZED', 401);

    const { userId, roleCode, functionId } = req.user;

    // 1. Super Admin & VP Bypass (Cross-function & cross-project)
    if (roleCode === 'ROLE_SUPER_ADMIN' || roleCode === 'ROLE_VP') {
      return next();
    }

    // ==========================================
    // RESOURCE SCOPE: APPLICATION
    // ==========================================
    if (targetType === 'application') {
      const appId = req.params.appId;
      if (!appId) return ApiResponse.error(res, 'Application ID missing.', 'BAD_REQUEST', 400);

      const app = await prisma.applications.findUnique({
        where: { id: appId },
        select: { id: true, project_id: true, project: { select: { function_id: true } } }
      });

      if (!app) return ApiResponse.error(res, 'Application not found.', 'NOT_FOUND', 404);

      // 2. Manager Rule: Unlocks all applications inside their own Division/Function
      if (roleCode === 'ROLE_MANAGER') {
        if (app.project.function_id === functionId) return next();
        return ApiResponse.error(res, 'Application does not belong to your division.', 'FORBIDDEN_RESOURCE', 403);
      }

      // 3. Project Structural Leaders (PIC Project / Manager / VP of parent project)
      if (app.project.pic_project_id === userId || app.project.manager_id === userId || app.project.vp_id === userId) return next();

      // 4. Contextual PIC or Application Member Rule
      if (app.pic_id === userId) return next();
      const appAssignment = await prisma.user_applications.findUnique({
        where: { user_id_application_id: { user_id: userId, application_id: appId } }
      });
      if (appAssignment) return next();

      return ApiResponse.error(res, 'You do not have access to this application.', 'FORBIDDEN_RESOURCE', 403);
    }

    // ==========================================
    // RESOURCE SCOPE: PROJECT
    // ==========================================
    if (targetType === 'project') {
      const projectId = req.params.projectId;
      if (!projectId) return ApiResponse.error(res, 'Project ID missing.', 'BAD_REQUEST', 400);

      const project = await prisma.projects.findUnique({
        where: { id: projectId },
        select: { id: true, function_id: true, pic_project_id: true, manager_id: true, vp_id: true }
      });

      if (!project) return ApiResponse.error(res, 'Project not found.', 'NOT_FOUND', 404);

      // 2. Manager Rule: Unlocks all projects inside their own Division/Function
      if (roleCode === 'ROLE_MANAGER') {
        if (project.function_id === functionId) return next();
        return ApiResponse.error(res, 'Project does not belong to your division.', 'FORBIDDEN_RESOURCE', 403);
      }

      // 3. Project Structural Leader Rule
      if (project.pic_project_id === userId || project.manager_id === userId || project.vp_id === userId) return next();

      // 4. Application PIC / Member Rule (automatic parent project visibility)
      const hasAppInProject = await prisma.applications.findFirst({
        where: { project_id: projectId, OR: [{ pic_id: userId }, { members: { some: { user_id: userId } } }] },
        select: { id: true }
      });
      if (hasAppInProject) return next();

      return ApiResponse.error(res, 'You do not have access to this project.', 'FORBIDDEN_RESOURCE', 403);
    }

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
| **`ROLE_PIC_PROJECT`** | `PROJECT_VIEW`, `APPLICATION_CREATE`, `APPLICATION_UPDATE`, `APPLICATION_ASSIGN_USER`, `VERSION_*`, `APPROVAL_VIEW_LOGS`, `APPROVAL_VERIFY_INTEGRITY`, `DOC_SECTION_*` | **Project View-Only (`PROJECT_VIEW`)**; cannot create projects or move outside own division. Manages child applications under assigned projects. Tier 2 Approver (when assigned to `projects.pic_project_id`). |
| **`ROLE_DEVELOPER`** | `FUNCTION_VIEW`, `PROJECT_VIEW`, `APPLICATION_VIEW`, `VERSION_VIEW`, `APPROVAL_VIEW_LOGS`, `APPROVAL_VERIFY_INTEGRITY`, `DOC_SECTION_*` | **Project View-Only (`PROJECT_VIEW`)**. Application technical contributor. Assigned members & `applications.pic_id` can submit for review (`can_submit_version`); Tier 1 Approver when `applications.pic_id === userId`. |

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
          is_active: true,
          published_at: new Date()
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
    verification_status: isMatch ? 'INTEGRITY_VERIFIED' : 'DATA_TAMPERED'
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
| `POST` | `/auth/login` | Public | `{ email, password }` | `{ success: true, data: { user } }` + Sets HttpOnly Cookie `kms_token` |
| `POST` | `/auth/logout` | `authGuard` | None | `{ success: true, message: 'Logged out' }` + Clears Cookie |
| `GET` | `/auth/me` | `authGuard` | None | `{ success: true, data: { user, permissions } }` |

### 10.2. Global Unified Omnibox Search (`/api/v1/search`)
| Method | Route | Guards | Query Parameters | Description |
|---|---|---|---|---|
| `GET` | `/search` | `authGuard` | `?q=keyword&limit=5` | Multi-entity instant search (Apps, Projects, Features, Documents) |

### 10.3. Functions & Projects (`/api/v1/functions`, `/api/v1/projects`)
| Method | Route | Guards | Query Parameters | Description |
|---|---|---|---|---|
| `GET` | `/functions` | `authGuard`, `requirePermission('FUNCTION_VIEW')` | `?page=1&limit=10&search=&sortBy=name&sortOrder=asc` | List paginated functions |
| `POST` | `/functions` | `authGuard`, `requirePermission('FUNCTION_CREATE')` | None | Create new division |
| `GET` | `/projects` | `authGuard`, `requirePermission('PROJECT_VIEW')` | `?page=1&limit=10&search=&function_id=&status=&sortBy=created_at&sortOrder=desc` | List scoped projects with pagination & filters |
| `POST` | `/projects` | `authGuard`, `requirePermission('PROJECT_CREATE')` | None | Create new project |

### 10.4. Applications (`/applications`)
| Method | Route | Guards | Query Parameters | Description |
|---|---|---|---|---|
| `GET` | `/applications` | `authGuard`, `requirePermission('APPLICATION_VIEW')` | `?page=1&limit=10&search=&project_id=&application_type=&development_status=&sortBy=created_at&sortOrder=desc` | List accessible applications (4-tier scoped + strict assignment) |
| `POST` | `/applications` | `authGuard`, `requirePermission('APPLICATION_CREATE')` | None | Create application (supports direct logo upload via multipart `icon`), auto-sync PIC to `user_applications`, & auto-init Version `1.0.0` DRAFT in atomic tx |
| `GET` | `/applications/:appId` | `authGuard`, `requirePermission('APPLICATION_VIEW')`, `requireResourceAccess('application')` | None | Get application details, members, & active published version |
| `PUT` | `/applications/:appId` | `authGuard`, `requirePermission('APPLICATION_UPDATE')`, `requireResourceAccess('application')` | None | Update application metadata, development status, or PIC |
| `DELETE` | `/applications/:appId` | `authGuard`, `requirePermission('APPLICATION_DELETE')`, `requireResourceAccess('application')` | None | Delete application (only if no versions or draft only) |
| `POST` | `/applications/:appId/users` | `authGuard`, `requirePermission('APPLICATION_ASSIGN_USER')`, `requireResourceAccess('application')` | None | Assign team members / collaborators to application |
| `DELETE` | `/applications/:appId/users/:userId` | `authGuard`, `requirePermission('APPLICATION_ASSIGN_USER')`, `requireResourceAccess('application')` | None | Remove team member / collaborator from application |
| `POST` | `/applications/:appId/upload-icon` | `authGuard`, `requirePermission('APPLICATION_UPDATE')`, `requireResourceAccess('application')`, `uploadImage('app-icon')` | None | Upload application icon (`storage/public/applications/:appId/icon/`) |

### 10.5. Versions & Approvals (`/applications/:appId/versions`, `/approvals`)
| Method | Route | Guards | Query Parameters | Description |
|---|---|---|---|---|
| `GET` | `/applications/:appId/versions` | `authGuard`, `requirePermission('VERSION_VIEW')`, `requireResourceAccess('application')` | `?page=1&limit=10&status=&search=` | List versions for application |
| `GET` | `/applications/:appId/versions/:versionId` | `authGuard`, `requirePermission('VERSION_VIEW')`, `requireResourceAccess('application')` | None | Get single version metadata & status |
| `POST` | `/applications/:appId/versions` | `authGuard`, `requirePermission('VERSION_CREATE')`, `requireResourceAccess('application')` | None | **Add Version** (Manual SemVer + change note; atomic deep-clone; rejected if existing draft/review active) |
| `POST` | `/applications/:appId/versions/:versionId/submit` | `authGuard`, `requireResourceAccess('application')` | None | Submit draft to `IN_REVIEW` (PIC, Member, PIC Project, or Super Admin; validates 10 sections + approval chain; does NOT auto-approve PIC) |
| `DELETE` | `/applications/:appId/versions/:versionId` | `authGuard`, `requirePermission('VERSION_DELETE')`, `requireResourceAccess('application')` | None | Delete DRAFT version (PUBLISHED versions permanently locked) |
| `GET` | `/approvals/pending` | `authGuard` (chain-scoped) | `?mode=my_turn\|all_in_review&page=1&limit=10` | Approval Inbox (`my_turn` or `Terkait Saya`; Super Admin monitors all `IN_REVIEW` read-only) |
| `GET` | `/approvals` | `authGuard`, `requirePermission('APPROVAL_VIEW_LOGS')` | `?page=1&limit=10&approval_tier=&action=` | View approval audit logs |
| `POST` | `/approvals/:versionId/action` | `authGuard`, `ApprovalHelper.verifyApproverAuthority` | None | Approve or Reject via Strict Assignment (`pic_id` / `pic_project_id` / `manager_id` / `vp_id`; no Super Admin bypass) |
| `GET` | `/approvals/:versionId/verify` | `authGuard`, `requirePermission('APPROVAL_VERIFY_INTEGRITY')` | None | **On-Demand** Cryptographic Verification |
| `GET` | `/applications/:appId/versions/:versionId/mindmap` | `authGuard`, `requirePermission('APPLICATION_VIEW')`, `requireResourceAccess('application')` | None | Derived 4-branch Virtual Mindmap |

### 10.6. Users & RBAC (`/api/v1/users`, `/api/v1/roles`)

*Note: All User and Role management endpoints operate globally and are protected by Guard 1 (`authGuard`) and Guard 2 (`requirePermission`). They do NOT use Guard 3. Access is blocked by default for non-admin roles unless explicitly granted by Super Admin.*

| Method | Route | Guards | Query Parameters | Description |
|---|---|---|---|---|
| `GET` | `/users` | `authGuard`, `requirePermission('USER_VIEW')` | `?page=1&limit=10&search=&role_id=&function_id=&is_active=` | List users with filtering, sorting, & search |
| `POST` | `/users` | `authGuard`, `requirePermission('USER_CREATE')` | None | Create new user account |
| `GET` | `/users/:userId` | `authGuard`, `requirePermission('USER_VIEW')` | None | Get specific user account profile |
| `PUT` | `/users/:userId` | `authGuard`, `requirePermission('USER_UPDATE')` | None | Update user profile, division, role, or status |
| `DELETE` | `/users/:userId` | `authGuard`, `requirePermission('USER_DELETE')` | None | Deactivate or delete user account |
| `GET` | `/roles` | `authGuard`, `requirePermission('ROLE_VIEW')` | None | List roles and granted permissions |
| `POST` | `/roles` | `authGuard`, `requirePermission('ROLE_CREATE')` | None | Create custom enterprise role (Unified All-in-One: accepts name, code, desc, & permission_codes) |
| `GET` | `/roles/:roleId` | `authGuard`, `requirePermission('ROLE_VIEW')` | None | Get role details with currently mapped permissions |
| `PUT` | `/roles/:roleId` | `authGuard`, `requirePermission('ROLE_UPDATE')` | None | Update role name, description, and/or permissions simultaneously (Unified All-in-One) |
| `PUT` | `/roles/:roleId/permissions` | `authGuard`, `requirePermission('ROLE_UPDATE_PERMISSIONS')` | None | Dynamically mutate role permissions (triggers `PermissionCache.refresh()`) |
| `DELETE` | `/roles/:roleId` | `authGuard`, `requirePermission('ROLE_DELETE')` | None | Delete custom enterprise role |

### 10.7. AI Knowledge Assistant (`/api/v1/ai`)

| Method | Route | Guards | Rate Limit | Description |
|---|---|---|---|---|
| `POST` | `/ai/chat` | `authGuard` | 15 req/min | Stream AI response with numbered citations `[1]`, `[2]` via SSE (`text/event-stream`). Strict RBAC vector filtering |
| `POST` | `/ai/reindex` | `authGuard`, `requirePermission('APPLICATION_UPDATE')` | Standard | Enqueue all active `PUBLISHED` versions across the system for background vector indexing |
| `POST` | `/ai/reindex/:appId` | `authGuard`, `requireResourceAccess('application')`, `requirePermission('APPLICATION_UPDATE')` | Standard | Enqueue active `PUBLISHED` version of a specific application for vector indexing |

---

## 11. Developer CLI Runbook & Scripts

Standard commands executed in `d:\Magang\KMS`:

```bash
# 1. Install dependencies
npm install

# 2. Generate Prisma Client
npx prisma generate

# 3. Run database migrations (creates 24 tables in MySQL)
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
1. **Ingestion Pipeline (Write Path):** Triggered asynchronously on version transition to `PUBLISHED` in `ApprovalService` (or via manual re-index). Serializes 10 documentation sections from MySQL and parses attached files (`.pdf` via `unpdf`, `.docx` via `mammoth`), chunks text with overlap, batches embeddings via Google Gemini (`gemini-embedding-001`), and executes an atomic *Delete-Then-Insert* in LanceDB.
2. **Retrieval & Generation Pipeline (Read Path):** Resolves authorized `app_id`s for `req.user` via `ResourceScopeHelper`. Searches LanceDB with `.where("app_id IN (...)")` and cosine similarity threshold (`>= 0.55`). Feeds top chunks into a 3-layer guardrailed prompt and streams the response kata per kata via Server-Sent Events (SSE).

### 12.2. Vector Storage Table Schema (`kms_knowledge_chunks`)
Located at `./storage/vectors` via `@lancedb/lancedb`:
- `id`: `VARCHAR(36)` (Chunk UUID)
- `vector`: `FLOAT32[768]` (Embedding vector)
- `text`: `TEXT` (Chunk text with Contextual Header)
- `project_id`, `app_id`, `app_name`, `version_id`, `version_number`: Entity metadata
- `source_type`: `'SECTION' | 'DOCUMENT'`
- `section_tab`: Tab discriminator (`'about' | 'information' | 'links' | 'roles' | 'features' | 'architecture' | 'tech_stacks' | 'history' | 'team' | 'documents'`)
- `document_id`: Document UUID if attachment (empty if section)
- `source_label`: Display label for citation cards

### 12.3. Safety Guardrails & Resilience
- **Similarity Score Gate:** Queries with maximum similarity `< 0.55` are refused politely without invoking the LLM (zero token wastage).
- **Mixed-Intent Separation:** System prompt answers KMS questions from context and rejects external coding requests.
- **Sequential Ingestion Queue:** In-memory FIFO worker with deduplication and 500 ms cooldown prevents memory spikes and API rate limiting.
- **RBAC-Scoped Cache:** In-memory LRU cache (TTL 15 min) keyed by `SHA256(query + allowedAppIds)`.
- **JSONL Observability:** Logs all queries, scores, and detects `KNOWLEDGE_GAP` to `./storage/logs/ai-audit.jsonl`.
