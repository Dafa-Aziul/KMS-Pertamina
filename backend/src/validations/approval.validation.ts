import { z } from 'zod';
import { APPROVAL_ACTION } from '@/constants/status';

export const approvalActionSchema = z
  .object({
    action: z.nativeEnum(APPROVAL_ACTION, {
      errorMap: () => ({
        message: 'Aksi persetujuan tidak valid. Pilih: APPROVED atau REJECTED.'
      })
    }),
    comments: z.string().trim().optional().nullable()
  })
  .refine(
    (data) => {
      if (data.action === APPROVAL_ACTION.REJECTED) {
        return Boolean(data.comments && data.comments.trim().length >= 5);
      }
      return true;
    },
    {
      message: 'Alasan penolakan (comments) wajib diisi minimal 5 karakter saat menolak (REJECTED) versi dokumen.',
      path: ['comments']
    }
  );

export type ApprovalActionInput = z.infer<typeof approvalActionSchema>;
