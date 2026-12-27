import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { Prisma } from '@prisma/client';
import { prisma } from '@/config/database';
import { UserSession } from '@/middlewares/auth.middleware';
import { AppError, assertFound } from '@/utils/app-error';
import { calculateFileHash, deleteFileSafe, resolveSafeStoragePath } from '@/utils/file-hash';
import { ApplicationMapper } from '@/mappers';
import { VersionHelper } from '@/helpers/version.helper';
import { NotificationHelper } from '@/helpers/notification.helper';
import {
  UpsertAboutInput,
  UpsertInformationInput,
  BatchReplaceLinksInput,
  BatchReplaceRolesInput,
  RoleItemInput,
  UpsertFeatureInput,
  CreateFeatureFlowInput,
  CreateFeatureScreenInput,
  BatchReplaceArchitectureInput,
  BatchReplaceTechStackInput,
  BatchReplaceHistoryInput,
  BatchReplaceTeamInput,
  UploadDocumentMetadataInput
} from '@/validations/documentation.validation';

export class DocumentationService {
  // Bulk read all 10 sections

  static async getAllSections(appId: string, versionId: string) {
    await VersionHelper.verifyVersionExists(appId, versionId);

    const data = await prisma.application_versions.findUnique({
      where: { id: versionId },
      include: {
        about: true,
        information: true,
        links: { orderBy: { created_at: 'asc' } },
        roles: { orderBy: { created_at: 'asc' } },
        features: {
          include: {
            role_accesses: { include: { role: { select: { id: true, role_name: true } } } },
            flows: { orderBy: { created_at: 'asc' } },
            screens: { orderBy: { created_at: 'asc' } }
          }
        },
        layers: { orderBy: { layer_order: 'asc' } },
        architecture_diagrams: { orderBy: { created_at: 'asc' } },
        tech_stacks: { orderBy: { category: 'asc' } },
        history: { orderBy: { history_date: 'desc' } },
        team: true,
        documents: { orderBy: { last_updated: 'desc' } },
        role_attachments: { orderBy: { created_at: 'asc' } }
      }
    });

    return {
      version_id: data!.id,
      version_number: data!.version_number,
      status: data!.status,
      is_active: data!.is_active,
      sections: {
        about: data!.about ?? null,
        information: data!.information ?? null,
        links: data!.links,
        roles: data!.roles,
        role_use_cases: data!.role_attachments.map((a) => ApplicationMapper.toRoleAttachmentDto(a)),
        features: data!.features.map((f) => ApplicationMapper.toFeatureDto(f)),
        architecture: data!.layers,
        architecture_diagrams: (data!.architecture_diagrams || []).map((d) =>
          ApplicationMapper.toArchitectureDiagramDto(d)
        ),
        tech_stacks: data!.tech_stacks,
        history: data!.history,
        team: data!.team,
        documents: data!.documents.map((d) => ApplicationMapper.toDocumentDto(d))
      }
    };
  }

  // Section 1: About

  static async upsertAbout(appId: string, versionId: string, input: UpsertAboutInput) {
    await VersionHelper.verifyEditableVersion(appId, versionId);

    return await prisma.application_about.upsert({
      where: { application_version_id: versionId },
      create: {
        application_version_id: versionId,
        overview: input.overview,
        objective: input.objective,
        target_user: input.target_user
      },
      update: {
        overview: input.overview,
        objective: input.objective,
        target_user: input.target_user
      }
    });
  }

  // Section 2: Information

  static async upsertInformation(appId: string, versionId: string, input: UpsertInformationInput) {
    await VersionHelper.verifyEditableVersion(appId, versionId);

    const parseDateValue = (val?: string | null) => {
      if (!val) return null;
      const trimmed = val.trim();
      if (/^\d{4}$/.test(trimmed)) return new Date(`${trimmed}-01-01`);
      return new Date(trimmed);
    };

    const payload = {
      status: input.status ?? null,
      first_developed: parseDateValue(input.first_developed),
      last_updated: input.last_updated ? new Date(input.last_updated) : new Date(),
      total_users: input.total_users ?? null,
      developer: input.developer ?? null,
      solution_design_no: input.solution_design_no ?? null,
      rfc_number: input.rfc_number ?? null,
      work_order_number: input.work_order_number ?? null,
      document_classification: input.document_classification ?? null,
      dev_system_type: input.dev_system_type ?? null,
      business_relationship_no: input.business_relationship_no ?? null,
      business_it_solution_no: input.business_it_solution_no ?? null,
      value_chain: input.value_chain ?? null,
      application_landscape: input.application_landscape ?? null,
      business_requestor: input.business_requestor ?? null,
      business_user: input.business_user ?? null,
      value_rp: input.value_rp ?? null,
      coverage_area: input.coverage_area ?? null,
      access_internal: input.access_internal ?? null,
      access_internal_remark: input.access_internal_remark ?? null,
      access_published_internet: input.access_published_internet ?? null,
      access_published_internet_remark: input.access_published_internet_remark ?? null,
      security_penetration_test: input.security_penetration_test ?? null,
      security_secure_coding: input.security_secure_coding ?? null,
      security_reverse_proxy: input.security_reverse_proxy ?? null
    };

    return await prisma.application_information.upsert({
      where: { application_version_id: versionId },
      create: { application_version_id: versionId, ...payload },
      update: payload
    });
  }

  // Shared generic helpers for simple list sections (Links, Architecture Layers, Tech Stack, History, Team)

  private static async replaceVersionList<TRow extends Record<string, unknown>, TResult>(
    appId: string,
    versionId: string,
    getDelegate: (tx: Prisma.TransactionClient) => {
      deleteMany: (args: any) => Promise<any>;
      createMany: (args: any) => Promise<any>;
      findMany: (args: any) => Promise<TResult[]>;
    },
    rows: TRow[],
    orderBy?: Record<string, 'asc' | 'desc'>
  ): Promise<TResult[]> {
    return await prisma.$transaction(async (tx) => {
      await VersionHelper.verifyEditableVersion(appId, versionId, tx);
      const delegate = getDelegate(tx);
      await delegate.deleteMany({ where: { application_version_id: versionId } });
      if (rows.length > 0) {
        await delegate.createMany({ data: rows });
      }
      return await delegate.findMany({
        where: { application_version_id: versionId },
        ...(orderBy ? { orderBy } : {})
      });
    });
  }

  private static async deleteVersionRecord(
    appId: string,
    versionId: string,
    delegate: {
      findFirst: (args: any) => Promise<any>;
      delete: (args: any) => Promise<any>;
    },
    id: string,
    errorCode: string,
    errorMsg: string
  ): Promise<null> {
    await VersionHelper.verifyEditableVersion(appId, versionId);
    const existing = await delegate.findFirst({ where: { id, application_version_id: versionId } });
    assertFound(existing, errorCode, errorMsg);
    await delegate.delete({ where: { id } });
    return null;
  }

  // Section 3: Links

  static async replaceLinks(appId: string, versionId: string, input: BatchReplaceLinksInput) {
    return this.replaceVersionList(
      appId,
      versionId,
      (tx) => tx.application_links,
      input.items.map((item) => ({
        application_version_id: versionId,
        link_type: item.link_type,
        label: item.label,
        url: item.url
      })),
      { created_at: 'asc' }
    );
  }

  static async createLink(appId: string, versionId: string, input: { link_type: string; label: string; url: string }) {
    await VersionHelper.verifyEditableVersion(appId, versionId);
    return await prisma.application_links.create({
      data: {
        application_version_id: versionId,
        link_type: input.link_type,
        label: input.label,
        url: input.url
      }
    });
  }

  static async deleteLink(appId: string, versionId: string, linkId: string) {
    return this.deleteVersionRecord(
      appId,
      versionId,
      prisma.application_links,
      linkId,
      'LINK_NOT_FOUND',
      'Tautan aplikasi tidak ditemukan.'
    );
  }

  // Section 4: Roles

  static async replaceRoles(appId: string, versionId: string, input: BatchReplaceRolesInput) {
    return await prisma.$transaction(async (tx) => {
      await VersionHelper.verifyEditableVersion(appId, versionId, tx);

      const existingItems = input.items.filter((i) => Boolean(i.id));
      const newItems = input.items.filter((i) => !i.id);
      const incomingIds = existingItems.map((i) => i.id!);

      if (incomingIds.length > 0) {
        const validRows = await tx.application_roles.findMany({
          where: { application_version_id: versionId },
          select: { id: true }
        });
        const validIdSet = new Set(validRows.map((r) => r.id));
        for (const id of incomingIds) {
          if (!validIdSet.has(id)) {
            throw AppError.forbidden(
              'FORBIDDEN_RESOURCE',
              'ID peran tidak termasuk dalam versi aplikasi ini.'
            );
          }
        }
      }

      await tx.application_roles.deleteMany({
        where: {
          application_version_id: versionId,
          ...(incomingIds.length > 0 ? { id: { notIn: incomingIds } } : {})
        }
      });

      if (existingItems.length > 0) {
        await Promise.all(
          existingItems.map((item) =>
            tx.application_roles.updateMany({
              where: { id: item.id!, application_version_id: versionId },
              data: {
                role_name: item.role_name,
                access_level: item.access_level ?? null,
                description: item.description ?? null
              }
            })
          )
        );
      }

      if (newItems.length > 0) {
        await tx.application_roles.createMany({
          data: newItems.map((item) => ({
            application_version_id: versionId,
            role_name: item.role_name,
            access_level: item.access_level ?? null,
            description: item.description ?? null
          }))
        });
      }

      return await tx.application_roles.findMany({
        where: { application_version_id: versionId },
        orderBy: { created_at: 'asc' }
      });
    });
  }

  static async createRole(appId: string, versionId: string, input: RoleItemInput) {
    await VersionHelper.verifyEditableVersion(appId, versionId);

    return await prisma.application_roles.create({
      data: {
        application_version_id: versionId,
        role_name: input.role_name,
        access_level: input.access_level ?? null,
        description: input.description ?? null
      }
    });
  }

  static async deleteRole(appId: string, versionId: string, roleId: string) {
    await VersionHelper.verifyEditableVersion(appId, versionId);

    const role = await prisma.application_roles.findFirst({
      where: { id: roleId, application_version_id: versionId }
    });
    if (!role) throw AppError.notFound('ROLE_NOT_FOUND', 'Peran aplikasi tidak ditemukan.');

    await prisma.application_roles.delete({ where: { id: roleId } });
    return null;
  }

  static async listRoleUseCases(appId: string, versionId: string) {
    await VersionHelper.verifyVersionExists(appId, versionId);

    const attachments = await prisma.application_role_attachments.findMany({
      where: { application_version_id: versionId },
      orderBy: { created_at: 'asc' }
    });

    return attachments.map((a) => ApplicationMapper.toRoleAttachmentDto(a));
  }

  static async uploadRoleUseCases(
    appId: string,
    versionId: string,
    files: Express.Multer.File[],
    title?: string
  ) {
    await VersionHelper.verifyEditableVersion(appId, versionId);

    const hashedFiles = await Promise.all(
      files.map(async (file) => ({
        file,
        hash: await calculateFileHash(file.path)
      }))
    );

    const trimmedTitle = title?.trim();
    const records = hashedFiles.map(({ file, hash }) => ({
      id: crypto.randomUUID(),
      application_version_id: versionId,
      title: (trimmedTitle || file.originalname).slice(0, 150),
      file_name: file.originalname,
      file_url: `/storage/public/applications/${appId}/versions/${versionId}/role-usecases/${file.filename}`,
      mime_type: file.mimetype,
      file_size: BigInt(file.size),
      file_hash: hash
    }));

    const created = await prisma.$transaction(async (tx) => {
      await tx.application_role_attachments.createMany({ data: records });
      return await tx.application_role_attachments.findMany({
        where: { id: { in: records.map((r) => r.id) } },
        orderBy: { created_at: 'asc' }
      });
    });

    return created.map((a) => ApplicationMapper.toRoleAttachmentDto(a));
  }

  static async deleteRoleUseCase(appId: string, versionId: string, attachmentId: string) {
    await VersionHelper.verifyEditableVersion(appId, versionId);

    const existing = await prisma.application_role_attachments.findFirst({
      where: { id: attachmentId, application_version_id: versionId }
    });
    if (!existing) {
      throw AppError.notFound('ROLE_ATTACHMENT_NOT_FOUND', 'Lampiran Use Case tidak ditemukan.');
    }

    await prisma.application_role_attachments.delete({ where: { id: attachmentId } });
    deleteFileSafe(existing.file_url);
    return null;
  }

  // Section 5: Features, flows, & screens

  static async createFeature(appId: string, versionId: string, input: UpsertFeatureInput) {
    const created = await prisma.$transaction(async (tx) => {
      await VersionHelper.verifyEditableVersion(appId, versionId, tx);

      const feature = await tx.application_features.create({
        data: {
          application_version_id: versionId,
          feature_name: input.feature_name,
          description: input.description,
          build_date: input.build_date ? new Date(input.build_date) : null,
          last_updated: input.last_updated ? new Date(input.last_updated) : new Date()
        }
      });

      if (input.role_ids && input.role_ids.length > 0) {
        const validRoles = await tx.application_roles.findMany({
          where: { application_version_id: versionId, id: { in: input.role_ids } },
          select: { id: true }
        });

        if (validRoles.length > 0) {
          await tx.role_feature_access.createMany({
            data: validRoles.map((r) => ({ role_id: r.id, feature_id: feature.id })),
            skipDuplicates: true
          });
        }
      }

      return await tx.application_features.findUnique({
        where: { id: feature.id },
        include: {
          role_accesses: { include: { role: { select: { id: true, role_name: true } } } },
          flows: true,
          screens: true
        }
      });
    });

    return ApplicationMapper.toFeatureDto(created);
  }

  static async updateFeature(appId: string, versionId: string, featureId: string, input: UpsertFeatureInput) {
    const updated = await prisma.$transaction(async (tx) => {
      await VersionHelper.verifyEditableVersion(appId, versionId, tx);

      const existing = await tx.application_features.findFirst({
        where: { id: featureId, application_version_id: versionId }
      });
      if (!existing) throw AppError.notFound('FEATURE_NOT_FOUND', 'Fitur aplikasi tidak ditemukan.');

      await tx.application_features.update({
        where: { id: featureId },
        data: {
          feature_name: input.feature_name,
          description: input.description,
          build_date: input.build_date ? new Date(input.build_date) : existing.build_date,
          last_updated: input.last_updated ? new Date(input.last_updated) : new Date()
        }
      });

      if (input.role_ids !== undefined) {
        await tx.role_feature_access.deleteMany({ where: { feature_id: featureId } });
        if (input.role_ids.length > 0) {
          const validRoles = await tx.application_roles.findMany({
            where: { application_version_id: versionId, id: { in: input.role_ids } },
            select: { id: true }
          });
          if (validRoles.length > 0) {
            await tx.role_feature_access.createMany({
              data: validRoles.map((r) => ({ role_id: r.id, feature_id: featureId })),
              skipDuplicates: true
            });
          }
        }
      }

      return await tx.application_features.findUnique({
        where: { id: featureId },
        include: {
          role_accesses: { include: { role: { select: { id: true, role_name: true } } } },
          flows: true,
          screens: true
        }
      });
    });

    return ApplicationMapper.toFeatureDto(updated);
  }

  static async deleteFeature(appId: string, versionId: string, featureId: string) {
    await VersionHelper.verifyEditableVersion(appId, versionId);

    const feature = await prisma.application_features.findFirst({
      where: { id: featureId, application_version_id: versionId },
      include: { flows: true, screens: true }
    });
    if (!feature) throw AppError.notFound('FEATURE_NOT_FOUND', 'Fitur aplikasi tidak ditemukan.');

    await prisma.application_features.delete({ where: { id: featureId } });

    const versionPublicPrefix = `/storage/public/applications/${appId}/versions/${versionId}/`;
    for (const flow of feature.flows) {
      if (flow.preview_url?.startsWith(versionPublicPrefix)) deleteFileSafe(flow.preview_url);
    }
    for (const screen of feature.screens) {
      if (screen.image_url?.startsWith(versionPublicPrefix)) deleteFileSafe(screen.image_url);
    }

    return null;
  }

  private static validateVersionAssetUrl(url: string, appId: string, versionId: string): void {
    const trimmed = url.trim();
    const versionPublicPrefix = `/storage/public/applications/${appId}/versions/${versionId}/`;
    if (trimmed.startsWith(versionPublicPrefix) && !trimmed.includes('..')) {
      return;
    }
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return;
      }
    } catch {
      // Fall through to error
    }
    throw AppError.badRequest(
      'INVALID_ASSET_URL',
      'URL aset gambar tidak valid atau berada di luar versi aplikasi ini.'
    );
  }

  static async addFeatureFlow(
    appId: string,
    versionId: string,
    featureId: string,
    input: CreateFeatureFlowInput,
    uploadedFilename?: string
  ) {
    await VersionHelper.verifyEditableVersion(appId, versionId);

    const feature = await prisma.application_features.findFirst({
      where: { id: featureId, application_version_id: versionId }
    });
    if (!feature) throw AppError.notFound('FEATURE_NOT_FOUND', 'Fitur aplikasi tidak ditemukan.');

    const previewUrl = uploadedFilename
      ? `/storage/public/applications/${appId}/versions/${versionId}/flows/${uploadedFilename}`
      : input.preview_url;

    if (!previewUrl) {
      throw AppError.badRequest('PREVIEW_REQUIRED', 'Gambar Activity Diagram wajib disertakan.');
    }

    if (!uploadedFilename) {
      this.validateVersionAssetUrl(previewUrl, appId, versionId);
    }

    return await prisma.feature_flows.create({
      data: {
        feature_id: featureId,
        flow_name: input.flow_name,
        flow_type: input.flow_type,
        source_url: input.source_url ?? null,
        preview_url: previewUrl,
        description: input.description ?? null
      }
    });
  }

  static async deleteFeatureFlow(appId: string, versionId: string, featureId: string, flowId: string) {
    await VersionHelper.verifyEditableVersion(appId, versionId);

    const flow = await prisma.feature_flows.findFirst({
      where: { id: flowId, feature_id: featureId, feature: { application_version_id: versionId } }
    });
    if (!flow) throw AppError.notFound('FLOW_NOT_FOUND', 'Activity Diagram fitur tidak ditemukan.');

    await prisma.feature_flows.delete({ where: { id: flowId } });
    const versionPublicPrefix = `/storage/public/applications/${appId}/versions/${versionId}/`;
    if (flow.preview_url?.startsWith(versionPublicPrefix)) {
      deleteFileSafe(flow.preview_url);
    }
    return null;
  }

  static async addFeatureScreen(
    appId: string,
    versionId: string,
    featureId: string,
    input: CreateFeatureScreenInput,
    uploadedFilename?: string
  ) {
    await VersionHelper.verifyEditableVersion(appId, versionId);

    const feature = await prisma.application_features.findFirst({
      where: { id: featureId, application_version_id: versionId }
    });
    if (!feature) throw AppError.notFound('FEATURE_NOT_FOUND', 'Fitur aplikasi tidak ditemukan.');

    const imageUrl = uploadedFilename
      ? `/storage/public/applications/${appId}/versions/${versionId}/screens/${uploadedFilename}`
      : input.image_url;

    if (!imageUrl) {
      throw AppError.badRequest('IMAGE_REQUIRED', 'Gambar tampilan layar wajib disertakan.');
    }

    if (!uploadedFilename) {
      this.validateVersionAssetUrl(imageUrl, appId, versionId);
    }

    return await prisma.feature_screens.create({
      data: {
        feature_id: featureId,
        screen_name: input.screen_name,
        description: input.description ?? null,
        image_url: imageUrl
      }
    });
  }

  static async deleteFeatureScreen(appId: string, versionId: string, featureId: string, screenId: string) {
    await VersionHelper.verifyEditableVersion(appId, versionId);

    const screen = await prisma.feature_screens.findFirst({
      where: { id: screenId, feature_id: featureId, feature: { application_version_id: versionId } }
    });
    if (!screen) throw AppError.notFound('SCREEN_NOT_FOUND', 'Mockup layar fitur tidak ditemukan.');

    await prisma.feature_screens.delete({ where: { id: screenId } });
    const versionPublicPrefix = `/storage/public/applications/${appId}/versions/${versionId}/`;
    if (screen.image_url?.startsWith(versionPublicPrefix)) {
      deleteFileSafe(screen.image_url);
    }
    return null;
  }

  // Section 6: Architecture layers

  static async replaceArchitecture(appId: string, versionId: string, input: BatchReplaceArchitectureInput) {
    return this.replaceVersionList(
      appId,
      versionId,
      (tx) => tx.application_architecture_layers,
      input.items.map((item) => ({
        application_version_id: versionId,
        layer_order: item.layer_order,
        layer_name: item.layer_name,
        layer_type: item.layer_type,
        description: item.description ?? null
      })),
      { layer_order: 'asc' }
    );
  }

  static async createArchitectureLayer(
    appId: string,
    versionId: string,
    input: { layer_order: number; layer_name: string; layer_type: string; description?: string | null }
  ) {
    await VersionHelper.verifyEditableVersion(appId, versionId);
    return await prisma.application_architecture_layers.create({
      data: {
        application_version_id: versionId,
        layer_order: input.layer_order,
        layer_name: input.layer_name,
        layer_type: input.layer_type,
        description: input.description ?? null
      }
    });
  }

  static async deleteArchitectureLayer(appId: string, versionId: string, layerId: string) {
    return this.deleteVersionRecord(
      appId,
      versionId,
      prisma.application_architecture_layers,
      layerId,
      'ARCHITECTURE_LAYER_NOT_FOUND',
      'Layer arsitektur tidak ditemukan.'
    );
  }

  static async listArchitectureDiagrams(appId: string, versionId: string) {
    await VersionHelper.verifyVersionExists(appId, versionId);

    const diagrams = await prisma.application_architecture_diagrams.findMany({
      where: { application_version_id: versionId },
      orderBy: { created_at: 'asc' }
    });

    return diagrams.map((d) => ApplicationMapper.toArchitectureDiagramDto(d));
  }

  static async uploadArchitectureDiagrams(
    appId: string,
    versionId: string,
    files: Express.Multer.File[],
    diagramType?: string,
    title?: string
  ) {
    await VersionHelper.verifyEditableVersion(appId, versionId);

    const normalizedType = (diagramType || 'SYSTEM_ARCHITECTURE').trim().toUpperCase();
    const hashedFiles = await Promise.all(
      files.map(async (file) => ({
        file,
        hash: await calculateFileHash(file.path)
      }))
    );

    const trimmedTitle = title?.trim();
    const records = hashedFiles.map(({ file, hash }) => ({
      id: crypto.randomUUID(),
      application_version_id: versionId,
      diagram_type: normalizedType,
      title: (trimmedTitle || file.originalname).slice(0, 150),
      file_name: file.originalname,
      file_url: `/storage/public/applications/${appId}/versions/${versionId}/architecture-diagrams/${file.filename}`,
      mime_type: file.mimetype,
      file_size: BigInt(file.size),
      file_hash: hash
    }));

    const created = await prisma.$transaction(async (tx) => {
      await tx.application_architecture_diagrams.createMany({ data: records });
      return await tx.application_architecture_diagrams.findMany({
        where: { id: { in: records.map((r) => r.id) } },
        orderBy: { created_at: 'asc' }
      });
    });

    return created.map((d) => ApplicationMapper.toArchitectureDiagramDto(d));
  }

  static async deleteArchitectureDiagram(appId: string, versionId: string, diagramId: string) {
    await VersionHelper.verifyEditableVersion(appId, versionId);

    const existing = await prisma.application_architecture_diagrams.findFirst({
      where: { id: diagramId, application_version_id: versionId }
    });
    if (!existing) {
      throw AppError.notFound('ARCH_DIAGRAM_NOT_FOUND', 'Diagram arsitektur / ERD tidak ditemukan.');
    }

    await prisma.application_architecture_diagrams.delete({ where: { id: diagramId } });
    deleteFileSafe(existing.file_url);
    return null;
  }

  // Section 7: Technology stack

  static async replaceTechStack(appId: string, versionId: string, input: BatchReplaceTechStackInput) {
    return this.replaceVersionList(
      appId,
      versionId,
      (tx) => tx.application_technology_stack,
      input.items.map((item) => ({
        application_version_id: versionId,
        category: item.category,
        technology_name: item.technology_name,
        value: item.value ?? null
      })),
      { category: 'asc' }
    );
  }

  static async createTechStack(
    appId: string,
    versionId: string,
    input: { category: string; technology_name: string; value?: string | null }
  ) {
    await VersionHelper.verifyEditableVersion(appId, versionId);
    return await prisma.application_technology_stack.create({
      data: {
        application_version_id: versionId,
        category: input.category,
        technology_name: input.technology_name,
        value: input.value ?? null
      }
    });
  }

  static async deleteTechStack(appId: string, versionId: string, techId: string) {
    return this.deleteVersionRecord(
      appId,
      versionId,
      prisma.application_technology_stack,
      techId,
      'TECH_STACK_NOT_FOUND',
      'Item teknologi tidak ditemukan.'
    );
  }

  // Section 8: Development history

  static async replaceHistory(appId: string, versionId: string, input: BatchReplaceHistoryInput) {
    return this.replaceVersionList(
      appId,
      versionId,
      (tx) => tx.application_development_history,
      input.items.map((item) => ({
        application_version_id: versionId,
        history_date: new Date(item.history_date),
        title: item.title,
        description: item.description
      })),
      { history_date: 'desc' }
    );
  }

  static async createHistory(
    appId: string,
    versionId: string,
    input: { history_date: string; title: string; description: string }
  ) {
    await VersionHelper.verifyEditableVersion(appId, versionId);
    return await prisma.application_development_history.create({
      data: {
        application_version_id: versionId,
        history_date: new Date(input.history_date),
        title: input.title,
        description: input.description
      }
    });
  }

  static async deleteHistory(appId: string, versionId: string, historyId: string) {
    return this.deleteVersionRecord(
      appId,
      versionId,
      prisma.application_development_history,
      historyId,
      'HISTORY_NOT_FOUND',
      'Riwayat pengembangan tidak ditemukan.'
    );
  }

  // Section 9: Team developers

  static async replaceTeam(appId: string, versionId: string, input: BatchReplaceTeamInput) {
    return this.replaceVersionList(
      appId,
      versionId,
      (tx) => tx.application_team_developers,
      input.items.map((item) => ({
        application_version_id: versionId,
        role: item.role,
        name: item.name,
        contact: item.contact ?? null
      }))
    );
  }

  static async createTeamMember(
    appId: string,
    versionId: string,
    input: { role: string; name: string; contact?: string | null }
  ) {
    await VersionHelper.verifyEditableVersion(appId, versionId);
    return await prisma.application_team_developers.create({
      data: {
        application_version_id: versionId,
        role: input.role,
        name: input.name,
        contact: input.contact ?? null
      }
    });
  }

  static async deleteTeamMember(appId: string, versionId: string, memberId: string) {
    return this.deleteVersionRecord(
      appId,
      versionId,
      prisma.application_team_developers,
      memberId,
      'TEAM_MEMBER_NOT_FOUND',
      'Anggota tim pengembang tidak ditemukan.'
    );
  }

  // Section 10: Documents

  static async listDocuments(appId: string, versionId: string) {
    await VersionHelper.verifyVersionExists(appId, versionId);

    const docs = await prisma.application_documents.findMany({
      where: { application_version_id: versionId },
      orderBy: { last_updated: 'desc' }
    });

    return docs.map((d) => ApplicationMapper.toDocumentDto(d));
  }

  static async uploadDocumentFile(
    appId: string,
    versionId: string,
    input: UploadDocumentMetadataInput,
    file: Express.Multer.File,
    user?: UserSession
  ) {
    await VersionHelper.verifyEditableVersion(appId, versionId);

    const fileHash = await calculateFileHash(file.path);
    const ext = path.extname(file.originalname).toLowerCase().replace('.', '');
    const relativeFilePath = `/storage/private/applications/${appId}/versions/${versionId}/documents/${file.filename}`;

    const doc = await prisma.application_documents.create({
      data: {
        application_version_id: versionId,
        document_name: input.document_name,
        category: input.category,
        version_number: input.version_number || '1.0.0',
        summary: input.summary ?? null,
        total_pages: input.total_pages ?? null,
        file_name: file.originalname,
        file_path: relativeFilePath,
        file_hash: fileHash,
        file_extension: ext || 'bin',
        file_size: BigInt(file.size)
      }
    });

    await NotificationHelper.notifyDocumentUploadedByMember(
      appId,
      versionId,
      input.document_name,
      input.category,
      user
    );

    return ApplicationMapper.toDocumentDto(doc);
  }

  static async getDocumentForDownload(appId: string, versionId: string, docId: string) {
    await VersionHelper.verifyVersionExists(appId, versionId);

    const doc = await prisma.application_documents.findFirst({
      where: { id: docId, application_version_id: versionId }
    });
    if (!doc) throw AppError.notFound('DOCUMENT_NOT_FOUND', 'Dokumen tidak ditemukan.');

    const absolutePath = resolveSafeStoragePath(doc.file_path, 'storage/private');
    if (!absolutePath || !fs.existsSync(absolutePath)) {
      throw AppError.notFound('PHYSICAL_FILE_MISSING', 'Berkas fisik dokumen tidak ditemukan di penyimpanan server.');
    }

    return {
      absolutePath,
      originalFileName: doc.file_name,
      document: ApplicationMapper.toDocumentDto(doc)
    };
  }

  static async deleteDocument(appId: string, versionId: string, docId: string) {
    await VersionHelper.verifyEditableVersion(appId, versionId);

    const doc = await prisma.application_documents.findFirst({
      where: { id: docId, application_version_id: versionId }
    });
    if (!doc) throw AppError.notFound('DOCUMENT_NOT_FOUND', 'Dokumen tidak ditemukan.');

    await prisma.application_documents.delete({ where: { id: docId } });
    deleteFileSafe(doc.file_path);

    return null;
  }
}

export default DocumentationService;
