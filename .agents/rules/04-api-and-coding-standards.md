# API & Coding Standards

## 1. Standard API Response Helper (`src/utils/api-response.ts`)
The agent **MUST** use this helper pattern for all controller responses:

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

---

## 2. Standardized Pagination Helper
* All listing endpoints (`GET /applications`, `GET /projects`, `GET /functions`, `GET /users`, etc.) **MUST** parse query parameters via `parsePaginationParams(req.query, defaultSortBy, allowedSortFields)` (passing an explicit `allowedSortFields` whitelist so arbitrary `sortBy` keys cannot reach Prisma `orderBy`) and return `{ items, meta: buildPaginationMeta(...) }`.
* Database queries in services **MUST** execute `prisma.model.findMany(...)` and `prisma.model.count(...)` concurrently using `Promise.all` to optimize MySQL throughput.
* Limits: Default `limit: 10`, Maximum `limit: 100` items per page.
* Case-insensitive multi-column search (`where.OR = [ ... { contains: search } ]`) across text fields.

---

## 3. Developer CLI Runbook & Scripts
```bash
# 1. Install dependencies
npm install

# 2. Generate Prisma Client
npx prisma generate

# 3. Run database migrations
npx prisma migrate dev --name <migration_name>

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

## 4. Agent Task Protocol & Verification Mandate
When implementing any feature in this repository:
1. **Read & Check**: Always verify `schema.prisma` before generating queries.
2. **Handle Nulls & Optionals**: Never assume fields exist without verifying database schema constraints.
3. **Execute Clean Migrations**: Never manually alter production tables without tracking in Prisma migrations.
4. **Self-Verification**: After writing code, ensure TypeScript compiles (`tsc --noEmit`) without errors.
5. **No Placeholders**: Never leave `TODO: implement later` or placeholder comments in critical security guards or transactions.
