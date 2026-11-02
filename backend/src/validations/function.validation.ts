import { z } from 'zod';

export const createFunctionSchema = z.object({
  name: z
    .string({ required_error: 'Nama divisi (function) wajib diisi.' })
    .trim()
    .min(3, { message: 'Nama divisi minimal harus 3 karakter.' })
    .max(100, { message: 'Nama divisi maksimal 100 karakter.' }),
  description: z
    .string()
    .trim()
    .max(500, { message: 'Deskripsi maksimal 500 karakter.' })
    .optional()
    .nullable()
});

export const updateFunctionSchema = z.object({
  name: z
    .string()
    .trim()
    .min(3, { message: 'Nama divisi minimal harus 3 karakter.' })
    .max(100, { message: 'Nama divisi maksimal 100 karakter.' })
    .optional(),
  description: z
    .string()
    .trim()
    .max(500, { message: 'Deskripsi maksimal 500 karakter.' })
    .optional()
    .nullable()
});

export type CreateFunctionInput = z.infer<typeof createFunctionSchema>;
export type UpdateFunctionInput = z.infer<typeof updateFunctionSchema>;
