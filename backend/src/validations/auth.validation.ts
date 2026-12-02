import { z } from 'zod';

export const loginSchema = z.object({
  email: z
    .string({ required_error: 'Alamat email wajib diisi' })
    .min(1, 'Alamat email tidak boleh kosong')
    .email('Format alamat email tidak valid')
    .trim()
    .toLowerCase(),
  password: z
    .string({ required_error: 'Kata sandi wajib diisi' })
    .min(1, 'Kata sandi tidak boleh kosong')
    .min(6, 'Kata sandi minimal harus 6 karakter')
});

export type LoginInput = z.infer<typeof loginSchema>;

export const changePasswordSchema = z
  .object({
    currentPassword: z
      .string({ required_error: 'Password saat ini wajib diisi' })
      .min(1, 'Password saat ini tidak boleh kosong'),
    newPassword: z
      .string({ required_error: 'Password baru wajib diisi' })
      .min(8, 'Password baru minimal 8 karakter')
      .max(100, 'Password baru maksimal 100 karakter')
      .regex(/[A-Z]/, 'Password baru harus mengandung minimal 1 huruf besar')
      .regex(/[a-z]/, 'Password baru harus mengandung minimal 1 huruf kecil')
      .regex(/[0-9]/, 'Password baru harus mengandung minimal 1 angka')
      .regex(/[^A-Za-z0-9]/, 'Password baru harus mengandung minimal 1 karakter spesial'),
    confirmPassword: z
      .string({ required_error: 'Konfirmasi password baru wajib diisi' })
      .min(1, 'Konfirmasi password baru tidak boleh kosong')
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Konfirmasi password baru tidak cocok',
    path: ['confirmPassword']
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    message: 'Password baru tidak boleh sama dengan password saat ini',
    path: ['newPassword']
  });

export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

const VALID_TOUR_KEYS = [
  'dashboard',
  'projects',
  'project-detail',
  'application-detail',
  'approvals',
  'audit',
  'functions',
  'roles',
  'users',
  'global'
] as const;

export const updateTourProgressSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('complete'),
    tour_key: z.enum(VALID_TOUR_KEYS)
  }),
  z.object({
    action: z.literal('reset')
  })
]);

export type UpdateTourProgressInput = z.infer<typeof updateTourProgressSchema>;
