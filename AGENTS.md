# Knowledge Management System (KMS)
# AI Agent & Developer Operating Manual (`AGENTS.md`)

**Target Systems:** Autonomous AI Coding Agents, LLM Code Assistants, & Junior Software Engineers  
**Project Identifier:** Enterprise Knowledge Management System (KMS) Backend API  
**Language Specification:** Bilingual (Technical directives in English for deterministic AI execution; Domain context in Indonesian)  
**Version:** 2.0.0-PROD  

---

## 1. Project Mission & High-Level Architecture
Knowledge Management System (KMS) is an enterprise-grade documentation and system architecture platform. It organizes technical documentation across divisions with strict multi-tier review, version snapshotting, and cryptographic auditability.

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

## 2. Modular Rules Index (`.agents/rules/`)
Detailed architectural directives, security guards, and coding guidelines are modularized in the `.agents/rules/` directory:
- **Tech Stack & Architecture**: [.agents/rules/01-tech-stack-and-architecture.md](.agents/rules/01-tech-stack-and-architecture.md)
- **The 8 Golden Rules**: [.agents/rules/02-golden-rules.md](.agents/rules/02-golden-rules.md)
- **Security & Middleware Guards**: [.agents/rules/03-security-and-guards.md](.agents/rules/03-security-and-guards.md)
- **API & Coding Standards**: [.agents/rules/04-api-and-coding-standards.md](.agents/rules/04-api-and-coding-standards.md)
- **Database & Prisma Conventions**: [.agents/rules/05-database-and-prisma-conventions.md](.agents/rules/05-database-and-prisma-conventions.md)
- **Error Handling & Validation**: [.agents/rules/06-error-handling-and-validation.md](.agents/rules/06-error-handling-and-validation.md)

---

## 3. Specialized Runbooks / Skills Index (`.agents/skills/`)
Multi-step procedures and runbooks are loaded on demand via Antigravity Skills:
- **Authentication & Dynamic RBAC Engine**: [.agents/skills/kms-auth-and-rbac/SKILL.md](.agents/skills/kms-auth-and-rbac/SKILL.md)
- **Approval Engine & Cryptographic Integrity**: [.agents/skills/kms-approval-flow/SKILL.md](.agents/skills/kms-approval-flow/SKILL.md)
- **Version Deep-Cloning (`addVersion`)**: [.agents/skills/kms-version-cloning/SKILL.md](.agents/skills/kms-version-cloning/SKILL.md)
- **Virtual Mindmap Aggregation**: [.agents/skills/kms-virtual-mindmap/SKILL.md](.agents/skills/kms-virtual-mindmap/SKILL.md)
- **Database Migration & Seeding**: [.agents/skills/kms-db-seeder-migration/SKILL.md](.agents/skills/kms-db-seeder-migration/SKILL.md)
- **10 Documentation Sections**: [.agents/skills/kms-documentation-sections/SKILL.md](.agents/skills/kms-documentation-sections/SKILL.md)
- **Document Upload & SHA-256**: [.agents/skills/kms-document-upload/SKILL.md](.agents/skills/kms-document-upload/SKILL.md)
- **Global Omnibox Search Engine**: [.agents/skills/kms-global-search/SKILL.md](.agents/skills/kms-global-search/SKILL.md)

---

## 4. Core Summary
1. **Tech Stack**: Node.js v20+, TypeScript (Strict), Express.js, Prisma ORM, MySQL (UUID v4), bcryptjs, HttpOnly JWT cookies.
2. **Immutability**: Published versions are permanently read-only.
3. **Atomic Transactions**: Deep-cloning (`addVersion`) and publish transitions must run in `prisma.$transaction`.
4. **Three Mandatory Guards**: `authGuard` $\rightarrow$ `requirePermission` $\rightarrow$ `requireResourceAccess`.
5. **Virtual Mindmap**: Computed view on-the-fly, no physical table.
6. **No Business Logic in Controllers**: Controllers only parse and format; all business logic lives in `services/`.
