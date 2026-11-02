# Tech Stack & Architecture Rules

## 1. Project Mission & Core Hierarchy
Knowledge Management System (KMS) backend API organizes enterprise system architecture and documentation across divisions with multi-tier reviews and cryptographic auditability.

```
ORGANIZATION CORE HIERARCHY:
    FUNCTION (Divisi: IT Digital, Finance, HC, dll.)
        │
        ▼ (1:N)
     PROJECT (Container for related applications; assigned to Team Leader, Manager, VP)
        │
        ▼ (1:N)
   APPLICATION (The technical entity; assigned to PIC Lead Developer)
        │
        ▼ (1:N)
APPLICATION VERSION (Snapshot container with Draft -> Review -> Published states)
        │
        ▼
10 DOCUMENTATION SECTIONS (About, Info, Links, Roles, Features, Arch, Tech, History, Team, Docs)
```

---

## 2. Definitive Tech Stack & Runtime Matrix
All code generated for this repository **MUST strictly comply** with the following technology choices. Never introduce unapproved alternatives.

| Layer | Approved Technology | Prohibited Alternatives (DO NOT USE) |
|---|---|---|
| **Runtime** | Node.js v20+ / v24+ | Deno, Bun, Python runtime |
| **Language** | TypeScript (Strict Mode) | Plain JavaScript, untyped `any` |
| **Framework** | Express.js (`express`) | Fastify, NestJS, Koa |
| **Database** | MySQL 8.0+ / MariaDB (UUID v4) | PostgreSQL, SQLite, MongoDB |
| **ORM** | Prisma ORM (`@prisma/client`) | TypeORM, Drizzle, Sequelize, Raw SQL |
| **Authentication** | HttpOnly Secure Cookies (`cookie-parser`, `jsonwebtoken`) | LocalStorage token, Session Store, Passport |
| **Password Hashing** | `bcryptjs` (Pure JS) | `argon2` / `bcrypt` (C++ native compilation fails on Windows) |
| **Cryptography** | Node.js built-in `crypto` module | External crypto libraries |
| **File Upload** | `multer` (Local Disk Storage) | Cloud S3 / GCS buckets |
| **API Docs** | Swagger UI (`swagger-ui-express`, `yamljs`) | Manual HTML docs |

### Required `.env` Variable Structure
```env
PORT=5000
NODE_ENV=development
DATABASE_URL="mysql://root:@localhost:3306/kms_db"

# Security & Crypto Keys
JWT_SECRET="kms-jwt-production-secret-2026-secure-key"
JWT_EXPIRES_IN="1d"
APP_CRYPTO_SECRET="kms-tamper-evident-hmac-sha256-secret-key"

# Storage Configuration
UPLOAD_DIR="./storage/documents"
MAX_FILE_SIZE_MB=25

# CORS Configuration
CLIENT_URL="http://localhost:3000"
```

---

## 3. Strict Directory Structure, Layer Separation & Path Alias (`@/*`) Rules
Every new file created **MUST** follow this exact directory layout and **MUST** use `@/*` TypeScript path aliases (never use relative `./` or `../` imports inside `src/`).

```text
d:\Magang\KMS\
├── .agents/
│   ├── rules/                         # Modular architectural & clean code directives
│   ├── skills/                        # Specialized runbooks & implementation skills
│   └── scripts/
│       └── resolve-paths.js           # Post-build @/* path alias resolver for dist/
├── prisma/
│   ├── schema.prisma                  # Definitive 23-table Prisma schema (including notifications)
│   └── seed.ts                        # Seed: Master Permissions, Roles, & Initial Users
├── storage/
│   ├── public/                        # Public assets (project banners, app icons, flows, screens)
│   └── private/                       # Protected documents (served via guarded download stream)
├── src/
│   ├── config/
│   │   ├── database.ts                # Exported PrismaClient singleton
│   │   ├── env.ts                     # Validated environment variables
│   │   ├── storage.ts                 # Multer hybrid public/private storage engine
│   │   └── swagger.ts                 # OpenAPI 3.0 interactive specification (/api-docs)
│   ├── constants/
│   │   ├── permissions.ts             # Master permission code constants
│   │   └── status.ts                  # Enums: VersionStatus, ApprovalTier, SystemRoles, UserStatus
│   ├── controllers/                   # Thin HTTP Request Parsing & Response Formatting (<40 lines)
│   ├── helpers/                       # Shared/Heavy Business Sub-Routines (Keep Services Slim!)
│   │   ├── approval.helper.ts         # Multi-tier approval sequence & authority helpers
│   │   ├── version.helper.ts          # Immutability pre-checks & 10-section batch deep-clone helper
│   │   ├── rbac.helper.ts             # Dynamic permission resolution & project scope helpers
│   │   └── notification.helper.ts     # 12-type post-commit DB + SSE notification dispatcher
│   ├── mappers/                       # Domain-Separated DTO / JSON Response Mappers
│   │   ├── index.ts                   # Barrel export (@/mappers)
│   │   ├── project.mapper.ts          # Function & Project DTO formatters
│   │   ├── application.mapper.ts      # Application, Version, Feature, & Document DTO formatters
│   │   ├── approval.mapper.ts         # Approval Audit Log & Pending Inbox DTO formatters
│   │   ├── rbac.mapper.ts             # Auth, User (status + is_active), & Role DTO formatters
│   │   └── notification.mapper.ts     # Notification DTO formatter
│   ├── middlewares/                   # Gatekeepers & Security (auth, permission, resource, error)
│   ├── services/                      # Pure Business Use-Cases & Prisma Atomic Transactions
│   ├── utils/                         # Pure Technical Utilities (AppError, ApiResponse, Pagination, Crypto, FileHash, PermissionCache, ResourceScopeHelper, SseManager)
│   ├── validations/                   # Zod input validation schemas (Bahasa Indonesia messages)
│   ├── routes/                        # Express Routes mounted at / and /api/v1
│   ├── app.ts                         # Express app configuration, Swagger UI, & middleware pipeline
│   └── server.ts                      # Server bootstrap, PermissionCache hydration, & port listener
├── package.json
└── tsconfig.json
```
