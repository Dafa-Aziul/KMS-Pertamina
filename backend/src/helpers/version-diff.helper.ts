export type DiffStatus = 'ADDED' | 'MODIFIED' | 'REMOVED' | 'UNCHANGED';

export interface FieldDiff {
  field: string;
  label: string;
  before: string | null;
  after: string | null;
}

export interface ItemDiff {
  key: string;
  label: string;
  status: DiffStatus;
  base_id?: string | null;
  target_id?: string | null;
  changed_fields?: FieldDiff[];
}

export interface SectionDiffSummary {
  added: number;
  modified: number;
  removed: number;
  unchanged: number;
}

export interface ObjectSectionDiff {
  status: DiffStatus;
  summary: SectionDiffSummary;
  changed_fields: FieldDiff[];
}

export interface ListSectionDiff {
  summary: SectionDiffSummary;
  items: ItemDiff[];
}

const FIELD_LABELS: Record<string, string> = {
  overview: 'Overview',
  objective: 'Objective',
  target_user: 'Target User',
  status: 'Status',
  first_developed: 'Pertama Dikembangkan',
  last_updated: 'Terakhir Diperbarui',
  total_users: 'Total Pengguna',
  developer: 'Pengembang',
  solution_design_no: 'No. Solution Design',
  rfc_number: 'No. RFC',
  work_order_number: 'No. Work Order',
  document_classification: 'Klasifikasi Dokumen',
  dev_system_type: 'Tipe Sistem Pengembangan',
  business_relationship_no: 'No. Business Relationship',
  business_it_solution_no: 'No. IT Solution',
  value_chain: 'Value Chain',
  application_landscape: 'Application Landscape',
  business_requestor: 'Business Requestor',
  business_user: 'Business User',
  value_rp: 'Nilai (Rp)',
  coverage_area: 'Area Cakupan',
  access_internal: 'Akses Internal',
  access_internal_remark: 'Catatan Akses Internal',
  access_published_internet: 'Publikasi Internet',
  access_published_internet_remark: 'Catatan Publikasi Internet',
  security_penetration_test: 'Penetration Test',
  security_secure_coding: 'Secure Coding',
  security_reverse_proxy: 'Reverse Proxy',
  security_waf: 'WAF',
  security_waf_remark: 'Catatan WAF',
  title: 'Judul',
  url: 'URL',
  category: 'Kategori',
  description: 'Deskripsi',
  role_name: 'Nama Role',
  access_level: 'Level Akses',
  feature_name: 'Nama Fitur',
  module_name: 'Modul',
  roles: 'Akses Role',
  flows_count: 'Jumlah Flow',
  screens_count: 'Jumlah Screen',
  layer_name: 'Nama Layer',
  layer_order: 'Urutan Layer',
  components: 'Komponen',
  technology_name: 'Nama Teknologi',
  version: 'Versi',
  history_date: 'Tanggal',
  event_title: 'Judul Riwayat',
  member_name: 'Nama Anggota',
  role_title: 'Peran',
  contact: 'Kontak',
  document_name: 'Nama Dokumen',
  document_type: 'Tipe Dokumen',
  file_name: 'Nama Berkas',
  file_hash: 'Checksum File',
  caption: 'Keterangan'
};

const IGNORED_OBJECT_KEYS = new Set(['id', 'application_version_id', 'created_at', 'updated_at']);

function normalizeValue(val: unknown): string | null {
  if (val === null || val === undefined) return null;
  if (val instanceof Date) return val.toISOString().slice(0, 10);
  if (typeof val === 'boolean') return val ? 'Ya' : 'Tidak';
  if (Array.isArray(val)) {
    const joined = val.map((v) => String(v ?? '').trim()).filter(Boolean).sort().join(', ');
    return joined || null;
  }
  const str = String(val).trim();
  return str.length ? str : null;
}

function labelFor(field: string): string {
  return FIELD_LABELS[field] || field.replace(/_/g, ' ');
}

function diffObjectSection(
  baseObj: Record<string, any> | null,
  targetObj: Record<string, any> | null
): ObjectSectionDiff {
  const keys = new Set<string>([
    ...Object.keys(baseObj || {}),
    ...Object.keys(targetObj || {})
  ]);

  const changedFields: FieldDiff[] = [];
  for (const key of keys) {
    if (IGNORED_OBJECT_KEYS.has(key)) continue;
    const before = normalizeValue(baseObj?.[key]);
    const after = normalizeValue(targetObj?.[key]);
    if (before !== after) {
      changedFields.push({ field: key, label: labelFor(key), before, after });
    }
  }

  let status: DiffStatus = 'UNCHANGED';
  if (!baseObj && targetObj && changedFields.length > 0) status = 'ADDED';
  else if (baseObj && !targetObj && changedFields.length > 0) status = 'REMOVED';
  else if (changedFields.length > 0) status = 'MODIFIED';

  const summary: SectionDiffSummary = {
    added: status === 'ADDED' ? changedFields.length : 0,
    modified: status === 'MODIFIED' ? changedFields.length : 0,
    removed: status === 'REMOVED' ? changedFields.length : 0,
    unchanged: status === 'UNCHANGED' ? 1 : 0
  };

  return { status, summary, changed_fields: changedFields };
}

function indexByNaturalKey<T extends Record<string, any>>(
  items: T[],
  keyFn: (item: T) => string
): Map<string, T> {
  const map = new Map<string, T>();
  const counts = new Map<string, number>();

  for (const item of items) {
    const raw = (keyFn(item) || 'untitled').trim().toLowerCase();
    const seen = (counts.get(raw) || 0) + 1;
    counts.set(raw, seen);
    const uniqueKey = seen === 1 ? raw : `${raw}#${seen}`;
    map.set(uniqueKey, item);
  }

  return map;
}

function diffListSection<T extends Record<string, any>>(
  baseItems: T[],
  targetItems: T[],
  config: {
    keyFn: (item: T) => string;
    labelFn: (item: T) => string;
    fields: Array<{ key: string; extract?: (item: T) => unknown }>;
  }
): ListSectionDiff {
  const baseMap = indexByNaturalKey(baseItems || [], config.keyFn);
  const targetMap = indexByNaturalKey(targetItems || [], config.keyFn);

  const items: ItemDiff[] = [];
  const summary: SectionDiffSummary = { added: 0, modified: 0, removed: 0, unchanged: 0 };

  for (const [key, targetItem] of targetMap.entries()) {
    const baseItem = baseMap.get(key);
    if (!baseItem) {
      summary.added += 1;
      items.push({
        key,
        label: config.labelFn(targetItem),
        status: 'ADDED',
        target_id: targetItem.id ?? null
      });
      continue;
    }

    const changedFields: FieldDiff[] = [];
    for (const f of config.fields) {
      const before = normalizeValue(f.extract ? f.extract(baseItem) : baseItem[f.key]);
      const after = normalizeValue(f.extract ? f.extract(targetItem) : targetItem[f.key]);
      if (before !== after) {
        changedFields.push({ field: f.key, label: labelFor(f.key), before, after });
      }
    }

    if (changedFields.length > 0) {
      summary.modified += 1;
      items.push({
        key,
        label: config.labelFn(targetItem),
        status: 'MODIFIED',
        base_id: baseItem.id ?? null,
        target_id: targetItem.id ?? null,
        changed_fields: changedFields
      });
    } else {
      summary.unchanged += 1;
    }
  }

  for (const [key, baseItem] of baseMap.entries()) {
    if (!targetMap.has(key)) {
      summary.removed += 1;
      items.push({
        key,
        label: config.labelFn(baseItem),
        status: 'REMOVED',
        base_id: baseItem.id ?? null
      });
    }
  }

  return { summary, items };
}

function mergeSummaries(...list: SectionDiffSummary[]): SectionDiffSummary {
  return list.reduce(
    (acc, s) => ({
      added: acc.added + s.added,
      modified: acc.modified + s.modified,
      removed: acc.removed + s.removed,
      unchanged: acc.unchanged + s.unchanged
    }),
    { added: 0, modified: 0, removed: 0, unchanged: 0 }
  );
}

export class VersionDiffHelper {
  // shortcut: matches list items by normalized natural key (not cloned UUID), so renaming an item shows as REMOVED + ADDED
  static computeDiff(baseData: any, targetData: any) {
    const b = baseData.sections;
    const t = targetData.sections;

    const about = diffObjectSection(b.about, t.about);
    const information = diffObjectSection(b.information, t.information);

    const links = diffListSection(b.links, t.links, {
      keyFn: (x) => x.title || x.url || '',
      labelFn: (x) => x.title || x.url || 'Link',
      fields: [{ key: 'title' }, { key: 'url' }, { key: 'category' }, { key: 'description' }]
    });

    const roles = diffListSection(b.roles, t.roles, {
      keyFn: (x) => x.role_name || '',
      labelFn: (x) => x.role_name || 'Role',
      fields: [{ key: 'access_level' }, { key: 'description' }]
    });

    const role_use_cases = diffListSection(b.role_use_cases, t.role_use_cases, {
      keyFn: (x) => x.caption || x.file_name || x.image_url || '',
      labelFn: (x) => x.caption || x.file_name || 'Use Case Diagram',
      fields: [{ key: 'caption' }, { key: 'file_name' }]
    });

    const features = diffListSection(b.features, t.features, {
      keyFn: (x) => x.feature_name || '',
      labelFn: (x) => x.feature_name || 'Fitur',
      fields: [
        { key: 'module_name' },
        { key: 'description' },
        { key: 'roles', extract: (x) => (x.roles || []).map((r: any) => r.role_name) },
        { key: 'flows_count', extract: (x) => (x.flows || []).length },
        { key: 'screens_count', extract: (x) => (x.screens || []).length }
      ]
    });

    const architecture = diffListSection(b.architecture, t.architecture, {
      keyFn: (x) => x.layer_name || '',
      labelFn: (x) => x.layer_name || 'Layer',
      fields: [{ key: 'layer_order' }, { key: 'components' }, { key: 'description' }]
    });

    const architecture_diagrams = diffListSection(b.architecture_diagrams, t.architecture_diagrams, {
      keyFn: (x) => x.title || x.caption || x.file_name || x.image_url || '',
      labelFn: (x) => x.title || x.caption || x.file_name || 'Diagram Arsitektur',
      fields: [{ key: 'title' }, { key: 'category' }, { key: 'caption' }]
    });

    const tech_stacks = diffListSection(b.tech_stacks, t.tech_stacks, {
      keyFn: (x) => `${x.category || ''}::${x.technology_name || ''}`,
      labelFn: (x) => `${x.technology_name || 'Teknologi'}${x.category ? ` (${x.category})` : ''}`,
      fields: [{ key: 'version' }, { key: 'category' }, { key: 'description' }]
    });

    const history = diffListSection(b.history, t.history, {
      keyFn: (x) => `${normalizeValue(x.history_date) || ''}::${x.event_title || ''}`,
      labelFn: (x) => x.event_title || 'Riwayat',
      fields: [{ key: 'history_date' }, { key: 'description' }]
    });

    const team = diffListSection(b.team, t.team, {
      keyFn: (x) => x.member_name || '',
      labelFn: (x) => x.member_name || 'Anggota Tim',
      fields: [{ key: 'role_title' }, { key: 'contact' }]
    });

    const documents = diffListSection(b.documents, t.documents, {
      keyFn: (x) => x.document_name || x.file_name || '',
      labelFn: (x) => x.document_name || x.file_name || 'Dokumen',
      fields: [{ key: 'document_type' }, { key: 'file_name' }, { key: 'file_hash' }]
    });

    const bySection: Record<string, SectionDiffSummary> = {
      about: about.summary,
      information: information.summary,
      links: links.summary,
      roles: mergeSummaries(roles.summary, role_use_cases.summary),
      features: features.summary,
      architecture: mergeSummaries(architecture.summary, architecture_diagrams.summary),
      tech_stacks: tech_stacks.summary,
      history: history.summary,
      team: team.summary,
      documents: documents.summary
    };

    const changedSections = Object.entries(bySection)
      .filter(([, s]) => s.added + s.modified + s.removed > 0)
      .map(([k]) => k);

    const totals = mergeSummaries(...Object.values(bySection));

    return {
      base_version: {
        id: baseData.version_id,
        version_number: baseData.version_number,
        status: baseData.status
      },
      target_version: {
        id: targetData.version_id,
        version_number: targetData.version_number,
        status: targetData.status
      },
      summary: {
        total_added: totals.added,
        total_modified: totals.modified,
        total_removed: totals.removed,
        changed_sections: changedSections,
        by_section: bySection
      },
      sections: {
        about,
        information,
        links,
        roles,
        role_use_cases,
        features,
        architecture,
        architecture_diagrams,
        tech_stacks,
        history,
        team,
        documents
      }
    };
  }
}

export default VersionDiffHelper;
