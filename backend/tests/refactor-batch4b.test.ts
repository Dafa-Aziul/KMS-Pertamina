import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parsePlatformGuideMarkdown } from '@/utils/platform-guide-loader';
import { SidecarJobStore } from '@/utils/sidecar-job-store';

describe('parsePlatformGuideMarkdown', () => {
  it('parses YAML frontmatter metadata, content, and keywords', () => {
    const raw = `---
title: "Panduan Approval 4-Tier"
target_route: "/approvals"
allowed_roles: ["ROLE_PIC", "ROLE_MANAGER"]
---

Isi panduan singkat.`;

    const parsed = parsePlatformGuideMarkdown('01-approval-flow.md', raw);
    assert.equal(parsed.title, 'Panduan Approval 4-Tier');
    assert.equal(parsed.targetRoute, '/approvals');
    assert.deepEqual(parsed.allowedRoles, ['ROLE_PIC', 'ROLE_MANAGER']);
    assert.equal(parsed.content, 'Isi panduan singkat.');
    assert.equal(parsed.keywords.includes('approval'), true);
  });

  it('falls back to filename title when frontmatter is absent', () => {
    const parsed = parsePlatformGuideMarkdown('02-upload-dokumen.md', 'Konten tanpa header');
    assert.equal(parsed.title, 'upload dokumen');
    assert.equal(parsed.targetRoute, '/');
    assert.deepEqual(parsed.allowedRoles, ['ALL']);
    assert.equal(parsed.content, 'Konten tanpa header');
  });
});

describe('SidecarJobStore', () => {
  it('prunes expired TTL entries, enforces maxEntries FIFO cap, and invokes onEvict', () => {
    const evicted: string[] = [];
    const store = new SidecarJobStore<{ createdAt?: number }>(1000, 2, (id) => evicted.push(id));

    store.set('expired', { createdAt: Date.now() - 5000 });
    store.set('j1', {});
    store.set('j2', {});
    store.set('j3', {});

    assert.equal(store.get('expired'), undefined);
    assert.equal(store.get('j1'), undefined);
    assert.ok(store.get('j2'));
    assert.ok(store.get('j3'));
    assert.equal(store.size, 2);
    assert.deepEqual(evicted, ['expired', 'j1']);
  });
});
