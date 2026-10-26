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

## 3. Strict Directory Structure & File Placement Rules
Every new file created **MUST** follow this exact directory layout. Do not invent custom folders.

```text
d:\Magang\KMS\
├── prisma/
│   ├── schema.prisma                  # Definitive 24-table Prisma schema
│   └── seed.ts                        # Minimal seed: Super Admin & Master Permissions
├── storage/
│   └── documents/                     # Local physical uploaded files (gitignored)
├── src/
│   ├── config/
│   │   ├── database.ts                # Exported PrismaClient singleton
│   │   └── env.ts                     # Validated environment variables (Zod or typed config)
│   ├── constants/
│   │   ├── permissions.ts             # Master permission code constants
│   │   └── status.ts                  # Enums: VersionStatus, ApprovalTier, ApplicationType
│   ├── controllers/                   # HTTP Request Parsing & Response Formatting
│   ├── middlewares/                   # Gatekeepers & Security
│   ├── services/                      # Business Logic & Prisma Database Transactions
│   ├── utils/                         # Helper utilities (ApiResponse, Pagination, Hash)
│   ├── routes/                        # Express Routes mounted at /api/v1
│   ├── app.ts                         # Express app configuration & middleware pipeline
│   └── server.ts                      # Server bootstrap & port listener
├── package.json
└── tsconfig.json
```
