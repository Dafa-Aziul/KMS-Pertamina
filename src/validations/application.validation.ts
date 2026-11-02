import { z } from 'zod';
import {
  APPLICATION_TYPE,
  DEVELOPMENT_STATUS,
  APPROVAL_TIER
} from '@/constants/status';

export const createApplicationSchema = z.object({
  project_id: z
    .string({ required_error: 'ID proyek (project_id) wajib diisi.' })
    .uuid({ message: 'Format ID proyek tidak valid (harus UUID).' }),
  application_name: z
    .string({ required_error: 'Nama aplikasi wajib diisi.' })
    .trim()
    .min(3, { message: 'Nama aplikasi minimal harus 3 karakter.' })
    .max(150, { message: 'Nama aplikasi maksimal 150 karakter.' }),
  application_type: z.nativeEnum(APPLICATION_TYPE, {
    errorMap: () => ({
      message: 'Tipe aplikasi tidak valid. Pilih: WEB_APPLICATION, MOBILE_APPLICATION, BACKEND_SERVICE, atau INTEGRATION_SYSTEM.'
    })
  }),
  pic_id: z
    .string({ required_error: 'PIC Utama (pic_id) wajib ditentukan saat membuat aplikasi.' })
    .uuid({ message: 'Format ID PIC tidak valid (harus UUID).' }),
  approval_tier_target: z
    .nativeEnum(APPROVAL_TIER, {
      errorMap: () => ({
        message: 'Target tier persetujuan tidak valid. Pilih: PIC, TEAM_LEADER, MANAGER, atau VP.'
      })
    })
    .default(APPROVAL_TIER.TEAM_LEADER),
  development_status: z
    .nativeEnum(DEVELOPMENT_STATUS, {
      errorMap: () => ({
        message: 'Status pengembangan tidak valid. Pilih: DEVELOPMENT, PRODUCTION, MAINTENANCE, atau DEPRECATED.'
      })
    })
    .default(DEVELOPMENT_STATUS.DEVELOPMENT),
  description: z
    .string()
    .trim()
    .optional()
    .nullable()
});

export const updateApplicationSchema = z.object({
  application_name: z
    .string()
    .trim()
    .min(3, { message: 'Nama aplikasi minimal harus 3 karakter.' })
    .max(150, { message: 'Nama aplikasi maksimal 150 karakter.' })
    .optional(),
  application_type: z.nativeEnum(APPLICATION_TYPE).optional(),
  pic_id: z
    .string()
    .uuid({ message: 'Format ID PIC tidak valid (harus UUID).' })
    .optional(),
  approval_tier_target: z.nativeEnum(APPROVAL_TIER).optional(),
  development_status: z.nativeEnum(DEVELOPMENT_STATUS).optional(),
  description: z
    .string()
    .trim()
    .optional()
    .nullable()
});

export const assignApplicationUsersSchema = z.object({
  user_ids: z
    .array(
      z.string().uuid({ message: 'Format ID pengguna harus UUID yang valid.' }),
      { required_error: 'Daftar ID pengguna (user_ids) wajib disertakan.' }
    )
    .min(1, { message: 'Minimal harus menyertakan 1 ID pengguna.' })
});

export const createVersionSchema = z.object({
  version_number: z
    .string({ required_error: 'Nomor versi (version_number) wajib diisi.' })
    .trim()
    .regex(/^\d+\.\d+\.\d+$/, {
      message: 'Format nomor versi harus mengikuti Semantic Versioning standar (contoh: 1.1.0, 2.0.0).'
    }),
  change_note: z
    .string({ required_error: 'Catatan perubahan (change_note) wajib diisi.' })
    .trim()
    .min(5, { message: 'Catatan perubahan minimal harus 5 karakter.' })
});

export type CreateApplicationInput = z.infer<typeof createApplicationSchema>;
export type UpdateApplicationInput = z.infer<typeof updateApplicationSchema>;
export type AssignApplicationUsersInput = z.infer<typeof assignApplicationUsersSchema>;
export type CreateVersionInput = z.infer<typeof createVersionSchema>;
