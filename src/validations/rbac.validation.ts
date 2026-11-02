import { z } from 'zod';
import { USER_STATUS } from '@/constants/status';

const userStatusEnum = z
  .enum(['ACTIVE', 'INACTIVE', 'NON_ACTIVE', 'NON-ACTIVE'])
  .transform((val): 'ACTIVE' | 'INACTIVE' =>
    val === 'ACTIVE' ? USER_STATUS.ACTIVE : USER_STATUS.INACTIVE
  );

// User management schemas

export const createUserSchema = z.object({
  function_id: z
    .string({ required_error: 'ID divisi (function_id) wajib diisi.' })
    .uuid({ message: 'Format ID divisi tidak valid (harus UUID).' }),
  role_id: z
    .string({ required_error: 'ID peran (role_id) wajib diisi.' })
    .uuid({ message: 'Format ID peran tidak valid (harus UUID).' }),
  name: z
    .string({ required_error: 'Nama lengkap pengguna wajib diisi.' })
    .trim()
    .min(2, { message: 'Nama lengkap minimal 2 karakter.' })
    .max(150),
  email: z
    .string({ required_error: 'Alamat email wajib diisi.' })
    .trim()
    .email({ message: 'Format email tidak valid.' })
    .max(150),
  password: z
    .string({ required_error: 'Kata sandi (password) wajib diisi.' })
    .min(6, { message: 'Kata sandi minimal 6 karakter.' })
    .max(100),
  job_title: z.string().trim().max(100).optional().nullable(),
  project_ids: z.array(z.string().uuid()).optional(),
  application_ids: z.array(z.string().uuid()).optional()
});

export const updateUserSchema = z.object({
  function_id: z.string().uuid({ message: 'Format ID divisi tidak valid.' }).optional(),
  role_id: z.string().uuid({ message: 'Format ID peran tidak valid.' }).optional(),
  name: z.string().trim().min(2).max(150).optional(),
  email: z.string().trim().email({ message: 'Format email tidak valid.' }).max(150).optional(),
  password: z.string().min(6, { message: 'Kata sandi baru minimal 6 karakter.' }).max(100).optional(),
  job_title: z.string().trim().max(100).optional().nullable(),
  status: userStatusEnum.optional(),
  is_active: z.boolean().optional(),
  project_ids: z.array(z.string().uuid()).optional(),
  application_ids: z.array(z.string().uuid()).optional()
});

export const assignUserProjectsSchema = z.object({
  project_ids: z.array(z.string().uuid({ message: 'Setiap project_id harus berformat UUID.' }))
});

export const assignUserApplicationsSchema = z.object({
  application_ids: z.array(z.string().uuid({ message: 'Setiap application_id harus berformat UUID.' }))
});

// Dynamic role & permission schemas

export const createRoleSchema = z.object({
  role_name: z
    .string({ required_error: 'Nama peran (role_name) wajib diisi.' })
    .trim()
    .min(2, { message: 'Nama peran minimal 2 karakter.' })
    .max(100),
  role_code: z
    .string({ required_error: 'Kode peran (role_code) wajib diisi (misal: ROLE_INTERN).' })
    .trim()
    .min(3)
    .max(50)
    .transform((val) => val.toUpperCase().replace(/\s+/g, '_')),
  description: z.string().trim().optional().nullable(),
  permission_ids: z.array(z.string().uuid()).optional(),
  permission_codes: z.array(z.string().trim().min(2)).optional()
});

export const updateRoleSchema = z.object({
  role_name: z.string().trim().min(2).max(100).optional(),
  description: z.string().trim().optional().nullable(),
  permission_ids: z.array(z.string().uuid()).optional(),
  permission_codes: z.array(z.string().trim().min(2)).optional()
});

export const updateRolePermissionsSchema = z
  .object({
    permission_ids: z.array(z.string().uuid()).optional(),
    permission_codes: z.array(z.string().trim().min(2)).optional()
  })
  .refine((data) => data.permission_ids !== undefined || data.permission_codes !== undefined, {
    message: 'Harap sertakan daftar permission_ids (UUID) atau permission_codes yang ingin ditetapkan pada peran ini.'
  });

export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
export type AssignUserProjectsInput = z.infer<typeof assignUserProjectsSchema>;
export type AssignUserApplicationsInput = z.infer<typeof assignUserApplicationsSchema>;
export type CreateRoleInput = z.infer<typeof createRoleSchema>;
export type UpdateRoleInput = z.infer<typeof updateRoleSchema>;
export type UpdateRolePermissionsInput = z.infer<typeof updateRolePermissionsSchema>;
