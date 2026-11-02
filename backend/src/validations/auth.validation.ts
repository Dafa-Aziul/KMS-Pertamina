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
