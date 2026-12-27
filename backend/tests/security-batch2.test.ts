import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { VersionDiffHelper } from '@/helpers/version-diff.helper';
import { KmsDocExportHelper } from '@/helpers/kms-doc-export.helper';
import { resolveSafeStoragePath } from '@/utils/file-hash';

describe('VersionDiffHelper.computeDiff (aligned DTO field names)', () => {
  it('detects changes across links, role_use_cases, architecture, architecture_diagrams, tech_stacks, history, team, and documents', () => {
    const baseData = {
      version_id: 'v1',
      version_number: '1.0.0',
      sections: {
        about: null,
        information: null,
        links: [{ label: 'Repo Lama', url: 'https://github.com/a/b', link_type: 'REPO' }],
        roles: [],
        role_use_cases: [{ title: 'UC v1', file_name: 'uc.png', file_url: '/storage/public/uc.png', file_hash: 'h1' }],
        features: [{ feature_name: 'Login', description: 'Auth', roles: [], flows: [], screens: [] }],
        architecture: [{ layer_name: 'API', layer_order: 1, layer_type: 'BACKEND', description: 'Express' }],
        architecture_diagrams: [{ title: 'Arch', diagram_type: 'SYSTEM_ARCHITECTURE', file_name: 'a.png', file_url: '/storage/public/a.png', file_hash: 'h1' }],
        tech_stacks: [{ category: 'DATABASE', technology_name: 'MySQL', value: '8.0' }],
        history: [{ history_date: '2026-01-01', title: 'Rilis Awal', description: 'v1' }],
        team: [
          { name: 'Alice', role: 'Lead', contact: 'alice@pertamina.com' },
          { name: 'Bob', role: 'Dev', contact: 'bob@pertamina.com' }
        ],
        documents: [{ document_name: 'SDD', category: 'SDD', version_number: '1.0.0', file_name: 'sdd.docx', file_hash: 'h1' }]
      }
    };

    const targetData = {
      version_id: 'v2',
      version_number: '2.0.0',
      sections: {
        about: null,
        information: null,
        links: [{ label: 'Repo Baru', url: 'https://github.com/a/b', link_type: 'REPOSITORY' }],
        roles: [],
        role_use_cases: [{ title: 'UC v1', file_name: 'uc.png', file_url: '/storage/public/uc.png', file_hash: 'h2' }],
        features: [{ feature_name: 'Login', description: 'Auth', roles: [], flows: [], screens: [] }],
        architecture: [{ layer_name: 'API', layer_order: 1, layer_type: 'MICROSERVICE', description: 'Express' }],
        architecture_diagrams: [{ title: 'Arch', diagram_type: 'ERD', file_name: 'a.png', file_url: '/storage/public/a.png', file_hash: 'h1' }],
        tech_stacks: [{ category: 'DATABASE', technology_name: 'MySQL', value: '8.4' }],
        history: [{ history_date: '2026-01-01', title: 'Rilis Awal', description: 'v1.1' }],
        team: [
          { name: 'Alice', role: 'Tech Lead', contact: 'alice@pertamina.com' },
          { name: 'Bob', role: 'Dev', contact: 'bob@pertamina.com' }
        ],
        documents: [{ document_name: 'SDD', category: 'FSD', version_number: '2.0.0', file_name: 'sdd.docx', file_hash: 'h2' }]
      }
    };

    const diff = VersionDiffHelper.computeDiff(baseData, targetData);
    assert.equal(diff.summary.by_section.links.modified, 1);
    assert.equal(diff.summary.by_section.roles.modified, 1);
    assert.equal(diff.summary.by_section.architecture.modified, 2); // 1 layer + 1 diagram
    assert.equal(diff.summary.by_section.tech_stacks.modified, 1);
    assert.equal(diff.summary.by_section.history.modified, 1);
    assert.equal(diff.summary.by_section.team.modified, 1); // Alice only; Bob unchanged and not collapsed
    assert.equal(diff.summary.by_section.documents.modified, 1);
    assert.equal(diff.sections.team.items[0].label, 'Alice');
    assert.equal(diff.sections.links.items[0].label, 'Repo Baru');
  });
});

describe('resolveSafeStoragePath (path traversal guard)', () => {
  it('rejects traversal and empty paths and accepts valid paths under subRoot', () => {
    assert.equal(resolveSafeStoragePath('', 'storage/private'), null);
    assert.equal(resolveSafeStoragePath('storage/private/../../package.json', 'storage/private'), null);
    assert.equal(resolveSafeStoragePath('../etc/passwd', 'storage/private'), null);
    assert.equal(resolveSafeStoragePath('storage/public/applications/a/icon/i.png', 'storage/private'), null);

    const valid = resolveSafeStoragePath('storage/private/applications/app-1/versions/v1/documents/doc.pdf', 'storage/private');
    assert.ok(valid && valid.endsWith('doc.pdf'));
  });
});

describe('KmsDocExportHelper.readPublicStorageFileAsBase64 (cross-app scope guard)', () => {
  it('rejects paths belonging to another app or version when scope is provided', () => {
    const result = KmsDocExportHelper.readPublicStorageFileAsBase64(
      '/storage/public/applications/victim-app/versions/v1/screens/a.png',
      { appId: 'attacker-app', versionId: 'v1' }
    );
    assert.equal(result, null);
  });
});
