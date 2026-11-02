import crypto from 'crypto';
import { prisma } from '@/config/database';
import { VERSION_STATUS } from '@/constants/status';
import { AppError } from '@/utils/app-error';

export class VersionHelper {
  static async verifyVersionExists(appId: string, versionId: string, db: any = prisma) {
    const version = await db.application_versions.findFirst({
      where: { id: versionId, application_id: appId },
      select: { id: true, application_id: true, version_number: true, status: true, is_active: true }
    });

    if (!version) {
      throw AppError.notFound('VERSION_NOT_FOUND', 'Versi aplikasi tidak ditemukan.');
    }

    return version;
  }

  static async verifyEditableVersion(appId: string, versionId: string, db: any = prisma) {
    const version = await this.verifyVersionExists(appId, versionId, db);

    if (version.status !== VERSION_STATUS.DRAFT && version.status !== VERSION_STATUS.REJECTED) {
      throw AppError.unprocessable(
        'IMMUTABLE_VERSION',
        `Dokumentasi versi '${version.version_number}' terkunci dan tidak dapat diubah karena sedang ditinjau atau sudah dipublikasikan.`
      );
    }

    return version;
  }

  static async deepCloneVersionSections(tx: any, sourceVersion: any, newVersionId: string): Promise<void> {
    // About
    if (sourceVersion.about) {
      await tx.application_about.create({
        data: {
          application_version_id: newVersionId,
          overview: sourceVersion.about.overview,
          objective: sourceVersion.about.objective,
          target_user: sourceVersion.about.target_user
        }
      });
    }

    // Information
    if (sourceVersion.information) {
      await tx.application_information.create({
        data: {
          application_version_id: newVersionId,
          status: sourceVersion.information.status,
          first_developed: sourceVersion.information.first_developed,
          last_updated: new Date(),
          total_users: sourceVersion.information.total_users,
          developer: sourceVersion.information.developer
        }
      });
    }

    // Links
    if (sourceVersion.links.length > 0) {
      await tx.application_links.createMany({
        data: sourceVersion.links.map((l: any) => ({
          application_version_id: newVersionId,
          link_type: l.link_type,
          label: l.label,
          url: l.url
        }))
      });
    }

    // Roles, features, flows, screens, & role access pivot
    const oldRoleToNewRole = new Map<string, string>();
    const rolesBatch = sourceVersion.roles.map((role: any) => {
      const newRoleId = crypto.randomUUID();
      oldRoleToNewRole.set(role.id, newRoleId);
      return {
        id: newRoleId,
        application_version_id: newVersionId,
        role_name: role.role_name,
        access_level: role.access_level,
        description: role.description
      };
    });

    if (rolesBatch.length > 0) {
      await tx.application_roles.createMany({ data: rolesBatch });
    }

    const featuresBatch: any[] = [];
    const flowsBatch: any[] = [];
    const screensBatch: any[] = [];
    const accessesBatch: any[] = [];

    for (const feat of sourceVersion.features) {
      const newFeatId = crypto.randomUUID();
      featuresBatch.push({
        id: newFeatId,
        application_version_id: newVersionId,
        feature_name: feat.feature_name,
        description: feat.description,
        build_date: feat.build_date,
        last_updated: feat.last_updated
      });

      for (const f of feat.flows) {
        flowsBatch.push({
          feature_id: newFeatId,
          flow_name: f.flow_name,
          flow_type: f.flow_type,
          source_url: f.source_url,
          preview_url: f.preview_url.replace(`/versions/${sourceVersion.id}/`, `/versions/${newVersionId}/`),
          description: f.description
        });
      }

      for (const s of feat.screens) {
        screensBatch.push({
          feature_id: newFeatId,
          screen_name: s.screen_name,
          description: s.description,
          image_url: s.image_url.replace(`/versions/${sourceVersion.id}/`, `/versions/${newVersionId}/`)
        });
      }

      for (const access of feat.role_accesses) {
        const mappedRoleId = oldRoleToNewRole.get(access.role_id);
        if (mappedRoleId) {
          accessesBatch.push({
            role_id: mappedRoleId,
            feature_id: newFeatId
          });
        }
      }
    }

    if (featuresBatch.length > 0) await tx.application_features.createMany({ data: featuresBatch });
    if (flowsBatch.length > 0) await tx.feature_flows.createMany({ data: flowsBatch });
    if (screensBatch.length > 0) await tx.feature_screens.createMany({ data: screensBatch });
    if (accessesBatch.length > 0) await tx.role_feature_access.createMany({ data: accessesBatch });

    // Architecture layers
    if (sourceVersion.layers.length > 0) {
      await tx.application_architecture_layers.createMany({
        data: sourceVersion.layers.map((l: any) => ({
          application_version_id: newVersionId,
          layer_order: l.layer_order,
          layer_name: l.layer_name,
          layer_type: l.layer_type,
          description: l.description
        }))
      });
    }

    // Technology stack
    if (sourceVersion.tech_stacks.length > 0) {
      await tx.application_technology_stack.createMany({
        data: sourceVersion.tech_stacks.map((t: any) => ({
          application_version_id: newVersionId,
          category: t.category,
          technology_name: t.technology_name,
          value: t.value
        }))
      });
    }

    // Development history
    if (sourceVersion.history.length > 0) {
      await tx.application_development_history.createMany({
        data: sourceVersion.history.map((h: any) => ({
          application_version_id: newVersionId,
          history_date: h.history_date,
          title: h.title,
          description: h.description
        }))
      });
    }

    // Team developers
    if (sourceVersion.team.length > 0) {
      await tx.application_team_developers.createMany({
        data: sourceVersion.team.map((td: any) => ({
          application_version_id: newVersionId,
          role: td.role,
          name: td.name,
          contact: td.contact
        }))
      });
    }

    // Documents
    if (sourceVersion.documents.length > 0) {
      await tx.application_documents.createMany({
        data: sourceVersion.documents.map((d: any) => ({
          application_version_id: newVersionId,
          document_name: d.document_name,
          category: d.category,
          version_number: d.version_number,
          summary: d.summary,
          total_pages: d.total_pages,
          file_name: d.file_name,
          file_path: d.file_path.replace(`/versions/${sourceVersion.id}/`, `/versions/${newVersionId}/`),
          file_hash: d.file_hash,
          file_extension: d.file_extension,
          file_size: d.file_size
        }))
      });
    }
  }
}

export default VersionHelper;
