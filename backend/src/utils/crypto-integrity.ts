import crypto from 'crypto';
import { env } from '@/config/env';

export interface CryptographicSnapshotResult {
  approvalCode: string;
  contentHash: string;
  signatureHash: string;
  canonicalPayload: string;
}

export function canonicalizeObject(value: any): any {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'bigint') return value.toString();
  if (Array.isArray(value)) return value.map(canonicalizeObject);
  if (typeof value === 'object') {
    const sortedKeys = Object.keys(value).sort();
    const result: Record<string, any> = {};
    for (const key of sortedKeys) {
      result[key] = canonicalizeObject(value[key]);
    }
    return result;
  }
  return value;
}

export function generateApprovalCode(): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randomHex = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `APR-${datePart}-${randomHex}`;
}

export async function computeVersionSnapshotIntegrity(
  db: any,
  versionId: string
): Promise<CryptographicSnapshotResult> {
  const versionData = await db.application_versions.findUnique({
    where: { id: versionId },
    include: {
      about: true,
      information: true,
      links: { orderBy: [{ url: 'asc' }, { label: 'asc' }, { link_type: 'asc' }] },
      roles: { orderBy: [{ role_name: 'asc' }, { access_level: 'asc' }] },
      role_attachments: { orderBy: [{ file_name: 'asc' }, { file_hash: 'asc' }] },
      features: {
        orderBy: [{ feature_name: 'asc' }, { id: 'asc' }],
        include: {
          flows: { orderBy: [{ flow_name: 'asc' }, { flow_type: 'asc' }, { preview_url: 'asc' }] },
          screens: { orderBy: [{ screen_name: 'asc' }, { image_url: 'asc' }] },
          role_accesses: {
            include: { role: { select: { role_name: true } } }
          }
        }
      },
      layers: { orderBy: [{ layer_order: 'asc' }, { layer_name: 'asc' }, { layer_type: 'asc' }] },
      architecture_diagrams: { orderBy: [{ diagram_type: 'asc' }, { file_name: 'asc' }, { file_hash: 'asc' }] },
      tech_stacks: { orderBy: [{ category: 'asc' }, { technology_name: 'asc' }] },
      history: { orderBy: [{ history_date: 'asc' }, { title: 'asc' }] },
      team: { orderBy: [{ role: 'asc' }, { name: 'asc' }] },
      documents: { orderBy: [{ document_name: 'asc' }, { file_hash: 'asc' }] }
    }
  });

  if (!versionData) {
    const error: any = new Error('Versi aplikasi tidak ditemukan saat menghitung integritas kriptografi.');
    error.statusCode = 404;
    error.errorConstant = 'VERSION_NOT_FOUND';
    throw error;
  }

  // Build deterministic content structure (excluding volatile DB row IDs/timestamps where appropriate)
  const snapshot = {
    application_id: versionData.application_id,
    version_id: versionData.id,
    version_number: versionData.version_number,
    about: versionData.about
      ? {
          overview: versionData.about.overview,
          objective: versionData.about.objective,
          target_user: versionData.about.target_user
        }
      : null,
    information: versionData.information
      ? {
          status: versionData.information.status,
          first_developed: versionData.information.first_developed,
          total_users: versionData.information.total_users,
          developer: versionData.information.developer,
          solution_design_no: versionData.information.solution_design_no,
          rfc_number: versionData.information.rfc_number,
          work_order_number: versionData.information.work_order_number,
          document_classification: versionData.information.document_classification,
          dev_system_type: versionData.information.dev_system_type,
          business_relationship_no: versionData.information.business_relationship_no,
          business_it_solution_no: versionData.information.business_it_solution_no,
          value_chain: versionData.information.value_chain,
          application_landscape: versionData.information.application_landscape,
          business_requestor: versionData.information.business_requestor,
          business_user: versionData.information.business_user,
          value_rp: versionData.information.value_rp,
          coverage_area: versionData.information.coverage_area,
          access_internal: versionData.information.access_internal,
          access_internal_remark: versionData.information.access_internal_remark,
          access_published_internet: versionData.information.access_published_internet,
          access_published_internet_remark: versionData.information.access_published_internet_remark,
          security_penetration_test: versionData.information.security_penetration_test,
          security_secure_coding: versionData.information.security_secure_coding,
          security_reverse_proxy: versionData.information.security_reverse_proxy
        }
      : null,
    links: versionData.links.map((l: any) => ({
      link_type: l.link_type,
      label: l.label,
      url: l.url
    })),
    roles: versionData.roles.map((r: any) => ({
      role_name: r.role_name,
      access_level: r.access_level,
      description: r.description
    })),
    role_attachments: (versionData.role_attachments || []).map((ra: any) => ({
      title: ra.title,
      file_name: ra.file_name,
      mime_type: ra.mime_type,
      file_size: ra.file_size.toString(),
      file_hash: ra.file_hash
    })),
    features: versionData.features.map((f: any) => ({
      feature_name: f.feature_name,
      description: f.description,
      roles: f.role_accesses.map((ra: any) => ra.role?.role_name ?? '').sort(),
      flows: f.flows.map((fl: any) => ({
        flow_name: fl.flow_name,
        flow_type: fl.flow_type,
        source_url: fl.source_url,
        preview_url: fl.preview_url,
        description: fl.description
      })),
      screens: f.screens.map((s: any) => ({
        screen_name: s.screen_name,
        description: s.description,
        image_url: s.image_url
      }))
    })),
    layers: versionData.layers.map((l: any) => ({
      layer_order: l.layer_order,
      layer_name: l.layer_name,
      layer_type: l.layer_type,
      description: l.description
    })),
    architecture_diagrams: (versionData.architecture_diagrams || []).map((ad: any) => ({
      diagram_type: ad.diagram_type,
      title: ad.title,
      file_name: ad.file_name,
      mime_type: ad.mime_type,
      file_size: ad.file_size.toString(),
      file_hash: ad.file_hash
    })),
    tech_stacks: versionData.tech_stacks.map((t: any) => ({
      category: t.category,
      technology_name: t.technology_name,
      value: t.value
    })),
    history: versionData.history.map((h: any) => ({
      history_date: h.history_date,
      title: h.title,
      description: h.description
    })),
    team: versionData.team.map((td: any) => ({
      role: td.role,
      name: td.name,
      contact: td.contact
    })),
    documents: versionData.documents.map((d: any) => ({
      document_name: d.document_name,
      category: d.category,
      version_number: d.version_number,
      file_name: d.file_name,
      file_hash: d.file_hash,
      file_size: d.file_size.toString()
    }))
  };

  const canonicalPayload = JSON.stringify(canonicalizeObject(snapshot));
  const contentHash = crypto.createHash('sha256').update(canonicalPayload).digest('hex');
  const signatureHash = crypto
    .createHmac('sha256', env.APP_CRYPTO_SECRET)
    .update(`${versionId}:${contentHash}`)
    .digest('hex');

  return {
    approvalCode: generateApprovalCode(),
    contentHash,
    signatureHash,
    canonicalPayload
  };
}
