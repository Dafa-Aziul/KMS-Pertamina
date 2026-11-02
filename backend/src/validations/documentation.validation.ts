import { z } from 'zod';

// Section 1: About
export const upsertAboutSchema = z.object({
  overview: z
    .string({ required_error: 'Ringkasan (overview) aplikasi wajib diisi.' })
    .trim()
    .min(5, { message: 'Overview minimal 5 karakter.' }),
  objective: z
    .string({ required_error: 'Tujuan (objective) aplikasi wajib diisi.' })
    .trim()
    .min(5, { message: 'Objective minimal 5 karakter.' }),
  target_user: z
    .string({ required_error: 'Target pengguna (target_user) wajib diisi.' })
    .trim()
    .min(3, { message: 'Target pengguna minimal 3 karakter.' })
});

// Section 2: Information
export const upsertInformationSchema = z.object({
  status: z.string().trim().max(50).optional().nullable(),
  first_developed: z
    .string()
    .datetime({ offset: true })
    .or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD'))
    .optional()
    .nullable(),
  last_updated: z
    .string()
    .datetime({ offset: true })
    .or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD'))
    .optional()
    .nullable(),
  total_users: z.string().trim().max(50).optional().nullable(),
  developer: z.string().trim().max(150).optional().nullable()
});

// Section 3: Links
export const linkItemSchema = z.object({
  link_type: z
    .string({ required_error: 'Tipe tautan (link_type) wajib diisi.' })
    .trim()
    .min(2)
    .max(50),
  label: z
    .string({ required_error: 'Label tautan wajib diisi.' })
    .trim()
    .min(2)
    .max(100),
  url: z
    .string({ required_error: 'URL tautan wajib diisi.' })
    .trim()
    .url({ message: 'Format URL tidak valid.' })
    .max(255)
});

export const batchReplaceLinksSchema = z.object({
  items: z.array(linkItemSchema)
});

// Section 4: Roles
export const roleItemSchema = z.object({
  id: z.string().uuid().optional(),
  role_name: z
    .string({ required_error: 'Nama peran (role_name) wajib diisi.' })
    .trim()
    .min(2)
    .max(100),
  access_level: z.string().trim().max(100).optional().nullable(),
  description: z.string().trim().optional().nullable()
});

export const batchReplaceRolesSchema = z.object({
  items: z.array(roleItemSchema)
});

// Section 5: Features, flows, & screens
export const upsertFeatureSchema = z.object({
  feature_name: z
    .string({ required_error: 'Nama fitur (feature_name) wajib diisi.' })
    .trim()
    .min(2)
    .max(150),
  description: z
    .string({ required_error: 'Deskripsi fitur wajib diisi.' })
    .trim()
    .min(3),
  build_date: z
    .string()
    .datetime({ offset: true })
    .or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD'))
    .optional()
    .nullable(),
  last_updated: z
    .string()
    .datetime({ offset: true })
    .or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD'))
    .optional()
    .nullable(),
  role_ids: z.array(z.string().uuid()).optional()
});

export const createFeatureFlowSchema = z.object({
  flow_name: z
    .string({ required_error: 'Nama alur (flow_name) wajib diisi.' })
    .trim()
    .min(2)
    .max(150),
  flow_type: z
    .string({ required_error: 'Tipe alur (flow_type) wajib diisi.' })
    .trim()
    .min(2)
    .max(50),
  source_url: z.string().trim().max(255).optional().nullable(),
  preview_url: z.string().trim().max(255).optional(),
  description: z.string().trim().optional().nullable()
});

export const createFeatureScreenSchema = z.object({
  screen_name: z
    .string({ required_error: 'Nama tampilan layar (screen_name) wajib diisi.' })
    .trim()
    .min(2)
    .max(150),
  description: z.string().trim().optional().nullable(),
  image_url: z.string().trim().max(255).optional()
});

// Section 6: Architecture layers
export const architectureLayerItemSchema = z.object({
  layer_order: z.coerce.number().int().min(1),
  layer_name: z
    .string({ required_error: 'Nama layer arsitektur wajib diisi.' })
    .trim()
    .min(2)
    .max(100),
  layer_type: z
    .string({ required_error: 'Tipe layer arsitektur wajib diisi.' })
    .trim()
    .min(2)
    .max(50),
  description: z.string().trim().optional().nullable()
});

export const batchReplaceArchitectureSchema = z.object({
  items: z.array(architectureLayerItemSchema)
});

// Section 7: Technology stack
export const techStackItemSchema = z.object({
  category: z
    .string({ required_error: 'Kategori teknologi wajib diisi (misal: Frontend, Backend, Database).' })
    .trim()
    .min(2)
    .max(100),
  technology_name: z
    .string({ required_error: 'Nama teknologi wajib diisi.' })
    .trim()
    .min(1)
    .max(100),
  value: z.string().trim().optional().nullable()
});

export const batchReplaceTechStackSchema = z.object({
  items: z.array(techStackItemSchema)
});

// Section 8: Development history
export const historyItemSchema = z.object({
  history_date: z
    .string({ required_error: 'Tanggal riwayat (history_date) wajib diisi.' })
    .datetime({ offset: true })
    .or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD')),
  title: z
    .string({ required_error: 'Judul riwayat pengembangan wajib diisi.' })
    .trim()
    .min(2)
    .max(150),
  description: z
    .string({ required_error: 'Deskripsi riwayat pengembangan wajib diisi.' })
    .trim()
    .min(3)
});

export const batchReplaceHistorySchema = z.object({
  items: z.array(historyItemSchema)
});

// Section 9: Team developers
export const teamDeveloperItemSchema = z.object({
  role: z
    .string({ required_error: 'Jabatan/peran tim pengembang wajib diisi.' })
    .trim()
    .min(2)
    .max(100),
  name: z
    .string({ required_error: 'Nama pengembang wajib diisi.' })
    .trim()
    .min(2)
    .max(150),
  contact: z.string().trim().max(150).optional().nullable()
});

export const batchReplaceTeamSchema = z.object({
  items: z.array(teamDeveloperItemSchema)
});

// Section 10: Documents
export const uploadDocumentMetadataSchema = z.object({
  document_name: z
    .string({ required_error: 'Nama dokumen (document_name) wajib diisi.' })
    .trim()
    .min(2)
    .max(150),
  category: z
    .string({ required_error: 'Kategori dokumen (misal: BRD, FSD, UAT, SOP) wajib diisi.' })
    .trim()
    .min(2)
    .max(100),
  version_number: z
    .string()
    .trim()
    .max(30)
    .default('1.0.0'),
  summary: z.string().trim().optional().nullable(),
  total_pages: z.coerce.number().int().min(1).optional().nullable()
});

export type UpsertAboutInput = z.infer<typeof upsertAboutSchema>;
export type UpsertInformationInput = z.infer<typeof upsertInformationSchema>;
export type BatchReplaceLinksInput = z.infer<typeof batchReplaceLinksSchema>;
export type BatchReplaceRolesInput = z.infer<typeof batchReplaceRolesSchema>;
export type RoleItemInput = z.infer<typeof roleItemSchema>;
export type UpsertFeatureInput = z.infer<typeof upsertFeatureSchema>;
export type CreateFeatureFlowInput = z.infer<typeof createFeatureFlowSchema>;
export type CreateFeatureScreenInput = z.infer<typeof createFeatureScreenSchema>;
export type BatchReplaceArchitectureInput = z.infer<typeof batchReplaceArchitectureSchema>;
export type BatchReplaceTechStackInput = z.infer<typeof batchReplaceTechStackSchema>;
export type BatchReplaceHistoryInput = z.infer<typeof batchReplaceHistorySchema>;
export type BatchReplaceTeamInput = z.infer<typeof batchReplaceTeamSchema>;
export type UploadDocumentMetadataInput = z.infer<typeof uploadDocumentMetadataSchema>;
