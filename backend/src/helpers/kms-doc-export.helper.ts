import fs from 'fs';
import path from 'path';
import { prisma } from '@/config/database';
import { AutoDocHelper } from '@/helpers/auto-doc.helper';
import { SoldesImportHelper } from '@/helpers/soldes-import.helper';
import { AppError } from '@/utils/app-error';
import { resolveSafeStoragePath } from '@/utils/file-hash';

const MAX_ASSET_BYTES = 15 * 1024 * 1024; // 15 MB

const SECTION_LABELS: Record<number, string> = {
  1: 'Section 1: About',
  2: 'Section 2: Information',
  3: 'Section 3: Links',
  4: 'Section 4: Roles',
  5: 'Section 5: Features',
  6: 'Section 6: Architecture',
  7: 'Section 7: Technology Stack',
  8: 'Section 8: Development History',
  9: 'Section 9: Team'
};

export class KmsDocExportHelper {
  /**
   * Safely reads a locally stored KMS public image file (`/storage/public/...`) as base64.
   * Enforces path traversal protection inside `<cwd>/storage` and skips unsupported/SVG files.
   */
  static readPublicStorageFileAsBase64(
    relativeUrl?: string | null,
    scope?: { appId: string; versionId: string }
  ): string | null {
    if (!relativeUrl || !relativeUrl.trim()) return null;
    const cleanRel = relativeUrl.trim().replace(/^\/+/, '');
    if (!cleanRel.startsWith('storage/public/')) return null;

    if (scope) {
      const allowedPrefix = `storage/public/applications/${scope.appId}/versions/${scope.versionId}/`;
      if (!cleanRel.startsWith(allowedPrefix)) {
        return null;
      }
    }

    const ext = path.extname(cleanRel).toLowerCase();
    if (!['.png', '.jpg', '.jpeg', '.webp'].includes(ext)) {
      return null;
    }

    const resolvedPath = resolveSafeStoragePath(cleanRel, 'storage/public');
    if (!resolvedPath) {
      return null;
    }

    if (!fs.existsSync(resolvedPath)) return null;
    try {
      const stat = fs.statSync(resolvedPath);
      if (!stat.isFile() || stat.size === 0 || stat.size > MAX_ASSET_BYTES) return null;
      return fs.readFileSync(resolvedPath).toString('base64');
    } catch {
      return null;
    }
  }

  /**
   * Verifies the Strict 9-Section Hard-Gate (Sections 1-9 must all be populated)
   * plus the 4 Structural Approval Assignees, then builds the Sidecar snapshot payload.
   */
  static async validateStrictNineSectionsAndBuildSnapshot(appId: string, versionId: string) {
    const version = await prisma.application_versions.findFirst({
      where: { id: versionId, application_id: appId },
      include: {
        about: true,
        information: true,
        links: true,
        roles: true,
        role_attachments: true,
        features: {
          include: {
            role_accesses: {
              include: { role: { select: { role_name: true } } }
            },
            flows: true,
            screens: true
          }
        },
        layers: { orderBy: { layer_order: 'asc' } },
        architecture_diagrams: true,
        tech_stacks: true,
        history: { orderBy: { history_date: 'asc' } },
        team: true,
        application: true
      }
    });

    if (!version) {
      throw AppError.notFound('VERSION_NOT_FOUND', 'Versi aplikasi tidak ditemukan.');
    }

    const missingSections: Array<{ section: number; label: string }> = [];
    if (!version.about?.overview?.trim()) missingSections.push({ section: 1, label: SECTION_LABELS[1] });
    if (!version.information) missingSections.push({ section: 2, label: SECTION_LABELS[2] });
    if (!version.links || version.links.length === 0) missingSections.push({ section: 3, label: SECTION_LABELS[3] });
    if (!version.roles || version.roles.length === 0) missingSections.push({ section: 4, label: SECTION_LABELS[4] });
    if (!version.features || version.features.length === 0) missingSections.push({ section: 5, label: SECTION_LABELS[5] });
    if (!version.layers || version.layers.length === 0) {
      missingSections.push({ section: 6, label: SECTION_LABELS[6] });
    }
    if (!version.tech_stacks || version.tech_stacks.length === 0) {
      missingSections.push({ section: 7, label: SECTION_LABELS[7] });
    }
    if (!version.history || version.history.length === 0) {
      missingSections.push({ section: 8, label: SECTION_LABELS[8] });
    }
    if (!version.team || version.team.length === 0) {
      missingSections.push({ section: 9, label: SECTION_LABELS[9] });
    }

    if (missingSections.length > 0) {
      throw AppError.unprocessable(
        'INCOMPLETE_SECTIONS_FOR_EXPORT',
        `Seluruh Section 1–9 wajib terisi sebelum men-generate dokumen. Seksi yang masih kosong: ${missingSections
          .map((m) => m.label)
          .join(', ')}.`,
        { missing_sections: missingSections }
      );
    }

    // Reuse existing 4-tier leader + developer Hard-Gate + metadata builder
    const { app, documentMetadata } = await AutoDocHelper.loadAndValidateMetadataFromDb(appId, versionId);
    const logoBase64 = AutoDocHelper.loadPertaminaLogoBase64();

    const assetScope = { appId, versionId };
    const roleAttachments = (version.role_attachments || [])
      .map((att) => {
        const b64 = this.readPublicStorageFileAsBase64(att.file_url, assetScope);
        return b64 ? { title: att.title, image_base64: b64 } : null;
      })
      .filter(Boolean);

    const archDiagrams = (version.architecture_diagrams || [])
      .map((d) => {
        const b64 = this.readPublicStorageFileAsBase64(d.file_url, assetScope);
        return b64 ? { diagram_type: d.diagram_type, title: d.title, image_base64: b64 } : null;
      })
      .filter(Boolean);

    const featuresPayload = (version.features || []).map((feat) => ({
      feature_name: feat.feature_name,
      description: feat.description,
      role_names: (feat.role_accesses || []).map((ra) => ra.role?.role_name).filter(Boolean) as string[],
      flows: (feat.flows || []).map((fl) => ({
        flow_name: fl.flow_name,
        flow_type: fl.flow_type,
        description: fl.description,
        image_base64: this.readPublicStorageFileAsBase64(fl.preview_url, assetScope)
      })),
      screens: (feat.screens || []).map((scr) => ({
        screen_name: scr.screen_name,
        description: scr.description,
        image_base64: this.readPublicStorageFileAsBase64(scr.image_url, assetScope)
      }))
    }));

    return {
      app,
      version,
      sidecarPayload: {
        project_name: app.application_name,
        application_type: app.application_type,
        template_id: 'premco',
        document_metadata: documentMetadata,
        logo_base64: logoBase64 || undefined,
        sections: {
          about: {
            overview: version.about?.overview || '',
            objective: version.about?.objective || '',
            target_user: version.about?.target_user || ''
          },
          information: {
            status: version.information?.status || null,
            developer: version.information?.developer || null,
            total_users: version.information?.total_users || null
          },
          links: (version.links || []).map((l) => ({
            link_type: l.link_type,
            label: l.label,
            url: l.url
          })),
          roles: (version.roles || []).map((r) => ({
            role_name: r.role_name,
            access_level: r.access_level,
            description: r.description || ''
          })),
          role_attachments: roleAttachments,
          features: featuresPayload,
          architecture_layers: (version.layers || []).map((l) => ({
            layer_order: l.layer_order,
            layer_name: l.layer_name,
            layer_type: l.layer_type,
            description: l.description
          })),
          architecture_diagrams: archDiagrams,
          tech_stack: (version.tech_stacks || []).map((t) => ({
            category: t.category,
            technology_name: t.technology_name,
            value: t.value || ''
          })),
          history: (version.history || []).map((h) => ({
            history_date: h.history_date ? h.history_date.toISOString().slice(0, 10) : '',
            title: h.title,
            description: h.description
          })),
          team: (version.team || []).map((m) => ({
            name: m.name,
            role: m.role,
            contact: m.contact || ''
          }))
        }
      }
    };
  }

  /**
   * Syncs newly AI-rendered fallback diagrams ONLY into empty diagram slots in KMS Sections 4, 5, 6.
   */
  static async syncMissingDiagramsToDatabase(
    appId: string,
    versionId: string,
    renderedDiagrams: any
  ) {
    const counts = {
      role_use_cases_synced: 0,
      feature_flows_synced: 0,
      architecture_diagrams_synced: 0
    };
    if (!renderedDiagrams) return counts;

    const existingUseCases = await prisma.application_role_attachments.count({
      where: { application_version_id: versionId }
    });
    if (existingUseCases === 0 && renderedDiagrams.use_case_diagram_png_base64) {
      const saved = await SoldesImportHelper.savePublicImageBuffer(
        appId,
        versionId,
        'role-usecases',
        'use-case-diagram',
        Buffer.from(renderedDiagrams.use_case_diagram_png_base64, 'base64')
      );
      if (saved) {
        await prisma.application_role_attachments.create({
          data: {
            application_version_id: versionId,
            title: 'Use Case Diagram (AI Fallback)',
            file_name: saved.fileName,
            file_url: saved.relativeUrl,
            mime_type: 'image/png',
            file_size: saved.fileSize,
            file_hash: saved.fileHash
          }
        });
        counts.role_use_cases_synced++;
      }
    }

    const existingArch = await prisma.application_architecture_diagrams.findMany({
      where: { application_version_id: versionId },
      select: { diagram_type: true }
    });
    const existingTypes = new Set(existingArch.map((d) => d.diagram_type));

    const archSlots: Array<{ type: string; title: string; b64?: string | null }> = [
      {
        type: 'SYSTEM_ARCHITECTURE',
        title: 'System Architecture Diagram (AI Fallback)',
        b64: renderedDiagrams.system_architecture_png_base64
      },
      {
        type: 'ERD',
        title: 'Entity Relationship Diagram / Skema Database (AI Fallback)',
        b64: renderedDiagrams.erd_diagram_png_base64
      },
      {
        type: 'COMPONENT_INTEGRATION',
        title: 'Component Integration Diagram (AI Fallback)',
        b64: renderedDiagrams.component_integration_png_base64
      }
    ];

    for (const slot of archSlots) {
      if (!slot.b64 || existingTypes.has(slot.type)) continue;
      const saved = await SoldesImportHelper.savePublicImageBuffer(
        appId,
        versionId,
        'architecture-diagrams',
        slot.type.toLowerCase(),
        Buffer.from(slot.b64, 'base64')
      );
      if (saved) {
        await prisma.application_architecture_diagrams.create({
          data: {
            application_version_id: versionId,
            diagram_type: slot.type,
            title: slot.title,
            file_name: saved.fileName,
            file_url: saved.relativeUrl,
            mime_type: 'image/png',
            file_size: saved.fileSize,
            file_hash: saved.fileHash
          }
        });
        existingTypes.add(slot.type);
        counts.architecture_diagrams_synced++;
      }
    }

    // Sync missing feature flows
    const features = await prisma.application_features.findMany({
      where: { application_version_id: versionId },
      include: { flows: { select: { id: true } } }
    });

    if (features.length > 0 && renderedDiagrams.business_process_flow_png_base64) {
      const firstNoFlow = features.find((f) => f.flows.length === 0) || features[0];
      const existingBiz = await prisma.feature_flows.findFirst({
        where: { feature_id: firstNoFlow.id, flow_name: 'Alur Proses Bisnis End-to-End' }
      });
      if (!existingBiz) {
        const saved = await SoldesImportHelper.savePublicImageBuffer(
          appId,
          versionId,
          'flows',
          'business-process-flow',
          Buffer.from(renderedDiagrams.business_process_flow_png_base64, 'base64')
        );
        if (saved) {
          await prisma.feature_flows.create({
            data: {
              feature_id: firstNoFlow.id,
              flow_name: 'Alur Proses Bisnis End-to-End',
              flow_type: 'FLOWCHART',
              preview_url: saved.relativeUrl,
              description: 'Alur proses bisnis aplikasi (AI Fallback).'
            }
          });
          counts.feature_flows_synced++;
        }
      }
    }

    const activityDiagrams = renderedDiagrams.activity_diagrams || [];
    for (let idx = 0; idx < activityDiagrams.length; idx++) {
      const act = activityDiagrams[idx];
      if (!act?.png_base64 || features.length === 0) continue;
      const actName = String(act.activity_name || 'Activity Diagram');
      const targetFeat = AutoDocHelper.findBestMatchingFeature(actName, features, idx);
      if (!targetFeat) continue;

      const flowTitle = `Activity Diagram: ${actName}`.slice(0, 150);
      const exists = await prisma.feature_flows.findFirst({
        where: { feature_id: targetFeat.id, flow_name: flowTitle }
      });
      if (exists) continue;

      const saved = await SoldesImportHelper.savePublicImageBuffer(
        appId,
        versionId,
        'flows',
        actName,
        Buffer.from(act.png_base64, 'base64')
      );
      if (saved) {
        await prisma.feature_flows.create({
          data: {
            feature_id: targetFeat.id,
            flow_name: flowTitle,
            flow_type: 'FLOWCHART',
            preview_url: saved.relativeUrl,
            description: Array.isArray(act.steps) && act.steps.length > 0
              ? act.steps.map((s: string, idx: number) => `${idx + 1}. ${s}`).join('\n')
              : act.description || null
          }
        });
        counts.feature_flows_synced++;
      }
    }

    return counts;
  }
}

export default KmsDocExportHelper;
