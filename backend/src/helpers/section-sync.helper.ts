import { Prisma } from '@prisma/client';

/**
 * Shared smart-merge / overwrite field resolver for Section 1-9 synchronization
 * across Auto-Doc and SolDes import helpers.
 */
export function mergeField(
  existing: string | null | undefined,
  incoming: string | null | undefined,
  isOverwrite: boolean,
  fallback = ''
): string {
  const cleanIncoming = (incoming || '').trim();
  const cleanExisting = (existing || '').trim();
  if (isOverwrite) return cleanIncoming || cleanExisting || fallback;
  return cleanExisting || cleanIncoming || fallback;
}

/**
 * Upserts Section 1 (`application_about`) cleanly without nested if/else-if chains.
 */
export async function syncAboutSection(
  tx: Prisma.TransactionClient,
  versionId: string,
  incoming: { overview: string; objective: string; targetUser: string },
  isOverwrite: boolean
): Promise<boolean> {
  if (!incoming.overview && !incoming.objective && !incoming.targetUser) {
    return false;
  }

  const existing = await tx.application_about.findUnique({
    where: { application_version_id: versionId }
  });

  if (!existing) {
    await tx.application_about.create({
      data: {
        application_version_id: versionId,
        overview: incoming.overview || incoming.objective || '-',
        objective: incoming.objective || incoming.overview || '-',
        target_user: incoming.targetUser || 'Pengguna Internal & Eksternal'
      }
    });
    return true;
  }

  await tx.application_about.update({
    where: { application_version_id: versionId },
    data: {
      overview: mergeField(existing.overview, incoming.overview, isOverwrite, '-'),
      objective: mergeField(existing.objective, incoming.objective, isOverwrite, '-'),
      target_user: mergeField(
        existing.target_user,
        incoming.targetUser,
        isOverwrite,
        'Pengguna Internal & Eksternal'
      )
    }
  });
  return true;
}
