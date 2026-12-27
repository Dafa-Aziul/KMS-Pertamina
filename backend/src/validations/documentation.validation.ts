import { z } from 'zod';
import { env } from '@/config/env';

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

// Section 2: Information (Operational + PREMCO Standard Metadata)
export const upsertInformationSchema = z.object({
  status: z.string().trim().max(50).optional().nullable(),
  first_developed: z
    .string()
    .datetime({ offset: true })
    .or(z.string().regex(/^\d{4}(-\d{2}-\d{2})?$/, 'Format tanggal harus YYYY atau YYYY-MM-DD'))
    .optional()
    .nullable(),
  last_updated: z
    .string()
    .datetime({ offset: true })
    .or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD'))
    .optional()
    .nullable(),
  total_users: z.string().trim().max(50).optional().nullable(),
  developer: z.string().trim().max(150).optional().nullable(),
  solution_design_no: z.string().trim().max(100).optional().nullable(),
  rfc_number: z.string().trim().max(100).optional().nullable(),
  work_order_number: z.string().trim().max(100).optional().nullable(),
  document_classification: z.string().trim().max(100).optional().nullable(),
  dev_system_type: z.string().trim().max(50).optional().nullable(),
  business_relationship_no: z.string().trim().max(100).optional().nullable(),
  business_it_solution_no: z.string().trim().max(100).optional().nullable(),
  value_chain: z.string().trim().max(150).optional().nullable(),
  application_landscape: z.string().trim().max(150).optional().nullable(),
  business_requestor: z.string().trim().max(150).optional().nullable(),
  business_user: z.string().trim().max(255).optional().nullable(),
  value_rp: z.string().trim().max(100).optional().nullable(),
  coverage_area: z.string().trim().max(150).optional().nullable(),
  access_internal: z.string().trim().max(20).optional().nullable(),
  access_internal_remark: z.string().trim().optional().nullable(),
  access_published_internet: z.string().trim().max(20).optional().nullable(),
  access_published_internet_remark: z.string().trim().optional().nullable(),
  security_penetration_test: z.string().trim().optional().nullable(),
  security_secure_coding: z.string().trim().optional().nullable(),
  security_reverse_proxy: z.string().trim().optional().nullable()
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
    .refine((v) => /^https?:\/\//i.test(v), {
      message: 'URL tautan harus menggunakan protokol http:// atau https://.'
    })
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
  source_url: z
    .string()
    .trim()
    .max(255)
    .refine((v) => !v || /^https?:\/\//i.test(v), {
      message: 'URL sumber harus menggunakan protokol http:// atau https://.'
    })
    .optional()
    .nullable(),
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

export function isSafePublicHttpsUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
    if (!host || host.includes(':') || /^\d+(\.\d+){3}$/.test(host)) {
      return false;
    }
    if (
      host === 'localhost' ||
      host.endsWith('.local') ||
      host.endsWith('.localhost') ||
      host.endsWith('.internal')
    ) {
      return false;
    }
    const allowedHosts = env.ALLOWED_GIT_HOSTS.split(',')
      .map((h) => h.trim().toLowerCase())
      .filter(Boolean);
    return allowedHosts.includes(host);
  } catch {
    return false;
  }
}

// Auto-Generate SDD / UAT & Section Auto-Fill Validation
export const autoDocGithubRepoSchema = z.object({
  repo_tag: z.string().trim().min(1, 'Label peran repository wajib diisi.').max(100),
  repo_url: z
    .string()
    .trim()
    .url('Format URL repository GitHub tidak valid.')
    .refine(
      isSafePublicHttpsUrl,
      'URL repository harus menggunakan HTTPS dari host Git yang diizinkan (misal github.com).'
    ),
  branch: z.string().trim().max(100).optional().nullable(),
  subfolders: z.array(z.string().trim()).optional().nullable()
});

export const autoDocZipFileSchema = z.object({
  repo_tag: z.string().trim().min(1, 'Label peran berkas ZIP wajib diisi.').max(100),
  filename: z.string().trim().min(1),
  zip_base64: z.string().min(10, 'Konten berkas ZIP tidak valid.'),
  subfolders: z.array(z.string().trim()).optional().nullable()
});

export const autoGenerateDocumentSchema = z.object({
  document_type: z.enum(['SDD', 'UAT', 'BOTH']).default('BOTH'),
  template_id: z.string().trim().default('premco'),
  repo_mode: z.enum(['MONOREPO', 'MULTIREPO']).default('MONOREPO'),
  github_token: z.string().trim().optional().nullable(),
  repositories: z.array(autoDocGithubRepoSchema).optional().default([]),
  zip_files: z.array(autoDocZipFileSchema).optional().nullable(),
  auto_fill_sections: z.boolean().default(true),
  merge_mode: z.enum(['SMART_MERGE', 'OVERWRITE']).default('SMART_MERGE'),
  include_drawio_bundle: z.boolean().default(true)
});

export const soldesImageMappingSchema = z.object({
  image_id: z.string().trim().min(1),
  category: z.enum([
    'ROLE_USE_CASE',
    'FEATURE_FLOW',
    'FEATURE_SCREEN',
    'ARCH_SYSTEM',
    'ARCH_ERD',
    'ARCH_COMPONENT',
    'SKIP'
  ]),
  title: z.string().trim().max(150).optional(),
  description: z.string().trim().optional(),
  matched_feature_name: z.string().trim().optional().nullable()
});

export const applySoldesImportSchema = z.object({
  parse_job_id: z.string().trim().min(1, 'ID job parsing SolDes wajib disertakan.'),
  selected_sections: z
    .array(z.number().int().min(1).max(10))
    .min(1, 'Pilih minimal 1 section untuk diterapkan.'),
  merge_mode: z.enum(['SMART_MERGE', 'OVERWRITE']).default('SMART_MERGE'),
  image_mappings: z.array(soldesImageMappingSchema).optional().default([])
});

export const generateFromSectionsSchema = z.object({
  document_type: z.enum(['SDD', 'UAT', 'BOTH']).default('BOTH'),
  mode: z.enum(['AI_ENRICHED', 'DIRECT_EXPORT']).default('AI_ENRICHED'),
  template_id: z.string().trim().default('premco'),
  sync_missing_diagrams: z.boolean().default(true),
  include_drawio_bundle: z.boolean().default(true)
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
export type AutoGenerateDocumentInput = z.infer<typeof autoGenerateDocumentSchema>;
export type SoldesImageMappingInput = z.infer<typeof soldesImageMappingSchema>;
export type ApplySoldesImportInput = z.infer<typeof applySoldesImportSchema>;
export type GenerateFromSectionsInput = z.infer<typeof generateFromSectionsSchema>;
