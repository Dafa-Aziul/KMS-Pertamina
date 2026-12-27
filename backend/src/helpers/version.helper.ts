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

  static async verifyEditableVersion(appId: string, versionId: string, db: any = prisma, lock = false) {
    if (lock) {
      await db.$queryRaw`SELECT id FROM application_versions WHERE id = ${versionId} FOR UPDATE`;
    }
    const version = await this.verifyVersionExists(appId, versionId, db);

    if (version.status !== VERSION_STATUS.DRAFT && version.status !== VERSION_STATUS.REJECTED) {
      throw AppError.unprocessable(
        'IMMUTABLE_VERSION',
        `Dokumentasi versi '${version.version_number}' terkunci dan tidak dapat diubah karena sedang ditinjau atau sudah dipublikasikan.`
      );
    }

    return version;
  }

  static async verifyAllSectionsComplete(versionId: string, db: any = prisma): Promise<void> {
    const version = await db.application_versions.findUnique({
      where: { id: versionId },
      select: {
        about: { select: { overview: true, objective: true, target_user: true } },
        information: {
          select: {
            status: true,
            first_developed: true,
            last_updated: true,
            total_users: true,
            developer: true
          }
        },
        _count: {
          select: {
            links: true,
            roles: true,
            features: true,
            layers: true,
            architecture_diagrams: true,
            tech_stacks: true,
            history: true,
            team: true,
            documents: true
          }
        }
      }
    });

    if (!version) {
      throw AppError.notFound('VERSION_NOT_FOUND', 'Versi aplikasi tidak ditemukan.');
    }

    const hasAbout = Boolean(
      version.about?.overview?.trim() &&
      version.about?.objective?.trim() &&
      version.about?.target_user?.trim()
    );

    const hasInformation = Boolean(
      version.information &&
      (
        version.information.status?.trim() ||
        version.information.first_developed ||
        version.information.last_updated ||
        version.information.total_users?.trim() ||
        version.information.developer?.trim()
      )
    );

    const checks: Array<{ key: string; label: string; complete: boolean }> = [
      { key: 'about', label: 'About', complete: hasAbout },
      { key: 'information', label: 'Information', complete: hasInformation },
      { key: 'links', label: 'Links', complete: version._count.links > 0 },
      { key: 'roles', label: 'Roles', complete: version._count.roles > 0 },
      { key: 'features', label: 'Features', complete: version._count.features > 0 },
      { key: 'architecture', label: 'Architecture', complete: version._count.layers > 0 || version._count.architecture_diagrams > 0 },
      { key: 'tech_stacks', label: 'Tech Stacks', complete: version._count.tech_stacks > 0 },
      { key: 'history', label: 'History', complete: version._count.history > 0 },
      { key: 'team', label: 'Team', complete: version._count.team > 0 },
      { key: 'documents', label: 'Documents', complete: version._count.documents > 0 }
    ];

    const missingSections = checks
      .filter((c) => !c.complete)
      .map(({ key, label }) => ({ key, label }));

    if (missingSections.length > 0) {
      const completedCount = checks.length - missingSections.length;
      throw AppError.badRequest(
        'DOCUMENTATION_INCOMPLETE',
        `Lengkapi seluruh 10 seksi dokumentasi sebelum mengajukan review (${completedCount}/10 lengkap). Seksi belum lengkap: ${missingSections.map((s) => s.label).join(', ')}.`,
        { missing_sections: missingSections }
      );
    }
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
      const info = sourceVersion.information;
      await tx.application_information.create({
        data: {
          application_version_id: newVersionId,
          status: info.status,
          first_developed: info.first_developed,
          last_updated: new Date(),
          total_users: info.total_users,
          developer: info.developer,
          solution_design_no: info.solution_design_no ?? null,
          rfc_number: info.rfc_number ?? null,
          work_order_number: info.work_order_number ?? null,
          document_classification: info.document_classification ?? null,
          dev_system_type: info.dev_system_type ?? null,
          business_relationship_no: info.business_relationship_no ?? null,
          business_it_solution_no: info.business_it_solution_no ?? null,
          value_chain: info.value_chain ?? null,
          application_landscape: info.application_landscape ?? null,
          business_requestor: info.business_requestor ?? null,
          business_user: info.business_user ?? null,
          value_rp: info.value_rp ?? null,
          coverage_area: info.coverage_area ?? null,
          access_internal: info.access_internal ?? null,
          access_internal_remark: info.access_internal_remark ?? null,
          access_published_internet: info.access_published_internet ?? null,
          access_published_internet_remark: info.access_published_internet_remark ?? null,
          security_penetration_test: info.security_penetration_test ?? null,
          security_secure_coding: info.security_secure_coding ?? null,
          security_reverse_proxy: info.security_reverse_proxy ?? null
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

    // Role use case attachments
    if (sourceVersion.role_attachments?.length > 0) {
      await tx.application_role_attachments.createMany({
        data: sourceVersion.role_attachments.map((att: any) => ({
          application_version_id: newVersionId,
          title: att.title,
          file_name: att.file_name,
          file_url: att.file_url.replace(`/versions/${sourceVersion.id}/`, `/versions/${newVersionId}/`),
          mime_type: att.mime_type,
          file_size: att.file_size,
          file_hash: att.file_hash
        }))
      });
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

    // Architecture & ERD diagrams
    if (sourceVersion.architecture_diagrams?.length > 0) {
      await tx.application_architecture_diagrams.createMany({
        data: sourceVersion.architecture_diagrams.map((diag: any) => ({
          application_version_id: newVersionId,
          diagram_type: diag.diagram_type || 'SYSTEM_ARCHITECTURE',
          title: diag.title,
          file_name: diag.file_name,
          file_url: diag.file_url.replace(`/versions/${sourceVersion.id}/`, `/versions/${newVersionId}/`),
          mime_type: diag.mime_type,
          file_size: diag.file_size,
          file_hash: diag.file_hash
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
