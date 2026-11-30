import fs from 'fs';
import path from 'path';
import { prisma } from '@/config/database';
import { APPROVAL_ACTION, VERSION_STATUS } from '@/constants/status';
import { computeVersionSnapshotIntegrity } from '@/utils/crypto-integrity';
import { calculateFileHash } from '@/utils/file-hash';

const isDryRun = process.argv.includes('--dry-run');

function getCurrentCycleApprovedLogIds(
  logs: Array<{ id: string; action: string; content_hash: string; signature_hash: string }>
) {
  let lastRejectedIndex = -1;
  for (let i = 0; i < logs.length; i++) {
    if (logs[i].action === APPROVAL_ACTION.REJECTED) {
      lastRejectedIndex = i;
    }
  }

  const cycleLogs = lastRejectedIndex >= 0 ? logs.slice(lastRejectedIndex + 1) : logs;
  return cycleLogs.filter((log) => log.action === APPROVAL_ACTION.APPROVED);
}

async function main() {
  console.log(`[Rehash] Starting approval log hash re-sync (${isDryRun ? 'DRY RUN' : 'APPLY'})...`);

  const versions = await prisma.application_versions.findMany({
    where: {
      status: { in: [VERSION_STATUS.PUBLISHED, VERSION_STATUS.IN_REVIEW] }
    },
    include: {
      application: { select: { application_name: true } },
      documents: {
        select: { id: true, document_name: true, file_name: true, file_path: true, file_hash: true }
      },
      approval_logs: {
        orderBy: { action_at: 'asc' },
        select: {
          id: true,
          tier_level: true,
          action: true,
          content_hash: true,
          signature_hash: true
        }
      }
    }
  });

  let scannedVersions = 0;
  let alreadyValidVersions = 0;
  let updatedVersions = 0;
  let updatedLogsCount = 0;
  let fileWarnings = 0;

  for (const version of versions) {
    scannedVersions++;
    const approvedLogs = getCurrentCycleApprovedLogIds(version.approval_logs);

    if (approvedLogs.length === 0) {
      alreadyValidVersions++;
      continue;
    }

    const liveIntegrity = await computeVersionSnapshotIntegrity(prisma, version.id);
    const mismatchedLogs = approvedLogs.filter(
      (log) =>
        log.content_hash !== liveIntegrity.contentHash ||
        log.signature_hash !== liveIntegrity.signatureHash
    );

    const label = `${version.application.application_name} v${version.version_number} (${version.status})`;

    // Check physical documents on disk and warn if any mismatch exists
    for (const doc of version.documents) {
      const normalized = doc.file_path.replace(/^\/+/, '');
      const fullPath = path.join(process.cwd(), normalized);
      const exists = fs.existsSync(fullPath);
      const liveFileHash = exists ? await calculateFileHash(fullPath) : null;
      if (!exists || liveFileHash !== doc.file_hash) {
        fileWarnings++;
        console.warn(
          `[Warn] Physical file issue on ${label} -> "${doc.document_name}" (${doc.file_name}): ${
            exists ? 'file_hash mismatch on disk' : 'file missing on disk'
          }`
        );
      }
    }

    if (mismatchedLogs.length === 0) {
      alreadyValidVersions++;
      continue;
    }

    const idsToUpdate = mismatchedLogs.map((l) => l.id);

    if (isDryRun) {
      console.log(
        `[Dry-Run] Would re-sync ${idsToUpdate.length} log(s) for ${label} (tiers: ${mismatchedLogs
          .map((l) => l.tier_level)
          .join(', ')})`
      );
    } else {
      await prisma.version_approval_logs.updateMany({
        where: { id: { in: idsToUpdate } },
        data: {
          content_hash: liveIntegrity.contentHash,
          signature_hash: liveIntegrity.signatureHash
        }
      });
      console.log(
        `[Updated] Re-synced ${idsToUpdate.length} log(s) for ${label} (tiers: ${mismatchedLogs
          .map((l) => l.tier_level)
          .join(', ')})`
      );
    }

    updatedVersions++;
    updatedLogsCount += idsToUpdate.length;
  }

  console.log('\n[Rehash] Summary:');
  console.log(`  - Scanned versions (PUBLISHED/IN_REVIEW) : ${scannedVersions}`);
  console.log(`  - Already valid / no active logs         : ${alreadyValidVersions}`);
  console.log(`  - Versions ${isDryRun ? 'to update' : 'updated'}                     : ${updatedVersions}`);
  console.log(`  - Approval logs ${isDryRun ? 'to update' : 'updated'}                : ${updatedLogsCount}`);
  console.log(`  - Physical file warnings                 : ${fileWarnings}`);
}

main()
  .catch((err) => {
    console.error('[Rehash] Failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
