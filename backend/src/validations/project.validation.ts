import { z } from 'zod';

const optionalUuidField = (label: string) =>
  z.preprocess(
    (val) => (val === '' || val === 'null' || val === undefined ? null : val),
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

export const assignProjectUsersSchema = z.object({
  user_ids: z
    .array(
      z.string().uuid({ message: 'Format ID pengguna harus UUID yang valid.' }),
      { required_error: 'Daftar ID pengguna (user_ids) wajib disertakan.' }
    )
    .min(1, { message: 'Minimal harus menyertakan 1 ID pengguna.' })
});

export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;
export type AssignProjectUsersInput = z.infer<typeof assignProjectUsersSchema>;
