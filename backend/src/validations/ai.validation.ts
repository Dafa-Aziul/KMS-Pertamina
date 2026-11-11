import { z } from 'zod';

export const aiChatHistoryItemSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().trim().min(1).max(2000)
});

export const aiChatSchema = z.object({
  message: z
    .string({
      required_error: 'Pesan pertanyaan (message) wajib diisi.'
    })
    .trim()
    .min(2, 'Pertanyaan minimal terdiri dari 2 karakter.')
    .max(500, 'Pertanyaan maksimal 500 karakter.'),
  history: z
    .array(aiChatHistoryItemSchema)
    .max(6, 'Riwayat konteks maksimal 6 pesan terakhir (Sliding Window).')
    .optional()
    .default([])
});

export type AiChatInput = z.infer<typeof aiChatSchema>;
