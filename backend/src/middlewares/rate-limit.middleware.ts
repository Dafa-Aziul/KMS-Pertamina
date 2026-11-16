import { Request, Response } from 'express';
import rateLimit, { RateLimitRequestHandler } from 'express-rate-limit';
import { env } from '@/config/env';
import { ApiResponse } from '@/utils/api-response';

interface TierLimiterConfig {
  windowMs: number;
  limit: number;
  message: string;
  errorCode?: string;
  skipSuccessfulRequests?: boolean;
  keyGenerator?: (req: Request) => string;
}

/**
 * Extracts a normalized client IP address, stripping IPv6-mapped IPv4 prefixes.
 */
function getClientIp(req: Request): string {
  const forwarded = (req.headers['x-forwarded-for'] as string | undefined)?.split(',')[0]?.trim();
  const rawIp = forwarded || req.ip || req.socket?.remoteAddress || 'unknown';
  if (rawIp === '::1' || rawIp === '::ffff:127.0.0.1') {
    return '127.0.0.1';
  }
  return rawIp.replace(/^::ffff:/, '');
}

/**
 * Keys authenticated requests by userId to prevent corporate NAT/VPN IP collisions,
 * falling back to normalized client IP when unauthenticated.
 */
function userOrIpKey(req: Request): string {
  if (req.user?.userId) {
    return `user:${req.user.userId}`;
  }
  return `ip:${getClientIp(req)}`;
}

/**
 * Keys login attempts by normalized IP + target email so one user's mistyped password
 * does not lock out other employees sharing the same office NAT IP.
 */
function loginIpAndEmailKey(req: Request): string {
  const ip = getClientIp(req);
  const rawEmail = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  return rawEmail ? `login:${ip}:${rawEmail}` : `login:${ip}:anonymous`;
}

function shouldSkipRateLimit(): boolean {
  return env.NODE_ENV === 'test' || !env.RATE_LIMIT_ENABLED;
}

function createTierLimiter(config: TierLimiterConfig): RateLimitRequestHandler {
  return rateLimit({
    windowMs: config.windowMs,
    limit: config.limit,
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests: config.skipSuccessfulRequests ?? false,
    skip: shouldSkipRateLimit,
    keyGenerator: config.keyGenerator ?? userOrIpKey,
    handler: (_req: Request, res: Response) => {
      ApiResponse.error(
        res,
        config.message,
        config.errorCode ?? 'RATE_LIMIT_EXCEEDED',
        429
      );
    }
  });
}

// Tier 1a: Strict login brute-force protection per IP + email (counts failed attempts only)
export const loginAttemptLimiter = createTierLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  keyGenerator: loginIpAndEmailKey,
  errorCode: 'AUTH_RATE_LIMIT_EXCEEDED',
  message: 'Terlalu banyak percobaan login gagal. Silakan coba lagi dalam 15 menit.'
});

// Tier 1b: IP-level safety net on login to mitigate multi-email credential stuffing
export const loginIpSafetyLimiter = createTierLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 50,
  keyGenerator: (req: Request) => `login-ip:${getClientIp(req)}`,
  errorCode: 'AUTH_RATE_LIMIT_EXCEEDED',
  message: 'Terlalu banyak aktivitas login dari jaringan Anda. Silakan tunggu beberapa saat.'
});

// Tier 1c: Password change protection per authenticated user
export const passwordChangeLimiter = createTierLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  errorCode: 'AUTH_RATE_LIMIT_EXCEEDED',
  message: 'Terlalu banyak percobaan ubah kata sandi. Silakan coba lagi dalam 15 menit.'
});

// Tier 2a: AI Chat SSE streaming (per userId)
export const aiChatLimiter = createTierLimiter({
  windowMs: 60 * 1000,
  limit: 15,
  errorCode: 'AI_RATE_LIMIT_EXCEEDED',
  message: 'Batas pertanyaan AI tercapai (maksimal 15 pertanyaan per menit). Silakan tunggu sebentar.'
});

// Tier 2b: AI Vector Reindex (heavy Gemini embedding + LanceDB queue)
export const aiReindexLimiter = createTierLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  errorCode: 'AI_REINDEX_RATE_LIMIT_EXCEEDED',
  message: 'Batas permintaan re-index AI tercapai (maksimal 5 kali per 15 menit).'
});

// Tier 3: File uploads (Multer) & heavy transactional workflows (version clone, submit, approval)
export const uploadHeavyLimiter = createTierLimiter({
  windowMs: 5 * 60 * 1000,
  limit: 30,
  errorCode: 'UPLOAD_RATE_LIMIT_EXCEEDED',
  message: 'Terlalu banyak unggahan atau operasi berat. Silakan tunggu beberapa menit sebelum mencoba lagi.'
});

// Tier 4: Interactive search, mindmap aggregation, dashboard summary, & integrity verification
export const searchComputeLimiter = createTierLimiter({
  windowMs: 60 * 1000,
  limit: 60,
  errorCode: 'SEARCH_RATE_LIMIT_EXCEEDED',
  message: 'Terlalu banyak permintaan pencarian atau komputasi. Silakan tunggu sebentar.'
});

// Tier 5a: Standard CRUD mutations (POST, PUT, PATCH, DELETE)
export const standardWriteLimiter = createTierLimiter({
  windowMs: 60 * 1000,
  limit: 120,
  message: 'Terlalu banyak perubahan data dalam waktu singkat. Silakan tunggu sebentar.'
});

// Tier 5b: Standard CRUD reads (GET)
export const standardReadLimiter = createTierLimiter({
  windowMs: 60 * 1000,
  limit: 300,
  message: 'Terlalu banyak permintaan baca data. Silakan tunggu sebentar.'
});
