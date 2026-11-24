import { z } from 'zod';

const optionalUuidField = (label: string) =>
  z.preprocess(
    (val) => (val === undefined ? undefined : val === '' || val === 'null' ? null : val),
    z
      .string()
      .uuid({ message: `Format ID ${label} tidak valid (harus UUID).` })
      .nullable()
      .optional()
  );

export const createProjectSchema = z.object({
  project_name: z
    .string({ required_error: 'Nama proyek wajib diisi.' })
    .trim()
    .min(3, { message: 'Nama proyek minimal harus 3 karakter.' })
    .max(150, { message: 'Nama proyek maksimal 150 karakter.' }),
  function_id: z
    .string({ required_error: 'ID divisi (function_id) wajib diisi.' })
    .uuid({ message: 'Format ID divisi tidak valid (harus UUID).' }),
  team_leader_id: optionalUuidField('Team Leader'),
  manager_id: optionalUuidField('Manager'),
  vp_id: optionalUuidField('Vice President'),
  description: z
    .string()
    .trim()
    .optional()
    .nullable()
});

export const updateProjectSchema = z.object({
  project_name: z
    .string()
    .trim()
    .min(3, { message: 'Nama proyek minimal harus 3 karakter.' })
    .max(150, { message: 'Nama proyek maksimal 150 karakter.' })
    .optional(),
  function_id: z
    .string()
    .uuid({ message: 'Format ID divisi tidak valid (harus UUID).' })
    .optional(),
  team_leader_id: optionalUuidField('Team Leader'),
  manager_id: optionalUuidField('Manager'),
  vp_id: optionalUuidField('Vice President'),
  description: z
    .string()
    .trim()
    .optional()
    .nullable()
});

export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;
