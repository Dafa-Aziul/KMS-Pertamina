import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { prisma } from '@/config/database';
import { AutoDocHelper } from '@/helpers/auto-doc.helper';
import { calculateFileHash } from '@/utils/file-hash';
import { SoldesImageMappingInput } from '@/validations/documentation.validation';

export interface SavedPublicImageAsset {
  relativeUrl: string;
  fileName: string;
  fileSize: bigint;
  fileHash: string;
}

export interface SoldesImageWithBuffer {
  mapping: SoldesImageMappingInput;
  buffer: Buffer;
}

function clampStr(val: unknown, maxLen: number): string | null {
  if (val === null || val === undefined) return null;
  const s = String(val).trim();
  return s ? s.slice(0, maxLen) : null;
}

function parseSafeDate(raw: unknown): Date {
  if (typeof raw === 'string' && raw.trim()) {
    const parsed = new Date(raw.trim());
    if (!Number.isNaN(parsed.getTime())) {
      return parsed;
    }
  }
  return new Date();
}

function normalizeYesNo(val: unknown): string | null {
  const s = String(val ?? '').trim().toUpperCase();
  if (s === 'YES' || s === 'YA' || s === 'TRUE') return 'YES';
  if (s === 'NO' || s === 'TIDAK' || s === 'FALSE') return 'NO';
  return null;
}

function normalizeDevSystemType(val: unknown): string | null {
  const s = String(val ?? '').trim().toUpperCase();
  if (s === 'ERP') return 'ERP';
  if (s === 'NON ERP' || s === 'NON-ERP' || s === 'NON_ERP') return 'NON ERP';
  return null;
}

export class SoldesImportHelper {
  /**
   * Saves a PNG image buffer to `/storage/public/applications/{appId}/versions/{versionId}/{subFolder}/`
   * and calculates its SHA-256 fingerprint.
   */
  static async savePublicImageBuffer(
    appId: string,
    versionId: string,
    subFolder: 'role-usecases' | 'flows' | 'screens' | 'architecture-diagrams',
    prefix: string,
    buffer: Buffer
  ): Promise<SavedPublicImageAsset | null> {
    if (!buffer || buffer.length === 0) return null;

    const destDir = path.join(
      process.cwd(),
      'storage',
      'public',
      'applications',
      appId,
      'versions',
      versionId,
      subFolder
    );
    if (!fs.existsSync(destDir)) {
      fs.mkdirSync(destDir, { recursive: true });
    }

    const safePrefix =
      prefix
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 48) || 'asset';
    const diskFilename = `${Date.now()}-${crypto.randomUUID().substring(0, 8)}-${safePrefix}.png`;
    const fullPath = path.join(destDir, diskFilename);

    await fs.promises.writeFile(fullPath, buffer);
    const fileHash = await calculateFileHash(fullPath);

    return {
      relativeUrl: `/storage/public/applications/${appId}/versions/${versionId}/${subFolder}/${diskFilename}`,
      fileName: `${safePrefix}.png`,
      fileSize: BigInt(buffer.length),
      fileHash
    };
  }

  /**
   * Applies selected sections (1-10) and classified image assets from a parsed SolDes
   * document into MySQL using an atomic `prisma.$transaction`.
   */
  static async applySoldesToDatabase(params: {
    appId: string;
    versionId: string;
    versionNumber: string;
    parsedData: any;
    selectedSections: number[];
    mergeMode: 'SMART_MERGE' | 'OVERWRITE';
    imageAssets: SoldesImageWithBuffer[];
    originalFile?: { fileName: string; buffer: Buffer } | null;
  }) {
    const {
      appId,
      versionId,
      versionNumber,
      parsedData,
      selectedSections,
      mergeMode,
      imageAssets,
      originalFile
    } = params;

    const sectionSet = new Set(selectedSections);
    const isOverwrite = mergeMode === 'OVERWRITE';

    // 1. Pre-save selected image assets to disk before opening DB transaction
    const savedRoleImages: Array<{ title: string; asset: SavedPublicImageAsset }> = [];
    const savedFlowImages: Array<{
      title: string;
      description: string;
      featureName: string | null;
      asset: SavedPublicImageAsset;
    }> = [];
    const savedScreenImages: Array<{
      title: string;
      description: string;
      featureName: string | null;
      asset: SavedPublicImageAsset;
    }> = [];
    const savedArchImages: Array<{
      diagramType: 'SYSTEM_ARCHITECTURE' | 'ERD' | 'COMPONENT_INTEGRATION';
      title: string;
      asset: SavedPublicImageAsset;
    }> = [];

    for (const item of imageAssets) {
      const cat = item.mapping.category;
      if (cat === 'SKIP') continue;
      const title = (item.mapping.title || 'Diagram').slice(0, 150);
      const description = item.mapping.description || '';
      const featureName = item.mapping.matched_feature_name || null;

      if (cat === 'ROLE_USE_CASE' && sectionSet.has(4)) {
        const asset = await this.savePublicImageBuffer(appId, versionId, 'role-usecases', title, item.buffer);
        if (asset) savedRoleImages.push({ title, asset });
      } else if (cat === 'FEATURE_FLOW' && sectionSet.has(5)) {
        const asset = await this.savePublicImageBuffer(appId, versionId, 'flows', title, item.buffer);
        if (asset) savedFlowImages.push({ title, description, featureName, asset });
      } else if (cat === 'FEATURE_SCREEN' && sectionSet.has(5)) {
        const asset = await this.savePublicImageBuffer(appId, versionId, 'screens', title, item.buffer);
        if (asset) savedScreenImages.push({ title, description, featureName, asset });
      } else if (
        (cat === 'ARCH_SYSTEM' || cat === 'ARCH_ERD' || cat === 'ARCH_COMPONENT') &&
        sectionSet.has(6)
      ) {
        const diagramType =
          cat === 'ARCH_ERD'
            ? 'ERD'
            : cat === 'ARCH_COMPONENT'
              ? 'COMPONENT_INTEGRATION'
              : 'SYSTEM_ARCHITECTURE';
        const asset = await this.savePublicImageBuffer(
          appId,
          versionId,
          'architecture-diagrams',
          title,
          item.buffer
        );
        if (asset) savedArchImages.push({ diagramType, title, asset });
      }
    }

    // 2. Atomic Prisma transaction across Sections 1-9
    const summary = await prisma.$transaction(async (tx) => {
      const counts = {
        about_updated: false,
        information_updated: false,
        links_added: 0,
        roles_added: 0,
        use_case_images_added: 0,
        features_added: 0,
        flows_added: 0,
        screens_added: 0,
        architecture_layers_added: 0,
        architecture_diagrams_added: 0,
        tech_stacks_added: 0,
        history_added: 0,
        team_added: 0,
        section_10_attached: false
      };

      // --- SECTION 1: ABOUT ---
      if (sectionSet.has(1) && parsedData?.section_1_about) {
        const sec1 = parsedData.section_1_about;
        const overview = String(sec1.overview || '').trim();
        const objective = String(sec1.objective || '').trim();
        const targetUser = String(sec1.target_user || '').trim();

        if (overview || objective || targetUser) {
          const existing = await tx.application_about.findUnique({
            where: { application_version_id: versionId }
          });
          if (!existing) {
            await tx.application_about.create({
              data: {
                application_version_id: versionId,
                overview: overview || objective || '-',
                objective: objective || overview || '-',
                target_user: targetUser || 'Pengguna Internal & Eksternal'
              }
            });
            counts.about_updated = true;
          } else if (isOverwrite) {
            await tx.application_about.update({
              where: { application_version_id: versionId },
              data: {
                overview: overview || existing.overview,
                objective: objective || existing.objective,
                target_user: targetUser || existing.target_user
              }
            });
            counts.about_updated = true;
          } else {
            await tx.application_about.update({
              where: { application_version_id: versionId },
              data: {
                overview: existing.overview?.trim() ? existing.overview : overview || existing.overview,
                objective: existing.objective?.trim() ? existing.objective : objective || existing.objective,
                target_user: existing.target_user?.trim()
                  ? existing.target_user
                  : targetUser || existing.target_user
              }
            });
            counts.about_updated = true;
          }
        }
      }

      // --- SECTION 2: INFORMATION ---
      if (sectionSet.has(2) && parsedData?.section_2_information) {
        const s2 = parsedData.section_2_information;
        const incoming: Record<string, any> = {
          status: clampStr(s2.status, 50),
          developer: clampStr(s2.developer, 150),
          total_users: clampStr(s2.total_users, 50),
          solution_design_no: clampStr(s2.solution_design_no, 100),
          rfc_number: clampStr(s2.rfc_number, 100),
          work_order_number: clampStr(s2.work_order_number, 100),
          document_classification: clampStr(s2.document_classification, 100),
          dev_system_type: normalizeDevSystemType(s2.dev_system_type),
          business_relationship_no: clampStr(s2.business_relationship_no, 100),
          business_it_solution_no: clampStr(s2.business_it_solution_no, 100),
          value_chain: clampStr(s2.value_chain, 150),
          application_landscape: clampStr(s2.application_landscape, 150),
          business_requestor: clampStr(s2.business_requestor, 150),
          business_user: clampStr(s2.business_user, 255),
          value_rp: clampStr(s2.value_rp, 100),
          coverage_area: clampStr(s2.coverage_area, 150),
          access_internal: normalizeYesNo(s2.access_internal),
          access_internal_remark: clampStr(s2.access_internal_remark, 2000),
          access_published_internet: normalizeYesNo(s2.access_published_internet),
          access_published_internet_remark: clampStr(s2.access_published_internet_remark, 2000),
          security_penetration_test: clampStr(s2.security_penetration_test, 2000),
          security_secure_coding: clampStr(s2.security_secure_coding, 2000),
          security_reverse_proxy: clampStr(s2.security_reverse_proxy, 2000)
        };

        const existingInfo = await tx.application_information.findUnique({
          where: { application_version_id: versionId }
        });

        if (!existingInfo) {
          const createData: Record<string, any> = { application_version_id: versionId };
          for (const [k, v] of Object.entries(incoming)) {
            if (v !== null) createData[k] = v;
          }
          await tx.application_information.create({ data: createData as any });
          counts.information_updated = true;
        } else {
          const updateData: Record<string, any> = {};
          for (const [k, v] of Object.entries(incoming)) {
            if (v === null) continue;
            const currentVal = (existingInfo as any)[k];
            if (isOverwrite || !currentVal || !String(currentVal).trim()) {
              updateData[k] = v;
            }
          }
          if (Object.keys(updateData).length > 0) {
            await tx.application_information.update({
              where: { application_version_id: versionId },
              data: updateData
            });
          }
          counts.information_updated = true;
        }
      }

      // --- SECTION 3: LINKS ---
      if (sectionSet.has(3)) {
        const linksList: Array<{ link_type?: string; label?: string; url?: string }> =
          parsedData?.section_3_links || [];
        if (isOverwrite && linksList.length > 0) {
          await tx.application_links.deleteMany({ where: { application_version_id: versionId } });
        }
        const existingLinks = await tx.application_links.findMany({
          where: { application_version_id: versionId }
        });
        const existingUrls = new Set(existingLinks.map((l) => l.url.trim().toLowerCase()));

        for (const link of linksList) {
          const url = String(link.url || '').trim();
          if (!url || existingUrls.has(url.toLowerCase())) continue;
          await tx.application_links.create({
            data: {
              application_version_id: versionId,
              link_type: clampStr(link.link_type, 50) || 'OTHER',
              label: clampStr(link.label, 100) || 'Tautan Terkait',
              url: url.slice(0, 255)
            }
          });
          existingUrls.add(url.toLowerCase());
          counts.links_added++;
        }
      }

      // --- SECTION 4: ROLES & USE CASE ATTACHMENTS ---
      const rolesList: Array<{ role_name?: string; access_level?: string; description?: string }> =
        parsedData?.section_4_roles || [];

      if (sectionSet.has(4)) {
        if (isOverwrite && rolesList.length > 0) {
          await tx.application_roles.deleteMany({ where: { application_version_id: versionId } });
        }
        const existingRoles = await tx.application_roles.findMany({
          where: { application_version_id: versionId }
        });
        const existingRoleKeys = new Set(existingRoles.map((r) => r.role_name.trim().toLowerCase()));

        for (const r of rolesList) {
          const name = String(r.role_name || '').trim();
          if (!name || existingRoleKeys.has(name.toLowerCase())) continue;
          await tx.application_roles.create({
            data: {
              application_version_id: versionId,
              role_name: name.slice(0, 100),
              access_level: clampStr(r.access_level, 100) || 'Standard User Access',
              description: r.description ? String(r.description).trim() : null
            }
          });
          existingRoleKeys.add(name.toLowerCase());
          counts.roles_added++;
        }

        if (isOverwrite && savedRoleImages.length > 0) {
          await tx.application_role_attachments.deleteMany({
            where: { application_version_id: versionId }
          });
        }
        for (const img of savedRoleImages) {
          await tx.application_role_attachments.create({
            data: {
              application_version_id: versionId,
              title: img.title,
              file_name: img.asset.fileName,
              file_url: img.asset.relativeUrl,
              mime_type: 'image/png',
              file_size: img.asset.fileSize,
              file_hash: img.asset.fileHash
            }
          });
          counts.use_case_images_added++;
        }
      }

      // --- SECTION 5: FEATURES, ROLE ACCESS, FLOWS & SCREENS ---
      if (sectionSet.has(5)) {
        const featList: Array<{ feature_name?: string; description?: string; role_names?: string[] }> =
          parsedData?.section_5_features || [];

        if (isOverwrite && featList.length > 0) {
          await tx.application_features.deleteMany({ where: { application_version_id: versionId } });
        }

        const allRoles = await tx.application_roles.findMany({
          where: { application_version_id: versionId }
        });
        const roleIdByKey = new Map(allRoles.map((r) => [r.role_name.trim().toLowerCase(), r.id]));

        const existingFeatures = await tx.application_features.findMany({
          where: { application_version_id: versionId }
        });
        const featureMap = new Map<string, { id: string; feature_name: string }>();
        for (const f of existingFeatures) {
          featureMap.set(f.feature_name.trim().toLowerCase(), { id: f.id, feature_name: f.feature_name });
        }

        for (const feat of featList) {
          const fName = String(feat.feature_name || '').trim();
          if (!fName) continue;
          const key = fName.toLowerCase();

          let featureId = featureMap.get(key)?.id;
          if (!featureId) {
            const created = await tx.application_features.create({
              data: {
                application_version_id: versionId,
                feature_name: fName.slice(0, 150),
                description: String(feat.description || fName).trim(),
                last_updated: new Date()
              }
            });
            featureId = created.id;
            featureMap.set(key, { id: created.id, feature_name: created.feature_name });
            counts.features_added++;
          }

          const matchedRoleIds: string[] = [];
          for (const rn of feat.role_names || []) {
            const rKey = String(rn || '').trim().toLowerCase();
            if (!rKey) continue;
            for (const [existingKey, rId] of roleIdByKey.entries()) {
              if (existingKey === rKey || existingKey.includes(rKey) || rKey.includes(existingKey)) {
                matchedRoleIds.push(rId);
              }
            }
          }
          if (matchedRoleIds.length > 0) {
            await tx.role_feature_access.createMany({
              data: Array.from(new Set(matchedRoleIds)).map((role_id) => ({
                role_id,
                feature_id: featureId!
              })),
              skipDuplicates: true
            });
          }
        }

        const allFeaturesList = Array.from(featureMap.values());
        if (allFeaturesList.length === 0 && (savedFlowImages.length > 0 || savedScreenImages.length > 0)) {
          const generalFeat = await tx.application_features.create({
            data: {
              application_version_id: versionId,
              feature_name: 'Fitur Utama Aplikasi',
              description: 'Fitur utama hasil ekstraksi dokumen SolDes.',
              last_updated: new Date()
            }
          });
          allFeaturesList.push({ id: generalFeat.id, feature_name: generalFeat.feature_name });
          counts.features_added++;
        }

        const resolveTargetFeature = (hint: string | null) => {
          if (hint) {
            const lowerHint = hint.trim().toLowerCase();
            const exact = allFeaturesList.find((f) => f.feature_name.toLowerCase() === lowerHint);
            if (exact) return exact;
            const partial = allFeaturesList.find(
              (f) => f.feature_name.toLowerCase().includes(lowerHint) || lowerHint.includes(f.feature_name.toLowerCase())
            );
            if (partial) return partial;
          }
          return allFeaturesList[0];
        };

        for (const fl of savedFlowImages) {
          const targetFeat = resolveTargetFeature(fl.featureName);
          if (!targetFeat) continue;
          await tx.feature_flows.create({
            data: {
              feature_id: targetFeat.id,
              flow_name: fl.title,
              flow_type: 'FLOWCHART',
              preview_url: fl.asset.relativeUrl,
              description: fl.description || null
            }
          });
          counts.flows_added++;
        }

        for (const scr of savedScreenImages) {
          const targetFeat = resolveTargetFeature(scr.featureName);
          if (!targetFeat) continue;
          await tx.feature_screens.create({
            data: {
              feature_id: targetFeat.id,
              screen_name: scr.title,
              description: scr.description || null,
              image_url: scr.asset.relativeUrl
            }
          });
          counts.screens_added++;
        }
      }

      // --- SECTION 6: ARCHITECTURE LAYERS & DIAGRAMS ---
      if (sectionSet.has(6)) {
        const layersList: Array<{
          layer_order?: number;
          layer_name?: string;
          layer_type?: string;
          description?: string;
        }> = parsedData?.section_6_architecture_layers || [];

        if (isOverwrite && layersList.length > 0) {
          await tx.application_architecture_layers.deleteMany({
            where: { application_version_id: versionId }
          });
        }

        const existingLayers = await tx.application_architecture_layers.findMany({
          where: { application_version_id: versionId }
        });
        const existingLayerKeys = new Set(existingLayers.map((l) => l.layer_name.trim().toLowerCase()));
        let nextOrder = existingLayers.length + 1;

        for (const layer of layersList) {
          const name = String(layer.layer_name || '').trim();
          if (!name || existingLayerKeys.has(name.toLowerCase())) continue;
          await tx.application_architecture_layers.create({
            data: {
              application_version_id: versionId,
              layer_order: Number(layer.layer_order) > 0 ? Number(layer.layer_order) : nextOrder++,
              layer_name: name.slice(0, 100),
              layer_type: clampStr(layer.layer_type, 50) || 'BACKEND',
              description: String(layer.description || name).trim()
            }
          });
          existingLayerKeys.add(name.toLowerCase());
          counts.architecture_layers_added++;
        }

        if (isOverwrite && savedArchImages.length > 0) {
          await tx.application_architecture_diagrams.deleteMany({
            where: { application_version_id: versionId }
          });
        }
        for (const diag of savedArchImages) {
          await tx.application_architecture_diagrams.create({
            data: {
              application_version_id: versionId,
              diagram_type: diag.diagramType,
              title: diag.title,
              file_name: diag.asset.fileName,
              file_url: diag.asset.relativeUrl,
              mime_type: 'image/png',
              file_size: diag.asset.fileSize,
              file_hash: diag.asset.fileHash
            }
          });
          counts.architecture_diagrams_added++;
        }
      }

      // --- SECTION 7: TECHNOLOGY STACK ---
      if (sectionSet.has(7)) {
        const techList: Array<{ category?: string; technology_name?: string; value?: string }> =
          parsedData?.section_7_tech_stack || [];

        if (isOverwrite && techList.length > 0) {
          await tx.application_technology_stack.deleteMany({
            where: { application_version_id: versionId }
          });
        }
        const existingTech = await tx.application_technology_stack.findMany({
          where: { application_version_id: versionId }
        });
        const existingTechKeys = new Set(
          existingTech.map((t) => `${t.category}:${t.technology_name}`.toLowerCase())
        );

        for (const tech of techList) {
          const cat = clampStr(tech.category, 50) || 'BACKEND';
          const name = String(tech.technology_name || '').trim();
          if (!name) continue;
          const key = `${cat}:${name}`.toLowerCase();
          if (existingTechKeys.has(key)) continue;

          await tx.application_technology_stack.create({
            data: {
              application_version_id: versionId,
              category: cat,
              technology_name: name.slice(0, 100),
              value: clampStr(tech.value, 100)
            }
          });
          existingTechKeys.add(key);
          counts.tech_stacks_added++;
        }
      }

      // --- SECTION 8: DEVELOPMENT HISTORY ---
      if (sectionSet.has(8)) {
        const histList: Array<{ history_date?: string; title?: string; description?: string }> =
          parsedData?.section_8_history || [];

        if (isOverwrite && histList.length > 0) {
          await tx.application_development_history.deleteMany({
            where: { application_version_id: versionId }
          });
        }
        const existingHist = await tx.application_development_history.findMany({
          where: { application_version_id: versionId }
        });
        const existingHistTitles = new Set(existingHist.map((h) => h.title.trim().toLowerCase()));

        for (const hist of histList) {
          const title = String(hist.title || '').trim();
          if (!title || existingHistTitles.has(title.toLowerCase())) continue;
          await tx.application_development_history.create({
            data: {
              application_version_id: versionId,
              history_date: parseSafeDate(hist.history_date),
              title: title.slice(0, 150),
              description: String(hist.description || title).trim()
            }
          });
          existingHistTitles.add(title.toLowerCase());
          counts.history_added++;
        }
      }

      // --- SECTION 9: TEAM ---
      if (sectionSet.has(9)) {
        const teamList: Array<{ name?: string; role?: string; contact?: string }> =
          parsedData?.section_9_team || [];

        if (isOverwrite && teamList.length > 0) {
          await tx.application_team_developers.deleteMany({
            where: { application_version_id: versionId }
          });
        }
        const existingTeam = await tx.application_team_developers.findMany({
          where: { application_version_id: versionId }
        });
        const existingTeamKeys = new Set(
          existingTeam.map((t) => `${t.name.trim().toLowerCase()}:${t.role.trim().toLowerCase()}`)
        );

        for (const member of teamList) {
          const name = String(member.name || '').trim();
          const role = String(member.role || 'Developer').trim();
          if (!name) continue;
          const key = `${name.toLowerCase()}:${role.toLowerCase()}`;
          if (existingTeamKeys.has(key)) continue;

          await tx.application_team_developers.create({
            data: {
              application_version_id: versionId,
              name: name.slice(0, 150),
              role: role.slice(0, 100),
              contact: clampStr(member.contact, 150)
            }
          });
          existingTeamKeys.add(key);
          counts.team_added++;
        }
      }

      return counts;
    });

    // --- SECTION 10: ATTACH ORIGINAL SOLDES DOCUMENT (SHA-256) ---
    let attachedDocument = null;
    if (sectionSet.has(10) && originalFile && originalFile.buffer.length > 0) {
      const baseName = path.basename(originalFile.fileName, path.extname(originalFile.fileName));
      attachedDocument = await AutoDocHelper.saveBufferAsSection10Document({
        appId,
        versionId,
        versionNumber,
        documentName: `SolDes Import - ${baseName}`.slice(0, 150),
        category: 'FSD',
        originalFileName: originalFile.fileName,
        summary: 'Dokumen Solution Design (SolDes) sumber yang digunakan untuk mengisi seksi dokumentasi KMS.',
        buffer: originalFile.buffer
      });
      summary.section_10_attached = true;
    }

    return {
      summary,
      attached_document: attachedDocument
    };
  }
}

export default SoldesImportHelper;
