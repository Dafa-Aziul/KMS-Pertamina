# Tech Stack & Architecture Rules

## 1. Project Mission & Core Hierarchy
Knowledge Management System (KMS) backend API organizes enterprise system architecture and documentation across divisions with multi-tier reviews and cryptographic auditability.

```
ORGANIZATION CORE HIERARCHY:
    FUNCTION (Divisi: IT Digital, Finance, HC, dll.)
        │
        ▼ (1:N)
     PROJECT (Container for related applications; assigned to PIC Project, Manager, VP)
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
| **API Docs** | Swagger UI (`swagger-ui-express`) | Manual HTML docs |

### Required `.env` Variable Structure (`backend/src/config/env.ts`)
```env
PORT=5000
NODE_ENV=development
DATABASE_URL="mysql://root:@localhost:3306/kms_db"

# Security & Crypto Keys
JWT_SECRET="kms-jwt-production-secret-2026-secure-key"
JWT_EXPIRES_IN="1d"
APP_CRYPTO_SECRET="kms-tamper-evident-hmac-sha256-secret-key"

# CORS Configuration
CLIENT_URL="http://localhost:3000"

# Storage Configuration
UPLOAD_DIR="./storage"
MAX_FILE_SIZE_MB=25

# AI Assistant & RAG Configuration
GEMINI_API_KEY=""
OPENROUTER_API_KEY=""
OPENROUTER_BASE_URL="https://openrouter.ai/api/v1"
AI_PROVIDER="gemini"                # 'gemini' | 'openrouter' | 'local'
AI_EMBEDDING_MODEL="gemini-embedding-001"
AI_CHAT_MODEL="gemini-2.5-flash"
VECTOR_STORAGE_PATH="./storage/vectors"
AI_AUDIT_LOG_PATH="./storage/logs/ai-audit.jsonl"

# Auto-Doc Sidecar & Rate Limiting
AUTO_DOC_SERVICE_URL="http://127.0.0.1:8000"
ALLOWED_GIT_HOSTS="github.com,gitlab.com,bitbucket.org"
RATE_LIMIT_ENABLED=true
```

---

## 3. Strict Directory Structure, Layer Separation & Path Alias (`@/*`) Rules
Every new file created **MUST** follow this exact directory layout and **MUST** use `@/*` TypeScript path aliases (never use relative `./` or `../` imports inside `src/`).

```text
d:\Magang\KMS\backend\
├── prisma/
│   ├── schema.prisma                  # Definitive 26-table Prisma schema (including notifications, role attachments, arch diagrams)
│   └── seed.ts                        # Seed: 39 Active Permissions, 5 System Roles, & Initial Super Admin
├── scripts/
│   └── resolve-paths.js               # Post-build @/* path alias resolver for dist/
├── storage/
│   ├── public/                        # Public assets (project banners, app icons, flows, screens, role-usecases, arch-diagrams)
│   ├── private/                       # Protected documents & _tmp/soldes staging
│   ├── vectors/                       # Embedded LanceDB vector store (VECTOR_STORAGE_PATH)
│   └── logs/                          # JSONL AI audit log (AI_AUDIT_LOG_PATH)
├── src/
│   ├── config/
│   │   ├── database.ts                # Exported PrismaClient singleton
│   │   ├── env.ts                     # Validated Zod environment variables
│   │   └── swagger.ts                 # OpenAPI 3.0 interactive specification (/api-docs)
│   ├── constants/
│   │   ├── permissions.ts             # 39 active master permission code constants
│   │   └── status.ts                  # Enums: VERSION_STATUS, APPROVAL_TIER, SYSTEM_ROLES, USER_STATUS
│   ├── controllers/                   # Thin HTTP Request Parsing & Response Formatting (<40 lines)
│   │                                  # (incl. ai, auto-doc, soldes-import, kms-doc-export, mindmap, search, dashboard, notification)
│   ├── helpers/                       # Shared/Heavy Business Sub-Routines (Keep Services Slim!)
│   │   ├── ai-ingestion.helper.ts     # 10-section + PDF/DOCX/MD/TXT ingestion & chunking
│   │   ├── ai-rag.helper.ts           # Retrieval, similarity gate, guardrails & citation builder
│   │   ├── approval.helper.ts         # Multi-tier approval sequence & strict assignment authority
│   │   ├── auto-doc.helper.ts         # PREMCO Hard-Gate, sidecar artifact sync & Contract B mapper
│   │   ├── kms-doc-export.helper.ts   # Strict 9-section snapshot builder for SDD/UAT export
│   │   ├── notification.helper.ts     # 12-type post-commit DB + SSE notification dispatcher
│   │   ├── rbac.helper.ts             # Dynamic permission resolution & user_access builder
│   │   ├── section-sync.helper.ts     # Shared section sync helpers (about, etc.)
│   │   ├── soldes-import.helper.ts    # SolDes parse-to-DB atomic import helper
│   │   ├── version.helper.ts          # Immutability/FOR UPDATE guards & 10-section batch deep-clone
│   │   └── version-diff.helper.ts     # Cross-version structured diff engine
│   ├── mappers/                       # Domain-Separated DTO / JSON Response Mappers
│   │   ├── index.ts                   # Barrel export (@/mappers)
│   │   ├── project.mapper.ts          # Function & Project DTO formatters
│   │   ├── application.mapper.ts      # Application, Version, Feature, & Document DTO formatters
│   │   ├── approval.mapper.ts         # Approval Audit Log & Pending Inbox DTO formatters
│   │   ├── rbac.mapper.ts             # Auth (incl. completed_tours), User (status + is_active), & Role DTO formatters
│   │   └── notification.mapper.ts     # Notification DTO formatter
│   ├── middlewares/                   # Gatekeepers & Security
│   │   ├── auth.middleware.ts         # HttpOnly JWT cookie guard (HS256, isUserInactive, isTokenStale)
│   │   ├── error.middleware.ts        # Global Zod/Multer/Prisma/AppError boundary
│   │   ├── permission.middleware.ts   # 0 ms PBAC + contextual req.appAccess guard
│   │   ├── rate-limit.middleware.ts   # Tiered express-rate-limit limiters (auth, AI, upload, search, CRUD)
│   │   ├── resource.middleware.ts     # 4-tier hierarchy guard & req.appAccess hydration
│   │   └── upload.middleware.ts       # Multer hybrid public/private/soldes-temp upload middlewares
│   ├── services/                      # Pure Business Use-Cases & Prisma Atomic Transactions
│   │                                  # (incl. ai, auto-doc, soldes-import, kms-doc-export, version, approval, documentation, etc.)
│   ├── utils/                         # Pure Technical Utilities
│   │   ├── ai-audit-logger.ts         # Non-blocking JSONL AI query audit logger
│   │   ├── ai-cache.ts                # RBAC-scoped LRU query cache (15m TTL)
│   │   ├── ai-provider.ts             # Gemini / OpenRouter / Local fallback adapter
│   │   ├── ai-queue.ts                # Sequential FIFO AI ingestion queue
│   │   ├── api-response.ts            # Standardized JSON response wrapper
│   │   ├── app-error.ts               # Typed AppError factories & assertFound
│   │   ├── auth-cookie.ts             # HttpOnly cookie name & option helpers
│   │   ├── crypto-integrity.ts        # Canonical JSON SHA-256 & HMAC-SHA256 signer
│   │   ├── file-hash.ts               # Streaming SHA-256, copyVersionFiles, safe path cleanup
│   │   ├── pagination.ts              # parsePaginationParams (with allowedSortFields) & meta builder
│   │   ├── permission-cache.ts        # In-memory PBAC, inactive users, & token invalidation cache
│   │   ├── platform-guide-loader.ts   # Loads docs/platform-guide/*.md for AI indexing
│   │   ├── resource-scope.ts          # Reusable Prisma WHERE scope builders
│   │   ├── sidecar-job-store.ts       # TTL-bounded in-memory store for sidecar jobs
│   │   ├── sse-manager.ts             # SSE connection registry (max 5/user, 25s heartbeat, closeAll)
│   │   └── vector-store.ts            # Embedded LanceDB singleton & chunk table helpers
│   ├── validations/                   # Zod input validation schemas (Bahasa Indonesia messages; incl. ai.validation.ts)
│   ├── routes/                        # Express Routes mounted at /api/v1 (incl. ai.routes.ts)
│   ├── app.ts                         # Express app configuration, Swagger UI, & middleware pipeline
│   └── server.ts                      # Server bootstrap, PermissionCache hydration, & port listener
├── package.json
└── tsconfig.json
```
