import { CookieOptions } from 'express';
import { env } from '@/config/env';

export const AUTH_COOKIE_NAME = 'kms_token';

export function getAuthClearCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: env.NODE_ENV === 'production' ? 'strict' : 'lax',
    path: '/'
  };
}

export function getAuthCookieOptions(): CookieOptions {
  return {
    ...getAuthClearCookieOptions(),
    maxAge: 24 * 60 * 60 * 1000
  };
}
