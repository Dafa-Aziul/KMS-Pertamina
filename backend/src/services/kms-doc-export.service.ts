import { env } from '@/config/env';
import { prisma } from '@/config/database';
import { PERMISSIONS } from '@/constants/permissions';
import { SYSTEM_ROLES } from '@/constants/status';
import { UserSession } from '@/middlewares/auth.middleware';
import { AppError } from '@/utils/app-error';
import { PermissionCache } from '@/utils/permission-cache';
import { AutoDocHelper } from '@/helpers/auto-doc.helper';
import { KmsDocExportHelper } from '@/helpers/kms-doc-export.helper';
import { NotificationHelper } from '@/helpers/notification.helper';
import {
  CONTEXTUAL_PIC_GRANTED_PERMISSIONS,
  UserApplicationAccessDto
} from '@/helpers/rbac.helper';
import { GenerateFromSectionsInput } from '@/validations/documentation.validation';

interface ActiveSectionExportMeta {
  appId: string;
  versionId: string;
  versionNumber: string;
  applicationName: string;
  documentType: 'SDD' | 'UAT' | 'BOTH';
  mode: 'AI_ENRICHED' | 'DIRECT_EXPORT';
  readOnlyExport: boolean;
  syncMissingDiagrams: boolean;
  includeDrawioBundle: boolean;
  finalized: boolean;
  finalizedResult?: any;
}

export class KmsDocExportService {
  private static exportJobStore = new Map<string, ActiveSectionExportMeta>();
  private static finalizingJobs = new Set<string>();

  private static getSidecarBaseUrl(): string {
    return env.AUTO_DOC_SERVICE_URL.replace(/\/+$/, '');
  }

  /**
   * Starts SDD / UAT generation from KMS 10 Sections.
   * - Enforces Strict 9-Section Hard-Gate + 4 Approval Assignees.
   * - DRAFT/REJECTED: requires write permission & persists to Section 10 (SHA-256).
   * - IN_REVIEW/PUBLISHED: runs in Read-Only Export mode with zero DB mutations.
   */
  static async startGenerateFromSections(
    appId: string,
    versionId: string,
    input: GenerateFromSectionsInput,
    user?: UserSession,
    appAccess?: UserApplicationAccessDto
  ) {
    if (input.mode === 'DIRECT_EXPORT' && input.document_type !== 'SDD') {
      throw AppError.unprocessable(
        'INVALID_DIRECT_EXPORT_TYPE',
        'Mode Direct Export (0-LLM) hanya tersedia untuk dokumen SDD.'
      );
    }

    const versionRow = await prisma.application_versions.findFirst({
      where: { id: versionId, application_id: appId },
      select: { id: true, status: true, version_number: true }
    });
    if (!versionRow) {
      throw AppError.notFound('VERSION_NOT_FOUND', 'Versi aplikasi tidak ditemukan.');
    }

    const isEditable = versionRow.status === 'DRAFT' || versionRow.status === 'REJECTED';

    if (isEditable) {
      const isSuperAdmin = user?.roleCode === SYSTEM_ROLES.SUPER_ADMIN;
      const isPicOrLeader =
        Boolean(appAccess?.is_pic || appAccess?.is_team_leader) &&
        CONTEXTUAL_PIC_GRANTED_PERMISSIONS.has(PERMISSIONS.DOC_SECTION_FILES_UPLOAD);
      const hasPbac = Boolean(
        user && PermissionCache.hasPermission(user.roleId, PERMISSIONS.DOC_SECTION_FILES_UPLOAD)
      );
      if (!isSuperAdmin && !isPicOrLeader && !hasPbac) {
        throw AppError.forbidden(
          'FORBIDDEN',
          'Akses ditolak. Anda tidak memiliki izin untuk menyimpan dokumen ke Section 10.'
        );
      }
    }

    const { app, version, sidecarPayload } =
      await KmsDocExportHelper.validateStrictNineSectionsAndBuildSnapshot(appId, versionId);

    const requestBody = {
      ...sidecarPayload,
      document_type: input.document_type,
      mode: input.mode,
      template_id: input.template_id || 'premco'
    };

    const baseUrl = this.getSidecarBaseUrl();
    let resp: Response;
    try {
      resp = await fetch(`${baseUrl}/documents/generate-from-kms`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody)
      });
    } catch {
      throw AppError.badRequest(
        'AUTO_DOC_SIDECAR_UNREACHABLE',
        `Layanan Auto Document Generator (${baseUrl}) belum aktif atau tidak dapat dihubungi.`
      );
    }

    const resBody: any = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      throw AppError.badRequest(
        'AUTO_DOC_GENERATION_REJECTED',
        resBody?.detail || `Sidecar menolak generate dari 10 Section KMS (HTTP ${resp.status}).`
      );
    }

    const jobId: string = resBody.job_id;
    this.exportJobStore.set(jobId, {
      appId,
      versionId,
      versionNumber: version.version_number,
      applicationName: app.application_name,
      documentType: input.document_type,
      mode: input.mode,
      readOnlyExport: !isEditable,
      syncMissingDiagrams: isEditable ? input.sync_missing_diagrams : false,
      includeDrawioBundle: isEditable ? input.include_drawio_bundle : false,
      finalized: false
    });

    return {
      job_id: jobId,
      status: resBody.status || 'queued',
      document_type: input.document_type,
      mode: input.mode,
      read_only_export: !isEditable
    };
  }

  /**
   * Polls Python Sidecar and idempotently finalizes outputs when `status === 'done'`.
   */
  static async getGenerateFromSectionsStatus(
    appId: string,
    versionId: string,
    jobId: string,
    user?: UserSession
  ) {
    const existingMeta = this.exportJobStore.get(jobId);
    if (existingMeta && (existingMeta.appId !== appId || existingMeta.versionId !== versionId)) {
      throw AppError.notFound('AUTO_DOC_JOB_NOT_FOUND', 'Job export dokumen tidak cocok dengan versi ini.');
    }
    if (existingMeta?.finalized && existingMeta.finalizedResult) {
      return existingMeta.finalizedResult;
    }

    const baseUrl = this.getSidecarBaseUrl();
    let statusResp: Response;
    try {
      statusResp = await fetch(`${baseUrl}/documents/jobs/${encodeURIComponent(jobId)}`);
    } catch {
      throw AppError.badRequest(
        'AUTO_DOC_SIDECAR_UNREACHABLE',
        'Tidak dapat menghubungi layanan Auto Document Generator.'
      );
    }

    const jobData: any = await statusResp.json().catch(() => ({}));
    if (!statusResp.ok) {
      throw AppError.notFound('AUTO_DOC_JOB_NOT_FOUND', jobData?.detail || `Job '${jobId}' tidak ditemukan.`);
    }

    if (jobData.status !== 'done') {
      return {
        job_id: jobId,
        status: jobData.status,
        progress: jobData.progress || 'Menyusun dokumen dari 10 Section KMS...',
        error: jobData.error || null,
        error_status: jobData.error_status || null
      };
    }

    if (this.finalizingJobs.has(jobId)) {
      return {
        job_id: jobId,
        status: 'running',
        progress: 'Menyelesaikan penyusunan berkas dokumen...'
      };
    }

    this.finalizingJobs.add(jobId);
    try {
      const meta: ActiveSectionExportMeta = existingMeta || {
        appId,
        versionId,
        versionNumber: '1.0.0',
        applicationName: 'Aplikasi KMS',
        documentType: (jobData.document_type as any) || 'BOTH',
        mode: 'AI_ENRICHED',
        readOnlyExport: true,
        syncMissingDiagrams: false,
        includeDrawioBundle: false,
        finalized: false
      };

      const downloadUrls: Record<string, string> = {};
      const baseDownload = `/applications/${appId}/versions/${versionId}/documents/generate-from-sections/${jobId}/download`;
      if (meta.documentType === 'SDD' || meta.documentType === 'BOTH') {
        downloadUrls.sdd = `${baseDownload}?doc_type=SDD`;
      }
      if (meta.documentType === 'UAT' || meta.documentType === 'BOTH') {
        downloadUrls.uat = `${baseDownload}?doc_type=UAT`;
      }

      if (meta.readOnlyExport) {
        const readOnlyResult = {
          job_id: jobId,
          status: 'done',
          read_only_export: true,
          progress: 'Dokumen siap diunduh (Mode Export Read-Only).',
          saved_documents: [],
          synced_diagrams: null,
          download_urls: downloadUrls
        };
        meta.finalized = true;
        meta.finalizedResult = readOnlyResult;
        this.exportJobStore.set(jobId, meta);
        return readOnlyResult;
      }

      let contractPayload: any = null;
      try {
        const contentResp = await fetch(`${baseUrl}/documents/jobs/${encodeURIComponent(jobId)}/content`);
        if (contentResp.ok) {
          contractPayload = await contentResp.json();
        }
      } catch {
        // Optional content payload
      }

      const appSummary = (contractPayload?.contract_b?.app_description || '').trim() || null;
      const savedDocuments: any[] = [];
      const cleanAppSlug = meta.applicationName.replace(/[^a-zA-Z0-9_-]+/g, '_');

      if (meta.documentType === 'SDD' || meta.documentType === 'BOTH') {
        const sddResp = await fetch(`${baseUrl}/documents/jobs/${encodeURIComponent(jobId)}/download?doc_type=SDD`);
        if (sddResp.ok) {
          const buf = Buffer.from(await sddResp.arrayBuffer());
          const sddDoc = await AutoDocHelper.saveBufferAsSection10Document({
            appId,
            versionId,
            versionNumber: meta.versionNumber,
            documentName: `Solution Design Document (SDD) - ${meta.applicationName}`.slice(0, 150),
            category: 'FSD',
            originalFileName: `SDD_${cleanAppSlug}_v${meta.versionNumber}.docx`,
            summary: appSummary,
            buffer: buf
          });
          savedDocuments.push(sddDoc);
        }
      }

      if (meta.documentType === 'UAT' || meta.documentType === 'BOTH') {
        const uatQuery = meta.documentType === 'BOTH' ? '?doc_type=UAT' : '';
        const uatResp = await fetch(`${baseUrl}/documents/jobs/${encodeURIComponent(jobId)}/download${uatQuery}`);
        if (uatResp.ok) {
          const buf = Buffer.from(await uatResp.arrayBuffer());
          const uatDoc = await AutoDocHelper.saveBufferAsSection10Document({
            appId,
            versionId,
            versionNumber: meta.versionNumber,
            documentName: `Dokumen User Acceptance Testing (UAT) - ${meta.applicationName}`.slice(0, 150),
            category: 'UAT',
            originalFileName: `UAT_${cleanAppSlug}_v${meta.versionNumber}.docx`,
            summary: appSummary ? `Skenario pengujian UAT — ${appSummary}` : null,
            buffer: buf
          });
          savedDocuments.push(uatDoc);
        }
      }

      if (meta.includeDrawioBundle && jobData.diagrams_url) {
        try {
          const drawioResp = await fetch(`${baseUrl}/documents/jobs/${encodeURIComponent(jobId)}/diagrams`);
          if (drawioResp.ok) {
            const buf = Buffer.from(await drawioResp.arrayBuffer());
            const drawioDoc = await AutoDocHelper.saveBufferAsSection10Document({
              appId,
              versionId,
              versionNumber: meta.versionNumber,
              documentName: `Paket Editable Activity Diagrams (.drawio) - ${meta.applicationName}`.slice(0, 150),
              category: 'ARCHITECTURE',
              originalFileName: `Activity_Diagrams_${cleanAppSlug}_v${meta.versionNumber}.zip`,
              summary: 'Bundel file .drawio Activity Diagram hasil kompilasi dari 10 Section KMS.',
              buffer: buf
            });
            savedDocuments.push(drawioDoc);
          }
        } catch {
          // Optional bundle
        }
      }

      let syncedDiagrams = null;
      if (meta.syncMissingDiagrams && contractPayload?.rendered_diagrams) {
        syncedDiagrams = await KmsDocExportHelper.syncMissingDiagramsToDatabase(
          appId,
          versionId,
          contractPayload.rendered_diagrams
        );
      }

      if (savedDocuments.length > 0) {
        await NotificationHelper.notifyDocumentUploadedByMember(
          appId,
          versionId,
          savedDocuments[0].document_name,
          savedDocuments[0].category,
          user
        );
      }

      const finalResponse = {
        job_id: jobId,
        status: 'done',
        read_only_export: false,
        progress: 'Selesai! Dokumen .docx (SHA-256) berhasil disimpan ke Section 10 dan siap diunduh.',
        saved_documents: savedDocuments,
        synced_diagrams: syncedDiagrams,
        download_urls: downloadUrls
      };

      meta.finalized = true;
      meta.finalizedResult = finalResponse;
      this.exportJobStore.set(jobId, meta);
      return finalResponse;
    } finally {
      this.finalizingJobs.delete(jobId);
    }
  }

  /**
   * Streams generated `.docx` (`SDD` or `UAT`) directly from Python Sidecar to caller.
   */
  static async downloadGeneratedExport(
    appId: string,
    versionId: string,
    jobId: string,
    docType: 'SDD' | 'UAT'
  ) {
    const meta = this.exportJobStore.get(jobId);
    if (!meta || meta.appId !== appId || meta.versionId !== versionId) {
      throw AppError.notFound('AUTO_DOC_JOB_NOT_FOUND', 'Berkas hasil generate untuk job ini tidak ditemukan.');
    }

    const baseUrl = this.getSidecarBaseUrl();
    const queryType =
      docType === 'UAT' && meta.documentType === 'BOTH'
        ? '?doc_type=UAT'
        : docType === 'SDD'
          ? '?doc_type=SDD'
          : '';
    const resp = await fetch(`${baseUrl}/documents/jobs/${encodeURIComponent(jobId)}/download${queryType}`);
    if (!resp.ok) {
      throw AppError.notFound(
        'AUTO_DOC_FILE_NOT_FOUND',
        'Berkas .docx belum tersedia atau sudah kedaluwarsa di sidecar.'
      );
    }

    const buffer = Buffer.from(await resp.arrayBuffer());
    const cleanSlug = meta.applicationName.replace(/[^a-zA-Z0-9_-]+/g, '_');
    const filename = `${docType}_${cleanSlug}_v${meta.versionNumber}.docx`;

    return {
      buffer,
      filename,
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    };
  }
}

export default KmsDocExportService;
