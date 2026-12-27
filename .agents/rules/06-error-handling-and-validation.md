# Error Handling & Input Validation Rules

---

## 1. Request Body Validation via Zod
All incoming `POST`, `PUT`, and `PATCH` requests **MUST** validate their payload using Zod schemas before reaching the controller logic.

```typescript
import { z } from 'zod';
import { Request, Response, NextFunction } from 'express';
import { ApiResponse } from '@/utils/api-response';

export function validateBody(schema: z.ZodSchema) {
  return (req: Request, res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      return ApiResponse.error(
        res,
        'Validation failed',
        'VALIDATION_ERROR',
        400,
        result.error.flatten().fieldErrors
      );
    }
    req.body = result.data;
    next();
  };
}
```

---

## 2. HTTP Status Code Conventions
| Status Code | Meaning | Typical Usage |
|---|---|---|
| `200 OK` | Success | Standard successful `GET`, `PUT`, `DELETE`, or action. |
| `201 Created` | Created | Successful `POST` creating a new resource. |
| `400 Bad Request` | Client Error | Input validation failure or business constraint violation. |
| `401 Unauthorized` | Unauthenticated | Missing or expired HttpOnly JWT session cookie. |
| `403 Forbidden` | Access Denied | Missing required role permission or not assigned to resource. |
| `404 Not Found` | Not Found | Entity ID not found in database. |
| `409 Conflict` | Unique Violation | Unique key duplicate (e.g. email or semver number already exists). |
| `422 Unprocessable Entity` | Validation / Domain State Error | Zod schema validation failure, immutable version, incomplete approval chain, or tamper detected. |
| `429 Too Many Requests` | Rate Limit Exceeded | Request exceeded tiered `express-rate-limit` threshold. |
| `500 Server Error` | Internal Failure | Unexpected uncaught runtime exceptions. |

---

## 3. Global Error Boundary Middleware (`src/middlewares/error.middleware.ts`)
```typescript
import { Request, Response, NextFunction } from 'express';
import { ApiResponse } from '@/utils/api-response';

export function errorHandler(err: any, req: Request, res: Response, next: NextFunction) {
  console.error('Unhandled Exception:', err);

  // Prisma unique constraint violation (P2002)
  if (err?.code === 'P2002') {
    return ApiResponse.error(
      res,
      `A duplicate record already exists for: ${err.meta?.target || 'unique field'}`,
      'DUPLICATE_ENTITY',
      409
    );
  }

  // Prisma record not found (P2025)
  if (err?.code === 'P2025') {
    return ApiResponse.error(res, 'Record not found.', 'NOT_FOUND', 404);
  }

  const statusCode = err.statusCode || 500;
  const message = err.message || 'An unexpected internal server error occurred.';
  const errorConstant = err.errorConstant || 'APP_ERROR';

  return ApiResponse.error(res, message, errorConstant, statusCode);
}
```
