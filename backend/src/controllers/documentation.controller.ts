import { Request, Response, NextFunction } from 'express';
import { DocumentationService } from '@/services/documentation.service';
import { ApiResponse } from '@/utils/api-response';
import { AppError } from '@/utils/app-error';
import { cleanupUploadedFiles } from '@/utils/file-hash';
import {
  upsertAboutSchema,
  upsertInformationSchema,
  linkItemSchema,
  batchReplaceLinksSchema,
  batchReplaceRolesSchema,
  roleItemSchema,
  upsertFeatureSchema,
  createFeatureFlowSchema,
  createFeatureScreenSchema,
  architectureLayerItemSchema,
  batchReplaceArchitectureSchema,
  techStackItemSchema,
  batchReplaceTechStackSchema,
  historyItemSchema,
  batchReplaceHistorySchema,
  teamDeveloperItemSchema,
  batchReplaceTeamSchema,
  uploadDocumentMetadataSchema
} from '@/validations/documentation.validation';

export class DocumentationController {

  static async getAllSections(req: Request, res: Response, next: NextFunction) {
    try {
      const { appId, versionId } = req.params;
      const data = await DocumentationService.getAllSections(appId, versionId);
      return ApiResponse.success(res, 'Seluruh seksi dokumentasi versi berhasil diambil.', data);
    } catch (error) {
      next(error);
    }
  }

  static async upsertAbout(req: Request, res: Response, next: NextFunction) {
    try {
      const { appId, versionId } = req.params;
      const validated = upsertAboutSchema.parse(req.body);
      const data = await DocumentationService.upsertAbout(appId, versionId, validated);
      return ApiResponse.success(res, 'Seksi About berhasil disimpan.', data);
    } catch (error) {
      next(error);
    }
  }

  static async upsertInformation(req: Request, res: Response, next: NextFunction) {
    try {
      const { appId, versionId } = req.params;
      const validated = upsertInformationSchema.parse(req.body);
      const data = await DocumentationService.upsertInformation(appId, versionId, validated);
      return ApiResponse.success(res, 'Seksi Information berhasil disimpan.', data);
    } catch (error) {
      next(error);
    }
  }

  static async replaceLinks(req: Request, res: Response, next: NextFunction) {
    try {
      const { appId, versionId } = req.params;
      const validated = batchReplaceLinksSchema.parse(req.body);
      const data = await DocumentationService.replaceLinks(appId, versionId, validated);
      return ApiResponse.success(res, 'Seksi Links berhasil diperbarui.', data);
    } catch (error) {
      next(error);
    }
  }

  static async createLink(req: Request, res: Response, next: NextFunction) {
    try {
      const { appId, versionId } = req.params;
      if (Array.isArray(req.body?.items)) {
        const validated = batchReplaceLinksSchema.parse(req.body);
        const data = await DocumentationService.replaceLinks(appId, versionId, validated);
        return ApiResponse.success(res, 'Seksi Links berhasil disimpan.', data, 201);
      }
      const validated = linkItemSchema.parse(req.body);
      const data = await DocumentationService.createLink(appId, versionId, validated);
      return ApiResponse.success(res, 'Tautan aplikasi berhasil ditambahkan.', data, 201);
    } catch (error) {
      next(error);
    }
  }

  static async deleteLink(req: Request, res: Response, next: NextFunction) {
    try {
      const { appId, versionId, linkId } = req.params;
      await DocumentationService.deleteLink(appId, versionId, linkId);
      return ApiResponse.success(res, 'Tautan aplikasi berhasil dihapus.', null);
    } catch (error) {
      next(error);
    }
  }

  static async replaceRoles(req: Request, res: Response, next: NextFunction) {
    try {
      const { appId, versionId } = req.params;
      const validated = batchReplaceRolesSchema.parse(req.body);
      const data = await DocumentationService.replaceRoles(appId, versionId, validated);
      return ApiResponse.success(res, 'Seksi Roles berhasil diperbarui.', data);
    } catch (error) {
      next(error);
    }
  }

  static async createRole(req: Request, res: Response, next: NextFunction) {
    try {
      const { appId, versionId } = req.params;
      if (Array.isArray(req.body?.items)) {
        const validated = batchReplaceRolesSchema.parse(req.body);
        const data = await DocumentationService.replaceRoles(appId, versionId, validated);
        return ApiResponse.success(res, 'Seksi Roles berhasil disimpan.', data, 201);
      }
      const validated = roleItemSchema.parse(req.body);
      const data = await DocumentationService.createRole(appId, versionId, validated);
      return ApiResponse.success(res, 'Peran aplikasi berhasil ditambahkan.', data, 201);
    } catch (error) {
      next(error);
    }
  }

  static async deleteRole(req: Request, res: Response, next: NextFunction) {
    try {
      const { appId, versionId, roleId } = req.params;
      await DocumentationService.deleteRole(appId, versionId, roleId);
      return ApiResponse.success(res, 'Peran aplikasi berhasil dihapus.', null);
    } catch (error) {
      next(error);
    }
  }

  static async listRoleUseCases(req: Request, res: Response, next: NextFunction) {
    try {
      const { appId, versionId } = req.params;
      const data = await DocumentationService.listRoleUseCases(appId, versionId);
      return ApiResponse.success(res, 'Daftar lampiran Use Case berhasil diambil.', data);
    } catch (error) {
      next(error);
    }
  }

  static async uploadRoleUseCases(req: Request, res: Response, next: NextFunction) {
    try {
      const { appId, versionId } = req.params;
      const files = Array.isArray(req.files) ? (req.files as Express.Multer.File[]) : [];
      if (files.length === 0) {
        return ApiResponse.error(
          res,
          'Minimal satu berkas gambar atau PDF wajib disertakan.',
          'FILES_REQUIRED',
          400
        );
      }

      const title = typeof req.body?.title === 'string' ? req.body.title : undefined;
      const data = await DocumentationService.uploadRoleUseCases(appId, versionId, files, title);
      return ApiResponse.success(res, 'Lampiran Use Case berhasil diunggah.', data, 201);
    } catch (error) {
      cleanupUploadedFiles(req);
      next(error);
    }
  }

  static async deleteRoleUseCase(req: Request, res: Response, next: NextFunction) {
    try {
      const { appId, versionId, attachmentId } = req.params;
      await DocumentationService.deleteRoleUseCase(appId, versionId, attachmentId);
      return ApiResponse.success(res, 'Lampiran Use Case berhasil dihapus.', null);
    } catch (error) {
      next(error);
    }
  }

  static async createFeature(req: Request, res: Response, next: NextFunction) {
    try {
      const { appId, versionId } = req.params;
      const validated = upsertFeatureSchema.parse(req.body);
      const data = await DocumentationService.createFeature(appId, versionId, validated);
      return ApiResponse.success(res, 'Fitur aplikasi berhasil ditambahkan.', data, 201);
    } catch (error) {
      next(error);
    }
  }

  static async updateFeature(req: Request, res: Response, next: NextFunction) {
    try {
      const { appId, versionId, featureId } = req.params;
      const validated = upsertFeatureSchema.parse(req.body);
      const data = await DocumentationService.updateFeature(appId, versionId, featureId, validated);
      return ApiResponse.success(res, 'Fitur aplikasi berhasil diperbarui.', data);
    } catch (error) {
      next(error);
    }
  }

  static async deleteFeature(req: Request, res: Response, next: NextFunction) {
    try {
      const { appId, versionId, featureId } = req.params;
      await DocumentationService.deleteFeature(appId, versionId, featureId);
      return ApiResponse.success(res, 'Fitur aplikasi berhasil dihapus.', null);
    } catch (error) {
      next(error);
    }
  }

  static async addFeatureFlow(req: Request, res: Response, next: NextFunction) {
    try {
      const { appId, versionId, featureId } = req.params;
      const validated = createFeatureFlowSchema.parse(req.body);
      const data = await DocumentationService.addFeatureFlow(
        appId,
        versionId,
        featureId,
        validated,
        req.file?.filename
      );
      return ApiResponse.success(res, 'Diagram alur proses fitur berhasil ditambahkan.', data, 201);
    } catch (error) {
      cleanupUploadedFiles(req);
      next(error);
    }
  }

  static async deleteFeatureFlow(req: Request, res: Response, next: NextFunction) {
    try {
      const { appId, versionId, featureId, flowId } = req.params;
      await DocumentationService.deleteFeatureFlow(appId, versionId, featureId, flowId);
      return ApiResponse.success(res, 'Diagram alur proses fitur berhasil dihapus.', null);
    } catch (error) {
      next(error);
    }
  }

  static async addFeatureScreen(req: Request, res: Response, next: NextFunction) {
    try {
      const { appId, versionId, featureId } = req.params;
      const validated = createFeatureScreenSchema.parse(req.body);
      const data = await DocumentationService.addFeatureScreen(
        appId,
        versionId,
        featureId,
        validated,
        req.file?.filename
      );
      return ApiResponse.success(res, 'Mockup layar fitur berhasil ditambahkan.', data, 201);
    } catch (error) {
      cleanupUploadedFiles(req);
      next(error);
    }
  }

  static async deleteFeatureScreen(req: Request, res: Response, next: NextFunction) {
    try {
      const { appId, versionId, featureId, screenId } = req.params;
      await DocumentationService.deleteFeatureScreen(appId, versionId, featureId, screenId);
      return ApiResponse.success(res, 'Mockup layar fitur berhasil dihapus.', null);
    } catch (error) {
      next(error);
    }
  }

  static async replaceArchitecture(req: Request, res: Response, next: NextFunction) {
    try {
      const { appId, versionId } = req.params;
      const validated = batchReplaceArchitectureSchema.parse(req.body);
      const data = await DocumentationService.replaceArchitecture(appId, versionId, validated);
      return ApiResponse.success(res, 'Seksi Architecture Layers berhasil diperbarui.', data);
    } catch (error) {
      next(error);
    }
  }

  static async createArchitectureLayer(req: Request, res: Response, next: NextFunction) {
    try {
      const { appId, versionId } = req.params;
      if (Array.isArray(req.body?.items)) {
        const validated = batchReplaceArchitectureSchema.parse(req.body);
        const data = await DocumentationService.replaceArchitecture(appId, versionId, validated);
        return ApiResponse.success(res, 'Seksi Architecture Layers berhasil disimpan.', data, 201);
      }
      const validated = architectureLayerItemSchema.parse(req.body);
      const data = await DocumentationService.createArchitectureLayer(appId, versionId, validated);
      return ApiResponse.success(res, 'Layer arsitektur berhasil ditambahkan.', data, 201);
    } catch (error) {
      next(error);
    }
  }

  static async deleteArchitectureLayer(req: Request, res: Response, next: NextFunction) {
    try {
      const { appId, versionId, layerId } = req.params;
      await DocumentationService.deleteArchitectureLayer(appId, versionId, layerId);
      return ApiResponse.success(res, 'Layer arsitektur berhasil dihapus.', null);
    } catch (error) {
      next(error);
    }
  }

  static async listArchitectureDiagrams(req: Request, res: Response, next: NextFunction) {
    try {
      const { appId, versionId } = req.params;
      const data = await DocumentationService.listArchitectureDiagrams(appId, versionId);
      return ApiResponse.success(res, 'Daftar diagram arsitektur & ERD berhasil diambil.', data);
    } catch (error) {
      next(error);
    }
  }

  static async uploadArchitectureDiagrams(req: Request, res: Response, next: NextFunction) {
    try {
      const { appId, versionId } = req.params;
      const files = Array.isArray(req.files) ? req.files : [];
      if (files.length === 0) {
        return ApiResponse.error(
          res,
          'Minimal 1 berkas gambar diagram arsitektur / ERD wajib diunggah.',
          'FILE_REQUIRED',
          400
        );
      }
      const diagramType = typeof req.body?.diagram_type === 'string' ? req.body.diagram_type : undefined;
      const title = typeof req.body?.title === 'string' ? req.body.title : undefined;
      const data = await DocumentationService.uploadArchitectureDiagrams(
        appId,
        versionId,
        files,
        diagramType,
        title
      );
      return ApiResponse.success(res, 'Diagram arsitektur / ERD berhasil diunggah.', data, 201);
    } catch (error) {
      cleanupUploadedFiles(req);
      next(error);
    }
  }

  static async deleteArchitectureDiagram(req: Request, res: Response, next: NextFunction) {
    try {
      const { appId, versionId, diagramId } = req.params;
      await DocumentationService.deleteArchitectureDiagram(appId, versionId, diagramId);
      return ApiResponse.success(res, 'Diagram arsitektur / ERD berhasil dihapus.', null);
    } catch (error) {
      next(error);
    }
  }

  static async replaceTechStack(req: Request, res: Response, next: NextFunction) {
    try {
      const { appId, versionId } = req.params;
      const validated = batchReplaceTechStackSchema.parse(req.body);
      const data = await DocumentationService.replaceTechStack(appId, versionId, validated);
      return ApiResponse.success(res, 'Seksi Technology Stack berhasil diperbarui.', data);
    } catch (error) {
      next(error);
    }
  }

  static async createTechStack(req: Request, res: Response, next: NextFunction) {
    try {
      const { appId, versionId } = req.params;
      if (Array.isArray(req.body?.items)) {
        const validated = batchReplaceTechStackSchema.parse(req.body);
        const data = await DocumentationService.replaceTechStack(appId, versionId, validated);
        return ApiResponse.success(res, 'Seksi Technology Stack berhasil disimpan.', data, 201);
      }
      const validated = techStackItemSchema.parse(req.body);
      const data = await DocumentationService.createTechStack(appId, versionId, validated);
      return ApiResponse.success(res, 'Item teknologi berhasil ditambahkan.', data, 201);
    } catch (error) {
      next(error);
    }
  }

  static async deleteTechStack(req: Request, res: Response, next: NextFunction) {
    try {
      const { appId, versionId, techId } = req.params;
      await DocumentationService.deleteTechStack(appId, versionId, techId);
      return ApiResponse.success(res, 'Item teknologi berhasil dihapus.', null);
    } catch (error) {
      next(error);
    }
  }

  static async replaceHistory(req: Request, res: Response, next: NextFunction) {
    try {
      const { appId, versionId } = req.params;
      const validated = batchReplaceHistorySchema.parse(req.body);
      const data = await DocumentationService.replaceHistory(appId, versionId, validated);
      return ApiResponse.success(res, 'Seksi Development History berhasil diperbarui.', data);
    } catch (error) {
      next(error);
    }
  }

  static async createHistory(req: Request, res: Response, next: NextFunction) {
    try {
      const { appId, versionId } = req.params;
      if (Array.isArray(req.body?.items)) {
        const validated = batchReplaceHistorySchema.parse(req.body);
        const data = await DocumentationService.replaceHistory(appId, versionId, validated);
        return ApiResponse.success(res, 'Seksi Development History berhasil disimpan.', data, 201);
      }
      const validated = historyItemSchema.parse(req.body);
      const data = await DocumentationService.createHistory(appId, versionId, validated);
      return ApiResponse.success(res, 'Riwayat pengembangan berhasil ditambahkan.', data, 201);
    } catch (error) {
      next(error);
    }
  }

  static async deleteHistory(req: Request, res: Response, next: NextFunction) {
    try {
      const { appId, versionId, historyId } = req.params;
      await DocumentationService.deleteHistory(appId, versionId, historyId);
      return ApiResponse.success(res, 'Riwayat pengembangan berhasil dihapus.', null);
    } catch (error) {
      next(error);
    }
  }

  static async replaceTeam(req: Request, res: Response, next: NextFunction) {
    try {
      const { appId, versionId } = req.params;
      const validated = batchReplaceTeamSchema.parse(req.body);
      const data = await DocumentationService.replaceTeam(appId, versionId, validated);
      return ApiResponse.success(res, 'Seksi Team Developers berhasil diperbarui.', data);
    } catch (error) {
      next(error);
    }
  }

  static async createTeamMember(req: Request, res: Response, next: NextFunction) {
    try {
      const { appId, versionId } = req.params;
      if (Array.isArray(req.body?.items)) {
        const validated = batchReplaceTeamSchema.parse(req.body);
        const data = await DocumentationService.replaceTeam(appId, versionId, validated);
        return ApiResponse.success(res, 'Seksi Team Developers berhasil disimpan.', data, 201);
      }
      const validated = teamDeveloperItemSchema.parse(req.body);
      const data = await DocumentationService.createTeamMember(appId, versionId, validated);
      return ApiResponse.success(res, 'Anggota tim pengembang berhasil ditambahkan.', data, 201);
    } catch (error) {
      next(error);
    }
  }

  static async deleteTeamMember(req: Request, res: Response, next: NextFunction) {
    try {
      const { appId, versionId, memberId } = req.params;
      await DocumentationService.deleteTeamMember(appId, versionId, memberId);
      return ApiResponse.success(res, 'Anggota tim pengembang berhasil dihapus.', null);
    } catch (error) {
      next(error);
    }
  }

  static async listDocuments(req: Request, res: Response, next: NextFunction) {
    try {
      const { appId, versionId } = req.params;
      const data = await DocumentationService.listDocuments(appId, versionId);
      return ApiResponse.success(res, 'Daftar dokumen teknis berhasil diambil.', data);
    } catch (error) {
      next(error);
    }
  }

  static async uploadDocument(req: Request, res: Response, next: NextFunction) {
    try {
      const { appId, versionId } = req.params;
      if (!req.file) {
        return ApiResponse.error(
          res,
          'Berkas dokumen wajib disertakan.',
          'FILE_REQUIRED',
          400
        );
      }

      const validated = uploadDocumentMetadataSchema.parse(req.body);
      const data = await DocumentationService.uploadDocumentFile(
        appId,
        versionId,
        validated,
        req.file,
        req.user
      );

      return ApiResponse.success(
        res,
        'Dokumen berhasil diunggah dan sidik jari SHA-256 telah diverifikasi.',
        data,
        201
      );
    } catch (error) {
      cleanupUploadedFiles(req);
      next(error);
    }
  }

  static async downloadDocument(req: Request, res: Response, next: NextFunction) {
    try {
      const { appId, versionId, docId } = req.params;
      const { absolutePath, originalFileName } = await DocumentationService.getDocumentForDownload(
        appId,
        versionId,
        docId
      );
      res.download(absolutePath, originalFileName);
    } catch (error) {
      next(error);
    }
  }

  static async deleteDocument(req: Request, res: Response, next: NextFunction) {
    try {
      const { appId, versionId, docId } = req.params;
      await DocumentationService.deleteDocument(appId, versionId, docId);
      return ApiResponse.success(res, 'Dokumen berhasil dihapus.', null);
    } catch (error) {
      next(error);
    }
  }
}

export default DocumentationController;
