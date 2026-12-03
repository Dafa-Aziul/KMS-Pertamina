import fs from 'fs';
import path from 'path';
import { env } from '@/config/env';
import { prisma } from '@/config/database';
import { UserSession } from '@/middlewares/auth.middleware';
import { AppError } from '@/utils/app-error';
import { VersionHelper } from '@/helpers/version.helper';
import { NotificationHelper } from '@/helpers/notification.helper';
import { SoldesImportHelper, SoldesImageWithBuffer } from '@/helpers/soldes-import.helper';
import { ApplySoldesImportInput } from '@/validations/documentation.validation';

interface ActiveSoldesParseMeta {
  appId: string;
  versionId: string;
  versionNumber: string;
  applicationName: string;
  originalFileName: string;
  tempFilePath: string | null;
  createdAt: number;
  applied: boolean;
  appliedResult?: any;
}

const SOLDES_STAGE_TTL_MS = 60 * 60 * 1000; // 1 hour

export class SoldesImportService {
  private static parseStore = new Map<string, ActiveSoldesParseMeta>();
  private static applyingJobs = new Set<string>();

  private static getSidecarBaseUrl(): string {
    return env.AUTO_DOC_SERVICE_URL.replace(/\/+$/, '');
  }

  private static safeUnlink(filePath?: string | null): void {
    if (!filePath) return;
    try {
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    } catch {
      // Best-effort temp file cleanup
    }
  }

  private static pruneExpiredStaging(): void {
    const cutoff = Date.now() - SOLDES_STAGE_TTL_MS;
    for (const [id, meta] of this.parseStore.entries()) {
      if (meta.createdAt < cutoff) {
        this.safeUnlink(meta.tempFilePath);
        meta.tempFilePath = null;
        this.parseStore.delete(id);
      }
    }

    const tempDir = path.join(process.cwd(), 'storage', 'private', '_tmp', 'soldes');
    if (!fs.existsSync(tempDir)) return;
    try {
      for (const entry of fs.readdirSync(tempDir)) {
        const fullPath = path.join(tempDir, entry);
        const stat = fs.statSync(fullPath);
        if (stat.isFile() && stat.mtimeMs < cutoff) {
          this.safeUnlink(fullPath);
        }
      }
    } catch {
      // Ignore directory scan errors
    }
  }

  /**
   * Forwards the disk-staged SolDes (.docx / .pdf) file to the Python Sidecar
   * for extraction and keeps only the temp disk path in memory (zero RAM bloat).
   */
  static async startSoldesParse(
    appId: string,
    versionId: string,
    file: Express.Multer.File
  ) {
    this.pruneExpiredStaging();
    await VersionHelper.verifyEditableVersion(appId, versionId);

    const version = await prisma.application_versions.findFirst({
      where: { id: versionId, application_id: appId },
      include: { application: { select: { application_name: true } } }
    });
    if (!version) {
      this.safeUnlink(file.path);
      throw AppError.notFound('VERSION_NOT_FOUND', 'Versi aplikasi tidak ditemukan.');
    }

    const fileBytes = await fs.promises.readFile(file.path);
    const formData = new FormData();
    const blob = new Blob([new Uint8Array(fileBytes)], {
      type: file.mimetype || 'application/octet-stream'
    });
    formData.append('file', blob, file.originalname || 'soldes.docx');

    const baseUrl = this.getSidecarBaseUrl();
    let resp: Response;
    try {
      resp = await fetch(`${baseUrl}/documents/parse-soldes`, {
        method: 'POST',
        body: formData,
        signal: AbortSignal.timeout(30_000)
      });
    } catch {
      this.safeUnlink(file.path);
      throw AppError.badRequest(
        'AUTO_DOC_SIDECAR_UNREACHABLE',
        `Layanan Auto Document Generator (${baseUrl}) belum aktif atau tidak dapat dihubungi.`
      );
    }

    const resBody: any = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      this.safeUnlink(file.path);
      throw AppError.badRequest(
        'SOLDES_PARSE_REJECTED',
        resBody?.detail || `Sidecar menolak berkas SolDes (HTTP ${resp.status}).`
      );
    }

    const parseJobId: string = resBody.job_id;
    this.parseStore.set(parseJobId, {
      appId,
      versionId,
      versionNumber: version.version_number,
      applicationName: version.application.application_name,
      originalFileName: file.originalname || 'SolDes.docx',
      tempFilePath: file.path || null,
      createdAt: Date.now(),
      applied: false
    });

    return {
      job_id: parseJobId,
      status: resBody.status || 'queued',
      file_name: file.originalname
    };
  }

  /**
   * Polls Python Sidecar for SolDes extraction status and returns section previews + thumbnails.
   */
  static async getSoldesParseStatus(appId: string, versionId: string, jobId: string) {
    await VersionHelper.verifyEditableVersion(appId, versionId);

    const meta = this.parseStore.get(jobId);
    if (!meta || meta.appId !== appId || meta.versionId !== versionId) {
      throw AppError.notFound(
        'SOLDES_PARSE_JOB_NOT_FOUND',
        'Job parsing SolDes tidak ditemukan untuk versi aplikasi ini.'
      );
    }

    const baseUrl = this.getSidecarBaseUrl();
    let resp: Response;
    try {
      resp = await fetch(`${baseUrl}/documents/parse-soldes/${encodeURIComponent(jobId)}`, {
        signal: AbortSignal.timeout(30_000)
      });
    } catch {
      throw AppError.badRequest(
        'AUTO_DOC_SIDECAR_UNREACHABLE',
        'Tidak dapat menghubungi layanan Auto Document Generator untuk memeriksa status ekstraksi SolDes.'
      );
    }

    const body: any = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      throw AppError.notFound(
        'SOLDES_PARSE_JOB_NOT_FOUND',
        body?.detail || `Job parsing SolDes '${jobId}' tidak ditemukan atau sudah kedaluwarsa.`
      );
    }

    return {
      job_id: jobId,
      filename: meta?.originalFileName || body.filename,
      status: body.status,
      progress: body.progress || 'Memproses dokumen SolDes...',
      is_scanned_pdf: Boolean(body.is_scanned_pdf),
      parsed_data: body.parsed_data || null,
      extracted_images: body.extracted_images || [],
      error: body.error || null,
      error_status: body.error_status || null
    };
  }

  /**
   * Idempotently applies selected sections (1-10) & mapped visual assets to MySQL
   * inside `prisma.$transaction`, attaches the original SolDes file to Section 10,
   * and deletes the temporary staging file from disk.
   */
  static async applySoldesImport(
    appId: string,
    versionId: string,
    input: ApplySoldesImportInput,
    user?: UserSession
  ) {
    await VersionHelper.verifyEditableVersion(appId, versionId);

    const jobId = input.parse_job_id;
    const meta = this.parseStore.get(jobId);
    if (!meta || meta.appId !== appId || meta.versionId !== versionId) {
      throw AppError.notFound(
        'SOLDES_PARSE_JOB_NOT_FOUND',
        'Job parsing SolDes tidak valid untuk versi ini.'
      );
    }
    if (meta?.applied && meta.appliedResult) {
      return meta.appliedResult;
    }
    if (this.applyingJobs.has(jobId)) {
      throw AppError.conflict('SOLDES_APPLY_IN_PROGRESS', 'Penerapan hasil SolDes sedang berlangsung.');
    }

    this.applyingJobs.add(jobId);
    try {
      const baseUrl = this.getSidecarBaseUrl();
      const statusResp = await fetch(`${baseUrl}/documents/parse-soldes/${encodeURIComponent(jobId)}`, {
        signal: AbortSignal.timeout(30_000)
      });
      const statusBody: any = await statusResp.json().catch(() => ({}));
      if (!statusResp.ok || statusBody.status !== 'done' || !statusBody.parsed_data) {
        throw AppError.badRequest(
          'SOLDES_PARSE_NOT_READY',
          statusBody?.detail || 'Hasil ekstraksi SolDes belum selesai atau sudah kedaluwarsa.'
        );
      }

      const imageAssets: SoldesImageWithBuffer[] = [];
      for (const mapping of input.image_mappings || []) {
        if (mapping.category === 'SKIP') continue;
        try {
          const imgResp = await fetch(
            `${baseUrl}/documents/parse-soldes/${encodeURIComponent(jobId)}/images/${encodeURIComponent(mapping.image_id)}`,
            { signal: AbortSignal.timeout(30_000) }
          );
          if (imgResp.ok) {
            const buf = Buffer.from(await imgResp.arrayBuffer());
            if (buf.length > 0) {
              imageAssets.push({ mapping, buffer: buf });
            }
          }
        } catch {
          // Skip unavailable image without aborting text import
        }
      }

      const versionInfo = meta
        ? { versionNumber: meta.versionNumber }
        : await prisma.application_versions
            .findUnique({
              where: { id: versionId },
              select: { version_number: true }
            })
            .then((v) => ({ versionNumber: v?.version_number || '1.0.0' }));

      let originalFile: { fileName: string; buffer: Buffer } | null = null;
      if (meta?.tempFilePath && fs.existsSync(meta.tempFilePath)) {
        const buf = await fs.promises.readFile(meta.tempFilePath);
        if (buf.length > 0) {
          originalFile = { fileName: meta.originalFileName, buffer: buf };
        }
      }

      const applied = await SoldesImportHelper.applySoldesToDatabase({
        appId,
        versionId,
        versionNumber: versionInfo.versionNumber,
        parsedData: statusBody.parsed_data,
        selectedSections: input.selected_sections,
        mergeMode: input.merge_mode,
        imageAssets,
        originalFile
      });

      if (applied.attached_document) {
        await NotificationHelper.notifyDocumentUploadedByMember(
          appId,
          versionId,
          applied.attached_document.document_name,
          applied.attached_document.category,
          user
        );
      }

      const resultPayload = {
        parse_job_id: jobId,
        ...applied
      };

      if (meta) {
        this.safeUnlink(meta.tempFilePath);
        meta.tempFilePath = null;
        meta.applied = true;
        meta.appliedResult = resultPayload;
        this.parseStore.set(jobId, meta);
      }

      return resultPayload;
    } finally {
      this.applyingJobs.delete(jobId);
    }
  }
}

export default SoldesImportService;
